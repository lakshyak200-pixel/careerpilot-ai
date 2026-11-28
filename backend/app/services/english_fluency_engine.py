"""
CareerPilot AI - EnglishFluency AI Core Engine
Unified speech recognition, AI conversation, grammar analysis, speaking metrics, and TTS.
Uses:
- Whisper (Small / Base) for ASR
- Qwen2.5-1.5B-Instruct base model (WITHOUT CareerPilot career LoRA) for English teaching
- Edge TTS for natural speech synthesis
- Speech analytics (WPM, Type-Token Ratio, Filler words, Feedback)
"""

import os
import re
import sys
import json
import uuid
import time
import asyncio
import tempfile
import threading
import subprocess
from pathlib import Path
from typing import Optional, Dict, Any, List

# Ensure SSL certificate error does not happen with Postgres bundle
if "CURL_CA_BUNDLE" in os.environ and not os.path.exists(os.environ["CURL_CA_BUNDLE"]):
    del os.environ["CURL_CA_BUNDLE"]

# Add ffmpeg to PATH from imageio-ffmpeg if available
try:
    import imageio_ffmpeg
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    ffmpeg_dir = os.path.dirname(ffmpeg_exe)
    if ffmpeg_dir not in os.environ.get("PATH", ""):
        os.environ["PATH"] = ffmpeg_dir + os.pathsep + os.environ.get("PATH", "")
        # Ensure a copy or link named 'ffmpeg.exe' exists in that directory
        ffmpeg_alias = os.path.join(ffmpeg_dir, "ffmpeg.exe")
        if not os.path.exists(ffmpeg_alias):
            import shutil
            shutil.copyfile(ffmpeg_exe, ffmpeg_alias)
except Exception as e:
    print("Notice: imageio-ffmpeg setup:", e)

import torch

# Base directories
BACKEND_DIR = Path(__file__).resolve().parent.parent.parent
LOCAL_QWEN_DIR = BACKEND_DIR / "models" / "qwen_base"
DEFAULT_VOICE = "en-US-JennyNeural"

# Supported topics
CONVERSATION_TOPICS = [
    {
        "id": "intro",
        "title": "Self Introduction & College Life",
        "category": "Daily Conversation",
        "description": "Practice introducing yourself, your college, degree, and personal interests.",
        "starter_question": "Hello! It's great to meet you. Could you please introduce yourself and tell me what you're currently studying or working on?"
    },
    {
        "id": "hr_interview",
        "title": "HR & Behavioral Interview",
        "category": "Career Preparation",
        "description": "Answer standard HR questions about teamwork, challenges, and aspirations.",
        "starter_question": "Welcome to our interview session. To start, tell me about a time you worked on a challenging project and how you handled difficulties."
    },
    {
        "id": "project_presentation",
        "title": "Explaining Your College Project",
        "category": "Technical & Academic",
        "description": "Describe an engineering or software project, technologies used, and outcomes.",
        "starter_question": "I would love to learn about a recent project you built. What was the problem you were trying to solve, and what technologies did you choose?"
    },
    {
        "id": "workplace_chat",
        "title": "Workplace Communication & Standup",
        "category": "Professional",
        "description": "Simulate giving a daily scrum update or discussing deadlines with colleagues.",
        "starter_question": "Good morning! Let's do a quick daily standup. What did you work on yesterday, and what are your priorities for today?"
    },
    {
        "id": "daily_routine",
        "title": "Daily Routine & Hobbies",
        "category": "General Fluency",
        "description": "Talk freely about how you spend your day, hobbies, and favorite books or movies.",
        "starter_question": "Tell me about your ideal weekend. What hobbies or activities do you enjoy the most when you have free time?"
    },
    {
        "id": "impromptu_speech",
        "title": "1-Minute Impromptu Speech (JAM)",
        "category": "Public Speaking",
        "description": "Practice Just-A-Minute continuous speaking on an unexpected topic.",
        "starter_question": "Here is your 1-minute topic: 'Is Artificial Intelligence making our lives better or more complex?' Please share your thoughts!"
    }
]

# Common English filler words & phrases
FILLER_WORDS = [
    r"\bum\b", r"\buh\b", r"\buhm\b", r"\buhh\b",
    r"\byou know\b", r"\blike\b", r"\bbasically\b",
    r"\bactually\b", r"\bliterally\b", r"\bsort of\b",
    r"\bkind of\b", r"\bi mean\b", r"\bright\b", r"\bya\b"
]

# Thread safety locks
_model_lock = threading.Lock()
_conversation_memory: Dict[str, List[Dict[str, str]]] = {}

# Lazy loaded models
_whisper_model = None
_whisper_model_name = None
_qwen_model = None
_qwen_tokenizer = None


def get_whisper_model():
    """Load Whisper model lazily (prefers small, falls back to base)."""
    global _whisper_model, _whisper_model_name
    if _whisper_model is not None:
        return _whisper_model

    import whisper
    with _model_lock:
        if _whisper_model is None:
            # Check CUDA
            device = "cuda" if torch.cuda.is_available() else "cpu"
            for model_name in ["small", "base"]:
                try:
                    print(f"Loading Whisper ({model_name}) on {device}...")
                    _whisper_model = whisper.load_model(model_name, device=device)
                    _whisper_model_name = model_name
                    print(f"Whisper ({model_name}) loaded successfully.")
                    break
                except Exception as e:
                    print(f"Could not load whisper-{model_name}: {e}")

            if _whisper_model is None:
                raise RuntimeError("Failed to load any Whisper model.")

    return _whisper_model


def get_qwen_base():
    """Load base Qwen2.5-1.5B-Instruct WITHOUT career LoRA adapter."""
    global _qwen_model, _qwen_tokenizer
    if _qwen_model is not None:
        return _qwen_model, _qwen_tokenizer

    from transformers import AutoTokenizer, AutoModelForCausalLM

    with _model_lock:
        if _qwen_model is None:
            source = str(LOCAL_QWEN_DIR) if LOCAL_QWEN_DIR.exists() else "Qwen/Qwen2.5-1.5B-Instruct"
            device = "cuda" if torch.cuda.is_available() else "cpu"
            dtype = torch.float16 if device == "cuda" else torch.float32

            print(f"Loading Qwen base model from {source} on {device}...")
            _qwen_tokenizer = AutoTokenizer.from_pretrained(source)
            if _qwen_tokenizer.pad_token is None:
                _qwen_tokenizer.pad_token = _qwen_tokenizer.eos_token

            if device == "cuda":
                _qwen_model = AutoModelForCausalLM.from_pretrained(
                    source,
                    torch_dtype=dtype,
                    device_map={"": "cuda"}
                )
            else:
                _qwen_model = AutoModelForCausalLM.from_pretrained(
                    source,
                    torch_dtype=dtype,
                    low_cpu_mem_usage=True
                ).to("cpu")

            _qwen_model.eval()
            print("Qwen base English teacher loaded successfully.")

    return _qwen_model, _qwen_tokenizer


def transcribe_audio(audio_path: str) -> str:
    """Convert audio file to English text using Whisper."""
    model = get_whisper_model()
    use_fp16 = torch.cuda.is_available()
    with _model_lock:
        result = model.transcribe(str(audio_path), language="en", fp16=use_fp16)
        text = result.get("text", "").strip()
        return text


def get_audio_duration(audio_path: str) -> float:
    """Extract audio duration in seconds using ffprobe, ffmpeg -i, or wave fallback."""
    try:
        cmd = [
            "ffprobe", "-v", "error",
            "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1",
            str(audio_path)
        ]
        out = subprocess.check_output(cmd, stderr=subprocess.DEVNULL, timeout=10).decode().strip()
        return round(float(out), 2)
    except Exception:
        pass

    try:
        proc = subprocess.run(
            ["ffmpeg", "-nostdin", "-i", str(audio_path)],
            capture_output=True,
            text=True,
            timeout=10,
        )
        match = re.search(r"Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)", proc.stderr or "")
        if match:
            hrs, mins, secs = int(match.group(1)), int(match.group(2)), float(match.group(3))
            return round(hrs * 3600 + mins * 60 + secs, 2)
    except Exception:
        pass

    try:
        import wave
        with wave.open(str(audio_path), "rb") as wf:
            frames = wf.getnframes()
            rate = wf.getframerate()
            return round(frames / float(rate), 2)
    except Exception:
        return 0.0


def measure_speech(audio_path: str, transcript: str) -> Dict[str, Any]:
    """Calculate speaking metrics: WPM, vocabulary diversity, filler words."""
    duration = get_audio_duration(audio_path)
    words = re.findall(r"\b[a-zA-Z']+\b", transcript.lower())
    word_count = len(words)

    # Words Per Minute
    wpm = round((word_count * 60.0) / duration, 1) if duration > 0 else 0.0

    # Vocabulary diversity (Type-Token Ratio: unique words / total words)
    unique_words = len(set(words))
    diversity = round(unique_words / word_count, 3) if word_count > 0 else 0.0

    # Filler words detection
    detected_fillers = []
    total_fillers = 0
    transcript_lower = transcript.lower()

    for pattern in FILLER_WORDS:
        matches = re.findall(pattern, transcript_lower)
        if matches:
            count = len(matches)
            word_cleaned = pattern.replace(r"\b", "")
            detected_fillers.append({"word": word_cleaned, "count": count})
            total_fillers += count

    # Pace Assessment
    if duration <= 0:
        pace_label = "Unavailable"
        pace_advice = "Audio duration could not be determined, so speaking pace was not calculated."
    elif wpm < 90:
        pace_label = "Hesitant"
        pace_advice = "Your speaking pace is quite slow. Practice speaking in complete phrases without pausing excessively."
    elif 90 <= wpm < 120:
        pace_label = "Deliberate"
        pace_advice = "A steady, thoughtful pace. You can gradually increase your speed to sound more natural."
    elif 120 <= wpm <= 165:
        pace_label = "Optimal"
        pace_advice = "Excellent conversational pace! Clear, natural, and easy for listeners to follow."
    elif 165 < wpm <= 190:
        pace_label = "Brisk"
        pace_advice = "Good energy, but ensure clear articulation of every word so key ideas aren't missed."
    else:
        pace_label = "Rushed"
        pace_advice = "You're speaking very fast. Try pausing at punctuation marks to give your speech clarity."

    return {
        "duration_seconds": duration,
        "word_count": word_count,
        "unique_word_count": unique_words,
        "wpm": wpm,
        "vocabulary_diversity": diversity,
        "pace_label": pace_label,
        "pace_advice": pace_advice,
        "filler_words": detected_fillers,
        "total_fillers": total_fillers
    }


def analyze_grammar(text: str) -> List[Dict[str, Any]]:
    """
    Grammar Error Analysis & Correction.
    Uses base Qwen2.5-1.5B with a structured GEC prompt.
    Architected so custom fine-tuned FLAN-T5 or DistilBERT models can be plugged in.
    """
    if not text or len(text.strip()) < 3:
        return []

    model, tokenizer = get_qwen_base()

    system_prompt = (
        "You are an expert English Grammar and Fluency Evaluator. Analyze the provided user sentence.\n"
        "Identify any grammatical, prepositional, subject-verb agreement, or tense mistakes.\n"
        "If there are NO mistakes, output an empty JSON list: []\n"
        "If there ARE mistakes, output a JSON list of objects with these keys:\n"
        "[\n"
        "  {\n"
        "    \"original\": \"exact sentence with error\",\n"
        "    \"suggestion\": \"corrected grammatical sentence\",\n"
        "    \"error_category\": \"e.g. Subject-Verb Agreement, Preposition, Verb Tense, Word Choice\",\n"
        "    \"explanation\": \"Brief student-friendly explanation of why this correction is needed\"\n"
        "  }\n"
        "]\n"
        "Return strictly valid JSON with no markdown formatting or extra text."
    )

    user_prompt = f"Sentence to analyze:\n\"{text}\""

    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_prompt}
    ]

    prompt = tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
    device = "cuda" if torch.cuda.is_available() else "cpu"
    tokens = tokenizer(prompt, return_tensors="pt").to(device)

    with _model_lock, torch.inference_mode():
        generated = model.generate(
            **tokens,
            max_new_tokens=220,
            temperature=0.2,
            do_sample=False,
            pad_token_id=tokenizer.eos_token_id
        )

    raw_output = tokenizer.decode(generated[0][tokens["input_ids"].shape[-1]:], skip_special_tokens=True).strip()

    # Parse JSON
    try:
        json_match = re.search(r"\[.*\]", raw_output, re.DOTALL)
        if json_match:
            findings = json.loads(json_match.group(0))
            if isinstance(findings, list):
                cleaned = []
                for item in findings:
                    if not isinstance(item, dict):
                        continue
                    orig = str(item.get("original", "")).strip()
                    sugg = str(item.get("suggestion", "")).strip()
                    exp = str(item.get("explanation", "")).strip().lower()
                    # Filter out false positives where no actual correction is proposed
                    if not sugg or sugg.casefold() == orig.casefold():
                        continue
                    if "no error" in exp or "no mistake" in exp or "grammatically correct" in exp:
                        continue
                    cleaned.append(item)
                return cleaned
    except Exception:
        pass

    # Basic fallback rule-based checks if model output could not be parsed
    findings = []
    text_lower = text.lower()
    common_errors = [
        (r"\bhe don't\b", "he doesn't", "Subject-Verb Agreement", "With singular third-person pronouns ('he/she/it'), use 'doesn't' instead of 'don't'."),
        (r"\bshe don't\b", "she doesn't", "Subject-Verb Agreement", "Use 'she doesn't' for singular subjects."),
        (r"\bit don't\b", "it doesn't", "Subject-Verb Agreement", "Use 'it doesn't' for singular subjects."),
        (r"\bi am agree\b", "I agree", "Verb Collocation", "Say 'I agree' rather than 'I am agree'."),
        (r"\bhe is good in\b", "he is good at", "Preposition", "The correct collocation is 'good at' an activity or subject."),
        (r"\bshe is good in\b", "she is good at", "Preposition", "Use 'good at' for skills and abilities.")
    ]

    for pattern, fix, cat, exp in common_errors:
        if re.search(pattern, text_lower):
            findings.append({
                "original": text,
                "suggestion": re.sub(pattern, fix, text, flags=re.IGNORECASE),
                "error_category": cat,
                "explanation": exp
            })

    return findings


def chat_with_ai(
    user_text: str,
    session_id: str,
    difficulty: str = "intermediate",
    topic_id: str = "intro"
) -> str:
    """
    Generate conversational English AI Teacher response with difficulty tuning.
    Maintains multi-turn context per session_id.
    """
    model, tokenizer = get_qwen_base()

    # Difficulty tuning
    diff = (difficulty or "intermediate").lower()
    if diff == "beginner":
        style_instruction = (
            "The student is a BEGINNER in spoken English. Use simple vocabulary, short and clear sentences, "
            "and a very supportive, encouraging tone. Ask ONE simple, direct question at the end to keep them practicing."
        )
    elif diff == "advanced":
        style_instruction = (
            "The student is ADVANCED in spoken English. Use sophisticated, natural vocabulary, professional idioms, "
            "and articulate phrasing. Ask a thought-provoking or nuanced follow-up question."
        )
    else:  # intermediate
        style_instruction = (
            "The student is an INTERMEDIATE English learner. Speak naturally and conversationally like a helpful friend. "
            "Keep your response concise (2-4 sentences) and ask ONE relevant follow-up question."
        )

    matched_topic = next((t for t in CONVERSATION_TOPICS if t["id"] == topic_id), None)
    topic_context = f"Topic of discussion: {matched_topic['title']}." if matched_topic else ""

    system_message = {
        "role": "system",
        "content": (
            "You are Emma, an AI English Speaking Coach and conversation partner.\n"
            f"{topic_context}\n"
            f"{style_instruction}\n"
            "Keep your reply under 70 words. Do NOT interrupt to correct grammar in conversation; focus on natural speaking."
        )
    }

    # Retrieve session history
    with _model_lock:
        history = _conversation_memory.setdefault(session_id, [])
        messages = [system_message] + history[-6:] + [{"role": "user", "content": user_text}]

        prompt = tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
        device = "cuda" if torch.cuda.is_available() else "cpu"
        tokens = tokenizer(prompt, return_tensors="pt").to(device)

        with torch.inference_mode():
            generated = model.generate(
                **tokens,
                max_new_tokens=90,
                do_sample=True,
                temperature=0.7,
                top_p=0.9,
                pad_token_id=tokenizer.eos_token_id
            )

        reply = tokenizer.decode(generated[0][tokens["input_ids"].shape[-1]:], skip_special_tokens=True).strip()

        # Update history
        history.append({"role": "user", "content": user_text})
        history.append({"role": "assistant", "content": reply})
        if len(history) > 16:
            _conversation_memory[session_id] = history[-16:]

    return reply


async def generate_speech(text: str, voice_name: str = DEFAULT_VOICE) -> bytes:
    """Generate spoken AI voice using Edge TTS."""
    import edge_tts

    with tempfile.TemporaryDirectory() as tmp_dir:
        out_file = Path(tmp_dir) / f"tts_{uuid.uuid4().hex}.mp3"
        communicate = edge_tts.Communicate(text=text, voice=voice_name)
        await communicate.save(str(out_file))
        return out_file.read_bytes()


def generate_feedback_report(metrics: Dict[str, Any], grammar_findings: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Compile descriptive feedback report based on actual metrics."""
    strengths = []
    areas_for_improvement = []
    recommendations = []

    wpm = metrics.get("wpm", 0)
    diversity = metrics.get("vocabulary_diversity", 0)
    total_fillers = metrics.get("total_fillers", 0)

    # Strengths
    if 115 <= wpm <= 165:
        strengths.append("Pacing: Your speaking rate is natural, confident, and conversational.")
    if diversity >= 0.65:
        strengths.append("Vocabulary: Good lexical variety with minimal repetitive phrasing.")
    if total_fillers == 0:
        strengths.append("Clarity: Zero filler words detected. Outstanding clarity of thought!")
    elif total_fillers <= 2:
        strengths.append("Focus: Very few filler words, keeping your speech clean and direct.")
    if not grammar_findings:
        strengths.append("Grammar: No obvious grammatical or agreement errors found.")

    if not strengths:
        strengths.append("Engagement: Willingness to communicate your ideas aloud and practice actively.")

    # Areas for Improvement
    if wpm < 100:
        areas_for_improvement.append("Hesitation: Build confidence by reading English paragraphs aloud for 5 minutes daily.")
    elif wpm > 175:
        areas_for_improvement.append("Speed Control: Slow down slightly to give listeners time to absorb your points.")

    if total_fillers > 3:
        areas_for_improvement.append(f"Filler Habit: Detected {total_fillers} filler words. Pause silently instead of saying 'um' or 'like'.")

    if diversity < 0.5 and metrics.get("word_count", 0) > 25:
        areas_for_improvement.append("Vocabulary Range: Try using descriptive synonyms instead of repeating the same common words.")

    if grammar_findings:
        areas_for_improvement.append(f"Grammar Precision: {len(grammar_findings)} sentence(s) had phrasing or agreement issues to refine.")

    # Actionable Recommendations
    recommendations.append("Repeat your corrected sentences aloud twice to train your vocal memory.")
    recommendations.append("Practice 1-minute impromptu answers without using any filler words.")
    recommendations.append("Listen back to your recording and observe your rhythm and breath pauses.")

    return {
        "strengths": strengths,
        "areas_for_improvement": areas_for_improvement,
        "recommendations": recommendations
    }
