"""
CareerPilot AI - EnglishFluency AI Hybrid Core Engine
Supports:
- Primary (when ENGLISH_AI_PROVIDER=gemini and GEMINI_API_KEY is configured):
  - Gemini Speech Transcription (verbatim ASR + Hindi/Hinglish detection)
  - Gemini Multimodal Speaking Assessment (0-10 rubric across 5 dimensions)
  - Gemini Grammar Correction & Conversation
- Automatic Local Fallback (when Gemini is disabled, unconfigured, or unavailable):
  - Whisper (Small / Base) for ASR
  - Qwen2.5-1.5B-Instruct base model (without CareerPilot career LoRA)
  - Rule-based + Qwen feedback report
- Edge TTS for spoken AI teacher responses
- Accurate local speech metrics (ffmpeg/ffprobe duration, WPM, TTR, filler words)
"""

from __future__ import annotations

import json
import logging
import os
import re
import subprocess
import tempfile
import threading
import uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any, Dict, List, Optional

from app.config import settings

logger = logging.getLogger(__name__)

# Ensure invalid CURL_CA_BUNDLE does not break HTTPS requests
if "CURL_CA_BUNDLE" in os.environ and not os.path.exists(os.environ["CURL_CA_BUNDLE"]):
    del os.environ["CURL_CA_BUNDLE"]

# Add ffmpeg to PATH from imageio-ffmpeg if available
try:
    import imageio_ffmpeg

    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    ffmpeg_dir = os.path.dirname(ffmpeg_exe)
    if ffmpeg_dir not in os.environ.get("PATH", ""):
        os.environ["PATH"] = ffmpeg_dir + os.pathsep + os.environ.get("PATH", "")
        ffmpeg_alias = os.path.join(ffmpeg_dir, "ffmpeg.exe")
        if not os.path.exists(ffmpeg_alias):
            import shutil

            shutil.copyfile(ffmpeg_exe, ffmpeg_alias)
except Exception as e:
    logger.debug("imageio-ffmpeg setup notice: %s", type(e).__name__)

BACKEND_DIR = Path(__file__).resolve().parent.parent.parent
LOCAL_QWEN_DIR = BACKEND_DIR / "models" / "qwen_base"
DEFAULT_VOICE = "en-US-JennyNeural"
DIFFICULTY_LEVELS = ("beginner", "intermediate", "advanced")

CONVERSATION_TOPICS = [
    {
        "id": "intro",
        "title": "Self Introduction & College Life",
        "category": "Daily Conversation",
        "description": "Practice introducing yourself, your college, degree, and personal interests.",
        "starter_question": "Hello! It's great to meet you. Could you please introduce yourself and tell me what you're currently studying or working on?",
    },
    {
        "id": "hr_interview",
        "title": "HR & Behavioral Interview",
        "category": "Career Preparation",
        "description": "Answer standard HR questions about teamwork, challenges, and aspirations.",
        "starter_question": "Welcome to our interview session. To start, tell me about a time you worked on a challenging project and how you handled difficulties.",
    },
    {
        "id": "project_presentation",
        "title": "Explaining Your College Project",
        "category": "Technical & Academic",
        "description": "Describe an engineering or software project, technologies used, and outcomes.",
        "starter_question": "I would love to learn about a recent project you built. What problem were you trying to solve, and what technologies did you choose?",
    },
    {
        "id": "workplace_chat",
        "title": "Workplace Communication & Standup",
        "category": "Professional",
        "description": "Simulate giving a daily scrum update or discussing deadlines with colleagues.",
        "starter_question": "Good morning! Let's do a quick daily standup. What did you work on yesterday, and what are your priorities for today?",
    },
    {
        "id": "daily_routine",
        "title": "Daily Routine & Hobbies",
        "category": "General Fluency",
        "description": "Talk freely about how you spend your day, hobbies, and favorite books or movies.",
        "starter_question": "Tell me about your ideal weekend. What hobbies or activities do you enjoy the most when you have free time?",
    },
    {
        "id": "impromptu_speech",
        "title": "1-Minute Impromptu Speech (JAM)",
        "category": "Public Speaking",
        "description": "Practice Just-A-Minute continuous speaking on an unexpected topic.",
        "starter_question": "Here is your 1-minute topic: 'Is Artificial Intelligence making our lives better or more complex?' Please share your thoughts!",
    },
]

FILLER_WORDS = [
    r"\bum\b", r"\buh\b", r"\buhm\b", r"\buhh\b",
    r"\byou know\b", r"\blike\b", r"\bbasically\b",
    r"\bactually\b", r"\bliterally\b", r"\bsort of\b",
    r"\bkind of\b", r"\bi mean\b", r"\bright\b", r"\bya\b",
]

_AUDIO_MIME_TYPES = {
    ".wav": "audio/wav",
    ".mp3": "audio/mpeg",
    ".m4a": "audio/mp4",
    ".webm": "audio/webm",
    ".ogg": "audio/ogg",
    ".mp4": "audio/mp4",
    ".flac": "audio/flac",
}

ASSESSMENT_SCHEMA: Dict[str, Any] = {
    "type": "object",
    "properties": {
        "spoken_language": {"type": "string", "enum": ["English", "Hindi", "Mixed Hindi-English", "Other", "Unclear"]},
        "hindi_detected": {"type": "boolean"},
        "hindi_segments": {"type": "array", "items": {"type": "string"}},
        "english_translation": {"type": "string"},
        "fluency_score_10": {"type": "number"},
        "grammar_score_10": {"type": "number"},
        "vocabulary_score_10": {"type": "number"},
        "pronunciation_score_10": {"type": "number"},
        "english_usage_score_10": {"type": "number"},
        "strengths": {"type": "array", "items": {"type": "string"}},
        "areas_for_improvement": {"type": "array", "items": {"type": "string"}},
        "recommendations": {"type": "array", "items": {"type": "string"}},
        "grammar_findings": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "original": {"type": "string"},
                    "suggestion": {"type": "string"},
                    "error_category": {"type": "string"},
                    "explanation": {"type": "string"},
                },
                "required": ["original", "suggestion", "error_category", "explanation"],
            },
        },
        "coach_reply": {"type": "string"},
    },
    "required": [
        "spoken_language", "hindi_detected", "hindi_segments", "english_translation",
        "fluency_score_10", "grammar_score_10", "vocabulary_score_10",
        "pronunciation_score_10", "english_usage_score_10", "strengths",
        "areas_for_improvement", "recommendations", "grammar_findings", "coach_reply",
    ],
}

LANGUAGE_SCHEMA: Dict[str, Any] = {
    "type": "object",
    "properties": {
        "spoken_language": {"type": "string", "enum": ["English", "Hindi", "Mixed Hindi-English", "Other", "Unclear"]},
        "hindi_detected": {"type": "boolean"},
        "hindi_segments": {"type": "array", "items": {"type": "string"}},
        "english_translation": {"type": "string"},
    },
    "required": ["spoken_language", "hindi_detected", "hindi_segments", "english_translation"],
}

GRAMMAR_SCHEMA: Dict[str, Any] = {
    "type": "object",
    "properties": {
        "findings": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "original": {"type": "string"},
                    "suggestion": {"type": "string"},
                    "error_category": {"type": "string"},
                    "explanation": {"type": "string"},
                },
                "required": ["original", "suggestion", "error_category", "explanation"],
            },
        }
    },
    "required": ["findings"],
}

# Thread safety locks & shared state
_model_lock = threading.Lock()
_gemini_lock = threading.Lock()
_memory_lock = threading.Lock()
_conversation_memory: Dict[str, List[Dict[str, str]]] = {}

# Lazy loaded clients & models
_gemini_client = None
_whisper_model = None
_whisper_model_name = None
_qwen_model = None
_qwen_tokenizer = None


def should_use_gemini() -> bool:
    """Return True when Gemini is configured as the preferred provider and has an API key."""
    return settings.ENGLISH_AI_PROVIDER == "gemini" and bool((settings.GEMINI_API_KEY or "").strip())


def _safe_error_reason(exc: Exception) -> str:
    """Summarize an exception without ever leaking API keys or raw auth headers."""
    text = str(exc)
    if "429" in text or "RESOURCE_EXHAUSTED" in text:
        return "External AI rate limit reached; using local speech coach."
    if "401" in text or "403" in text or "API_KEY_INVALID" in text or "UNAUTHENTICATED" in text:
        return "External AI authentication unavailable; using local speech coach."
    if "404" in text or "NOT_FOUND" in text:
        return "Configured external AI model unavailable; using local speech coach."
    return f"External AI temporarily unavailable ({type(exc).__name__}); using local speech coach."


def _get_gemini_client():
    """Create the Google GenAI client lazily without logging credentials."""
    global _gemini_client
    key = (settings.GEMINI_API_KEY or "").strip()
    if not key:
        raise RuntimeError("GEMINI_API_KEY is not configured.")
    if _gemini_client is None:
        with _gemini_lock:
            if _gemini_client is None:
                from google import genai

                timeout_ms = max(10, int(settings.GEMINI_REQUEST_TIMEOUT_SECONDS)) * 1000
                _gemini_client = genai.Client(
                    api_key=key,
                    http_options={"api_version": "v1beta", "timeout": timeout_ms},
                )
    return _gemini_client


def get_whisper_model():
    """Load Whisper model lazily (prefers small, falls back to base)."""
    global _whisper_model, _whisper_model_name
    if settings.is_render_free:
        raise RuntimeError(
            "Local Whisper fallback is disabled in render_free profile (512 MB RAM limit). "
            "Configure GEMINI_API_KEY and enable Gemini AI processing."
        )
    if _whisper_model is not None:
        return _whisper_model

    import torch
    import whisper

    with _model_lock:
        if _whisper_model is None:
            device = "cuda" if torch.cuda.is_available() else "cpu"
            for model_name in ["small", "base"]:
                try:
                    logger.info("Loading Whisper (%s) on %s...", model_name, device)
                    _whisper_model = whisper.load_model(model_name, device=device)
                    _whisper_model_name = model_name
                    break
                except Exception as e:
                    logger.warning("Could not load whisper-%s: %s", model_name, type(e).__name__)
            if _whisper_model is None:
                raise RuntimeError("Failed to load any Whisper model.")
    return _whisper_model


def get_qwen_base():
    """Load base Qwen2.5-1.5B-Instruct WITHOUT career LoRA adapter."""
    global _qwen_model, _qwen_tokenizer
    if settings.is_render_free:
        raise RuntimeError(
            "Local Qwen fallback is disabled in render_free profile (512 MB RAM limit). "
            "Configure GEMINI_API_KEY and enable Gemini AI processing."
        )
    if _qwen_model is not None:
        return _qwen_model, _qwen_tokenizer

    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer

    with _model_lock:
        if _qwen_model is None:
            source = str(LOCAL_QWEN_DIR) if LOCAL_QWEN_DIR.exists() else "Qwen/Qwen2.5-1.5B-Instruct"
            device = "cuda" if torch.cuda.is_available() else "cpu"
            dtype = torch.float16 if device == "cuda" else torch.float32

            _qwen_tokenizer = AutoTokenizer.from_pretrained(source)
            if _qwen_tokenizer.pad_token is None:
                _qwen_tokenizer.pad_token = _qwen_tokenizer.eos_token

            if device == "cuda":
                _qwen_model = AutoModelForCausalLM.from_pretrained(
                    source, torch_dtype=dtype, device_map={"": "cuda"}
                )
            else:
                _qwen_model = AutoModelForCausalLM.from_pretrained(
                    source, torch_dtype=dtype, low_cpu_mem_usage=True
                ).to("cpu")

            _qwen_model.eval()
    return _qwen_model, _qwen_tokenizer


def get_audio_duration(audio_path: str) -> float:
    """Extract audio duration in seconds using ffprobe, ffmpeg -i, or wave fallback."""
    try:
        cmd = [
            "ffprobe", "-v", "error",
            "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1",
            str(audio_path),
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
            return round(wf.getnframes() / float(wf.getframerate()), 2)
    except Exception:
        return 0.0


def measure_speech(audio_path: str, transcript: str, duration_override: Optional[float] = None) -> Dict[str, Any]:
    """Calculate speaking metrics: duration, WPM, vocabulary diversity, filler words."""
    duration = duration_override if duration_override is not None else get_audio_duration(audio_path)
    words = re.findall(r"\b[\w]+(?:['’][\w]+)?\b", transcript, flags=re.UNICODE)
    english_words = re.findall(r"\b[A-Za-z]+(?:['’][A-Za-z]+)?\b", transcript)
    devanagari_words = re.findall(r"[\u0900-\u097F]+", transcript)
    word_count = len(words)
    wpm = round((word_count * 60.0) / duration, 1) if duration > 0 else 0.0
    unique_words = len({word.casefold() for word in words})
    diversity = round(unique_words / word_count, 3) if word_count > 0 else 0.0

    detected_fillers = []
    total_fillers = 0
    transcript_lower = transcript.casefold()
    for pattern in FILLER_WORDS:
        matches = re.findall(pattern, transcript_lower, flags=re.UNICODE)
        if matches:
            count = len(matches)
            detected_fillers.append({"word": pattern.replace(r"\b", ""), "count": count})
            total_fillers += count

    if duration <= 0:
        pace_label = "Unavailable"
        pace_advice = "Audio duration could not be determined, so speaking pace was not calculated."
    elif wpm < 90:
        pace_label = "Hesitant"
        pace_advice = "Your speaking pace is quite slow. Practice speaking in complete phrases without pausing excessively."
    elif wpm < 120:
        pace_label = "Deliberate"
        pace_advice = "A steady, thoughtful pace. You can gradually increase your speed to sound more natural."
    elif wpm <= 165:
        pace_label = "Optimal"
        pace_advice = "Excellent conversational pace! Clear, natural, and easy for listeners to follow."
    elif wpm <= 190:
        pace_label = "Brisk"
        pace_advice = "Good energy, but ensure clear articulation of every word so key ideas aren't missed."
    else:
        pace_label = "Rushed"
        pace_advice = "You're speaking very fast. Try pausing at punctuation marks to give your speech clarity."

    return {
        "duration_seconds": duration,
        "word_count": word_count,
        "english_word_count": len(english_words),
        "hindi_word_count": len(devanagari_words),
        "unique_word_count": unique_words,
        "wpm": wpm,
        "vocabulary_diversity": diversity,
        "pace_label": pace_label,
        "pace_advice": pace_advice,
        "filler_words": detected_fillers,
        "total_fillers": total_fillers,
    }


def _parse_json_response(text: str) -> Dict[str, Any]:
    if not text or not text.strip():
        raise RuntimeError("Gemini returned an empty response.")
    cleaned = text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", cleaned, flags=re.IGNORECASE)
    result = json.loads(cleaned)
    if not isinstance(result, dict):
        raise RuntimeError("Gemini returned an unexpected JSON shape.")
    return result


def _score(value: Any) -> float:
    try:
        return round(max(0.0, min(10.0, float(value))), 1)
    except (TypeError, ValueError):
        return 0.0


def _clean_string_list(value: Any) -> List[str]:
    if not isinstance(value, list):
        return []
    return [str(item).strip() for item in value if str(item).strip()][:8]


def _language_note(hindi_detected: bool, spoken_language: str) -> str:
    if hindi_detected:
        return "Hindi was detected in this answer. For English practice, try saying the same idea in English too."
    if spoken_language in {"Other", "Unclear"}:
        return "The spoken language was not confidently identified. Check the transcript and try recording in a quieter place."
    return "No Hindi was detected in this answer."


def normalize_language_result(result: Dict[str, Any], transcript: str) -> Dict[str, Any]:
    allowed = {"English", "Hindi", "Mixed Hindi-English", "Other", "Unclear"}
    language = str(result.get("spoken_language", "Unclear")).strip()
    if language not in allowed:
        lower = language.lower()
        if "hindi" in lower and ("english" in lower or "mixed" in lower or "hinglish" in lower):
            language = "Mixed Hindi-English"
        elif "hindi" in lower:
            language = "Hindi"
        elif "english" in lower:
            language = "English"
        else:
            language = "Unclear"

    devanagari_present = bool(re.search(r"[\u0900-\u097F]", transcript))
    hindi_detected = bool(result.get("hindi_detected", False)) or language in {"Hindi", "Mixed Hindi-English"} or devanagari_present
    if devanagari_present and language == "English":
        language = "Mixed Hindi-English" if re.search(r"[A-Za-z]", transcript) else "Hindi"
    if hindi_detected and language == "Unclear":
        language = "Mixed Hindi-English" if re.search(r"[A-Za-z]", transcript) else "Hindi"

    segments = _clean_string_list(result.get("hindi_segments"))
    if hindi_detected and not segments and language == "Hindi":
        segments = [transcript.strip()] if transcript.strip() else []

    return {
        "spoken_language": language,
        "hindi_detected": hindi_detected,
        "hindi_segments": segments,
        "english_translation": str(result.get("english_translation", "")).strip(),
        "language_note": _language_note(hindi_detected, language),
    }


def _normalize_assessment(result: Dict[str, Any], transcript: str) -> Dict[str, Any]:
    language = normalize_language_result(result, transcript)
    dimensions = {
        "fluency_score_10": _score(result.get("fluency_score_10")),
        "grammar_score_10": _score(result.get("grammar_score_10")),
        "vocabulary_score_10": _score(result.get("vocabulary_score_10")),
        "pronunciation_score_10": _score(result.get("pronunciation_score_10")),
        "english_usage_score_10": _score(result.get("english_usage_score_10")),
    }
    overall = round(sum(dimensions.values()) / len(dimensions), 1)
    if overall >= 8.5:
        rating = "Excellent"
    elif overall >= 7.0:
        rating = "Good"
    elif overall >= 5.0:
        rating = "Developing"
    else:
        rating = "Needs practice"

    findings = result.get("grammar_findings")
    if not isinstance(findings, list):
        findings = []
    normalized_findings = []
    for item in findings[:10]:
        if isinstance(item, dict):
            orig = str(item.get("original", "")).strip()
            sugg = str(item.get("suggestion", "")).strip()
            if not sugg or sugg.casefold() == orig.casefold():
                continue
            normalized_findings.append({
                "original": orig,
                "suggestion": sugg,
                "error_category": str(item.get("error_category", "Grammar")),
                "explanation": str(item.get("explanation", "")),
            })

    return {
        **language,
        **dimensions,
        "overall_score_10": overall,
        "rating": rating,
        "strengths": _clean_string_list(result.get("strengths")),
        "areas_for_improvement": _clean_string_list(result.get("areas_for_improvement")),
        "recommendations": _clean_string_list(result.get("recommendations")),
        "grammar_findings": normalized_findings,
        "coach_reply": str(result.get("coach_reply", "")).strip(),
    }


def refine_language_word_counts(metrics: Dict[str, Any], transcript: str, hindi_segments: Any) -> Dict[str, Any]:
    words = re.findall(r"\b[\w]+(?:['’][\w]+)?\b", transcript, flags=re.UNICODE)
    folded_words = [word.casefold() for word in words]
    hindi_positions = {i for i, word in enumerate(words) if re.search(r"[\u0900-\u097F]", word)}

    if isinstance(hindi_segments, list):
        for segment in hindi_segments:
            segment_words = re.findall(r"\b[\w]+(?:['’][\w]+)?\b", str(segment), flags=re.UNICODE)
            folded_segment = [word.casefold() for word in segment_words]
            if not folded_segment:
                continue
            for start in range(len(folded_words) - len(folded_segment) + 1):
                if folded_words[start:start + len(folded_segment)] == folded_segment:
                    hindi_positions.update(range(start, start + len(folded_segment)))

    english_positions = {
        i for i, word in enumerate(words)
        if re.fullmatch(r"[A-Za-z]+(?:['’][A-Za-z]+)?", word)
    }
    refined = dict(metrics)
    refined["hindi_word_count"] = len(hindi_positions)
    refined["english_word_count"] = len(english_positions - hindi_positions)
    return refined


# ==============================================================================
# Gemini Speech, Assessment, Grammar & Conversation
# ==============================================================================

def _upload_audio_file(client: Any, audio_path: str) -> Any:
    mime_type = _AUDIO_MIME_TYPES.get(Path(audio_path).suffix.lower())
    if not mime_type:
        raise ValueError(f"Unsupported audio file extension: {Path(audio_path).suffix}")
    return client.files.upload(file=audio_path, config={"mime_type": mime_type})


def _delete_uploaded_file(client: Any, uploaded_file: Any) -> None:
    name = getattr(uploaded_file, "name", None)
    if name:
        try:
            client.files.delete(name=name)
        except Exception as exc:
            logger.warning("Gemini temporary audio cleanup notice: %s", type(exc).__name__)


def _transcribe_uploaded_file_gemini(client: Any, uploaded_file: Any) -> str:
    audio_uri = getattr(uploaded_file, "uri", None)
    if not audio_uri:
        raise RuntimeError("Gemini did not return an audio URI for transcription.")
    audio_input = {"type": "audio", "uri": audio_uri}
    mime_type = getattr(uploaded_file, "mime_type", None)
    if mime_type:
        audio_input["mime_type"] = mime_type
    response = client.interactions.create(
        model=settings.GEMINI_TRANSCRIPTION_MODEL,
        input=[audio_input],
        generation_config={
            "transcription_config": {
                "language_codes": [],
                "mode": {"type": "verbatim"},
            }
        },
        timeout=settings.GEMINI_REQUEST_TIMEOUT_SECONDS,
    )
    transcript = str(getattr(response, "output_text", "") or "").strip()
    if not transcript:
        raise RuntimeError("Gemini did not detect speech in this recording.")
    return transcript


def detect_transcript_language_gemini(transcript: str) -> Dict[str, Any]:
    client = _get_gemini_client()
    prompt = (
        "Identify the language actually spoken in this verbatim speech transcript. "
        "Classify it as English, Hindi, Mixed Hindi-English, Other, or Unclear. "
        "Treat romanized Hindi/Hinglish as Hindi; do not mistake it for English. "
        "Return Hindi fragments exactly as they appear in the transcript and provide a concise English translation.\n\n"
        f"Transcript:\n{transcript}"
    )
    response = client.models.generate_content(
        model=settings.GEMINI_ASSESSMENT_MODEL,
        contents=prompt,
        config={"response_mime_type": "application/json", "response_json_schema": LANGUAGE_SCHEMA, "temperature": 0.0},
    )
    return normalize_language_result(_parse_json_response(getattr(response, "text", "") or ""), transcript)


def _assessment_prompt(transcript: str, metrics: Dict[str, Any], difficulty: str, topic_id: str) -> str:
    topic = next((item["title"] for item in CONVERSATION_TOPICS if item["id"] == topic_id), "General speaking")
    level_guidance = {
        "beginner": "Use beginner expectations: prioritize understandable short sentences, willingness to speak, and simple grammar.",
        "intermediate": "Use intermediate expectations: assess connected ideas, mostly accurate grammar, useful vocabulary, and natural pace.",
        "advanced": "Use advanced expectations: assess precise grammar, nuanced vocabulary, coherent structure, natural phrasing, and confident delivery.",
    }.get(difficulty, "Use intermediate expectations.")
    return f"""You are a fair, supportive English-speaking coach. Assess the attached audio and its verbatim transcript.

Practice level: {difficulty}
Level rubric: {level_guidance}
Topic: {topic}
Measured duration: {metrics['duration_seconds']} seconds
Measured speaking rate: {metrics['wpm']} total words per minute

Verbatim transcript (preserve fillers, pauses, Hindi/code-switching, and mistakes):
{transcript}

Requirements:
- Listen to the audio to assess pronunciation clarity and intelligibility; do not guess pronunciation from text alone, and do not penalize accents unless intelligibility is reduced.
- Distinguish genuine grammar mistakes from possible speech-recognition artifacts.
- Detect whether the person spoke English, Hindi, mixed Hindi-English/Hinglish, another language, or unclear.
- Score fluency, grammar, vocabulary, pronunciation, and English usage independently from 0 to 10 (these are coaching estimates, not certified proficiency scores).
- List only corrections supported by the transcript; avoid false positives.
- Give 1-3 concise strengths, 1-3 specific improvement points, and 2-4 actionable practice recommendations/exercises. Keep coach_reply warm, encouraging, and concise."""


def assess_audio_gemini(audio_path: str, difficulty: str, topic_id: str) -> Dict[str, Any]:
    client = _get_gemini_client()
    # Run local ffmpeg duration probe concurrently with Gemini upload + transcription
    with ThreadPoolExecutor(max_workers=1) as pool:
        duration_future = pool.submit(get_audio_duration, audio_path)
        uploaded_file = _upload_audio_file(client, audio_path)
        try:
            transcript = _transcribe_uploaded_file_gemini(client, uploaded_file)
            precomputed_duration = duration_future.result(timeout=10)
            metrics = measure_speech(audio_path, transcript, duration_override=precomputed_duration)
            response = client.models.generate_content(
                model=settings.GEMINI_ASSESSMENT_MODEL,
                contents=[_assessment_prompt(transcript, metrics, difficulty, topic_id), uploaded_file],
                config={
                    "response_mime_type": "application/json",
                    "response_json_schema": ASSESSMENT_SCHEMA,
                    "temperature": 0.1,
                    "max_output_tokens": 700,
                },
            )
            raw_assessment = _parse_json_response(getattr(response, "text", "") or "")
            assessment = _normalize_assessment(raw_assessment, transcript)
            metrics = refine_language_word_counts(metrics, transcript, assessment["hindi_segments"])
            return {
                "provider": "gemini",
                "fallback_reason": None,
                "transcript": transcript,
                "difficulty": difficulty,
                "topic_id": topic_id,
                "speech_metrics": metrics,
                "assessment": assessment,
                "spoken_language": assessment["spoken_language"],
                "hindi_detected": assessment["hindi_detected"],
                "language_note": assessment["language_note"],
                "overall_score_10": assessment["overall_score_10"],
                "rating": assessment["rating"],
                "grammar_findings": assessment["grammar_findings"],
                "strengths": assessment["strengths"],
                "areas_for_improvement": assessment["areas_for_improvement"],
                "recommendations": assessment["recommendations"],
                "ai_response": assessment["coach_reply"],
            }
        finally:
            _delete_uploaded_file(client, uploaded_file)


# ==============================================================================
# Local Whisper + Qwen Implementations (Preserved & Fallback)
# ==============================================================================

def transcribe_audio_local(audio_path: str) -> str:
    import torch
    model = get_whisper_model()
    use_fp16 = torch.cuda.is_available()
    with _model_lock:
        result = model.transcribe(str(audio_path), language="en", fp16=use_fp16)
        return result.get("text", "").strip()


def analyze_grammar_local(text: str) -> List[Dict[str, Any]]:
    if not text or len(text.strip()) < 3:
        return []
    model, tokenizer = get_qwen_base()
    system_prompt = (
        "You are an expert English Grammar and Fluency Evaluator. Analyze the provided user sentence.\n"
        "Identify any grammatical, prepositional, subject-verb agreement, or tense mistakes.\n"
        "If there are NO mistakes, output an empty JSON list: []\n"
        "If there ARE mistakes, output a JSON list of objects with keys: original, suggestion, error_category, explanation.\n"
        "Return strictly valid JSON with no markdown formatting or extra text."
    )
    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": f'Sentence to analyze:\n"{text}"'},
    ]
    import torch
    prompt = tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
    device = "cuda" if torch.cuda.is_available() else "cpu"
    tokens = tokenizer(prompt, return_tensors="pt").to(device)
    with _model_lock, torch.inference_mode():
        generated = model.generate(**tokens, max_new_tokens=220, do_sample=False, pad_token_id=tokenizer.eos_token_id)
    raw_output = tokenizer.decode(generated[0][tokens["input_ids"].shape[-1]:], skip_special_tokens=True).strip()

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
                    if not sugg or sugg.casefold() == orig.casefold():
                        continue
                    if "no error" in exp or "no mistake" in exp or "grammatically correct" in exp:
                        continue
                    cleaned.append(item)
                return cleaned
    except Exception:
        pass
    return []


def chat_with_ai_local(user_text: str, session_id: str, difficulty: str = "intermediate", topic_id: str = "intro") -> str:
    model, tokenizer = get_qwen_base()
    diff = (difficulty or "intermediate").lower()
    if diff == "beginner":
        style_instruction = (
            "The student is a BEGINNER in spoken English. Use simple vocabulary, short and clear sentences, "
            "and a very supportive, encouraging tone. Ask ONE simple, direct question at the end."
        )
    elif diff == "advanced":
        style_instruction = (
            "The student is ADVANCED in spoken English. Use sophisticated, natural vocabulary, "
            "professional idioms, and ask a thought-provoking follow-up question."
        )
    else:
        style_instruction = (
            "The student is an INTERMEDIATE English learner. Speak naturally and conversationally. "
            "Keep your response concise (2-4 sentences) and ask ONE relevant follow-up question."
        )
    matched_topic = next((t for t in CONVERSATION_TOPICS if t["id"] == topic_id), None)
    topic_context = f"Topic of discussion: {matched_topic['title']}." if matched_topic else ""
    system_message = {
        "role": "system",
        "content": (
            "You are Emma, an AI English Speaking Coach and conversation partner.\n"
            f"{topic_context}\n{style_instruction}\n"
            "Keep your reply under 70 words. Do NOT add meta-commentary."
        ),
    }
    with _model_lock:
        with _memory_lock:
            history = list(_conversation_memory.get(session_id, []))[-6:]
        messages = [system_message] + history + [{"role": "user", "content": user_text}]
        import torch
        prompt = tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
        device = "cuda" if torch.cuda.is_available() else "cpu"
        tokens = tokenizer(prompt, return_tensors="pt").to(device)
        with torch.inference_mode():
            generated = model.generate(
                **tokens, max_new_tokens=90, do_sample=True, temperature=0.7, top_p=0.9, pad_token_id=tokenizer.eos_token_id
            )
        reply = tokenizer.decode(generated[0][tokens["input_ids"].shape[-1]:], skip_special_tokens=True).strip()
        with _memory_lock:
            mem = _conversation_memory.setdefault(session_id, [])
            mem.extend([{"role": "user", "content": user_text}, {"role": "assistant", "content": reply}])
            _conversation_memory[session_id] = mem[-16:]
    return reply


def generate_feedback_report(metrics: Dict[str, Any], grammar_findings: List[Dict[str, Any]]) -> Dict[str, Any]:
    strengths, areas_for_improvement, recommendations = [], [], []
    wpm = metrics.get("wpm", 0)
    diversity = metrics.get("vocabulary_diversity", 0)
    total_fillers = metrics.get("total_fillers", 0)

    if 115 <= wpm <= 165:
        strengths.append("Pacing: Your speaking rate is natural, confident, and conversational.")
    if diversity >= 0.65:
        strengths.append("Vocabulary: Good lexical variety with minimal repetitive phrasing.")
    if total_fillers == 0:
        strengths.append("Clarity: Zero filler words detected.")
    elif total_fillers <= 2:
        strengths.append("Focus: Very few filler words, keeping your speech clean and direct.")
    if not grammar_findings:
        strengths.append("Grammar: No obvious grammatical or agreement errors found.")
    if not strengths:
        strengths.append("Engagement: Willingness to communicate your ideas aloud and practice actively.")

    if 0 < wpm < 100:
        areas_for_improvement.append("Hesitation: Build confidence by reading English paragraphs aloud for 5 minutes daily.")
    elif wpm > 175:
        areas_for_improvement.append("Speed Control: Slow down slightly to give listeners time to absorb your points.")
    if total_fillers > 3:
        areas_for_improvement.append(f"Filler Habit: Detected {total_fillers} filler words. Pause silently instead of saying 'um' or 'like'.")
    if diversity < 0.5 and metrics.get("word_count", 0) > 25:
        areas_for_improvement.append("Vocabulary Range: Try using descriptive synonyms instead of repeating common words.")
    if grammar_findings:
        areas_for_improvement.append(f"Grammar Precision: {len(grammar_findings)} sentence(s) had phrasing or agreement issues to refine.")

    recommendations.append("Repeat your corrected sentences aloud twice to train your vocal memory.")
    recommendations.append("Practice 1-minute impromptu answers without using any filler words.")
    recommendations.append("Listen back to your recording and observe your rhythm and breath pauses.")
    return {"strengths": strengths, "areas_for_improvement": areas_for_improvement, "recommendations": recommendations}


# ==============================================================================
# Public Hybrid Facade (Gemini Primary + Local Fallback)
# ==============================================================================

def transcribe_audio_with_metadata(audio_path: str, allow_gemini: bool = True) -> Dict[str, Any]:
    if allow_gemini and should_use_gemini():
        try:
            client = _get_gemini_client()
            uploaded_file = _upload_audio_file(client, audio_path)
            try:
                transcript = _transcribe_uploaded_file_gemini(client, uploaded_file)
            finally:
                _delete_uploaded_file(client, uploaded_file)
            lang = detect_transcript_language_gemini(transcript)
            return {"transcript": transcript, "language_analysis": lang, "provider": "gemini", "fallback_reason": None}
        except Exception as exc:
            reason = _safe_error_reason(exc)
            logger.warning("Gemini transcription fallback: %s", reason)
            transcript = transcribe_audio_local(audio_path)
            return {"transcript": transcript, "language_analysis": None, "provider": "local_fallback", "fallback_reason": reason}

    transcript = transcribe_audio_local(audio_path)
    return {"transcript": transcript, "language_analysis": None, "provider": "local", "fallback_reason": None}


def transcribe_audio(audio_path: str) -> str:
    """Backward-compatible single-string transcription helper."""
    return transcribe_audio_with_metadata(audio_path).get("transcript", "")


def analyze_grammar_with_meta(text: str, allow_gemini: bool = True) -> Dict[str, Any]:
    if not text or len(text.strip()) < 3:
        return {"findings": [], "provider": "local", "fallback_reason": None}

    if allow_gemini and should_use_gemini():
        try:
            prompt = (
                "Check this transcript for English grammar or natural phrasing issues. "
                "Ignore Hindi text and do not call Hindi grammar an English error. "
                "Return only JSON matching the schema. Use an empty findings array if there are no clear English errors.\n\n"
                f"Transcript:\n{text}"
            )
            response = _get_gemini_client().models.generate_content(
                model=settings.GEMINI_ASSESSMENT_MODEL,
                contents=prompt,
                config={"response_mime_type": "application/json", "response_json_schema": GRAMMAR_SCHEMA, "temperature": 0.0, "max_output_tokens": 400},
            )
            result = _parse_json_response(getattr(response, "text", "") or "")
            raw = result.get("findings", [])
            findings = []
            if isinstance(raw, list):
                for item in raw:
                    if isinstance(item, dict):
                        orig = str(item.get("original", "")).strip()
                        sugg = str(item.get("suggestion", "")).strip()
                        if sugg and sugg.casefold() != orig.casefold():
                            findings.append(item)
            return {"findings": findings, "provider": "gemini", "fallback_reason": None}
        except Exception as exc:
            reason = _safe_error_reason(exc)
            logger.warning("Gemini grammar fallback: %s", reason)
            return {"findings": analyze_grammar_local(text), "provider": "local_fallback", "fallback_reason": reason}

    return {"findings": analyze_grammar_local(text), "provider": "local", "fallback_reason": None}


def analyze_grammar(text: str) -> List[Dict[str, Any]]:
    return analyze_grammar_with_meta(text)["findings"]


def chat_with_ai_with_meta(
    user_text: str,
    session_id: str,
    difficulty: str = "intermediate",
    topic_id: str = "intro",
    allow_gemini: bool = True,
) -> Dict[str, Any]:
    diff = (difficulty or "intermediate").lower()
    if diff not in DIFFICULTY_LEVELS:
        diff = "intermediate"

    if allow_gemini and should_use_gemini():
        try:
            topic = next((item["title"] for item in CONVERSATION_TOPICS if item["id"] == topic_id), "General speaking")
            style = {
                "beginner": "Use simple English, short sentences, supportive tone, and one clear follow-up question.",
                "intermediate": "Use natural conversational English, workplace/real-life context, and one relevant follow-up question.",
                "advanced": "Use nuanced, professional English suited for interviews/debates and ask a thoughtful follow-up question.",
            }[diff]
            with _memory_lock:
                history = list(_conversation_memory.get(session_id, []))[-6:]
            transcript = "\n".join(f"{item['role']}: {item['content']}" for item in history)
            prompt = (
                f"You are Emma, a supportive English speaking coach. Topic: {topic}. {style} "
                "Gently model or correct major grammar mistakes naturally without interrupting every sentence. "
                "If the learner uses Hindi or Hinglish, acknowledge it kindly and invite them to try in English. "
                "Keep the response under 75 words.\n"
                f"Recent conversation:\n{transcript or '(none)'}\nLearner: {user_text}"
            )
            response = _get_gemini_client().models.generate_content(
                model=settings.GEMINI_ASSESSMENT_MODEL,
                contents=prompt,
                config={"temperature": 0.4, "max_output_tokens": 160},
            )
            reply = str(getattr(response, "text", "") or "").strip()
            if not reply:
                raise RuntimeError("Gemini returned an empty coaching response.")
            with _memory_lock:
                mem = _conversation_memory.setdefault(session_id, [])
                mem.extend([{"role": "user", "content": user_text}, {"role": "assistant", "content": reply}])
                _conversation_memory[session_id] = mem[-16:]
            return {"reply": reply, "provider": "gemini", "fallback_reason": None}
        except Exception as exc:
            reason = _safe_error_reason(exc)
            logger.warning("Gemini conversation fallback: %s", reason)
            return {
                "reply": chat_with_ai_local(user_text, session_id, diff, topic_id),
                "provider": "local_fallback",
                "fallback_reason": reason,
            }

    return {
        "reply": chat_with_ai_local(user_text, session_id, diff, topic_id),
        "provider": "local",
        "fallback_reason": None,
    }


def chat_with_ai(user_text: str, session_id: str, difficulty: str = "intermediate", topic_id: str = "intro") -> str:
    return chat_with_ai_with_meta(user_text, session_id, difficulty, topic_id)["reply"]


def assess_audio(
    audio_path: str,
    difficulty: str = "intermediate",
    topic_id: str = "intro",
    allow_gemini: bool = True,
) -> Dict[str, Any]:
    """Run Gemini multimodal assessment when enabled, with automatic local Whisper+Qwen fallback."""
    diff = (difficulty or "intermediate").lower()
    if diff not in DIFFICULTY_LEVELS:
        diff = "intermediate"

    fallback_reason = None
    if allow_gemini and should_use_gemini():
        try:
            return assess_audio_gemini(audio_path, diff, topic_id)
        except Exception as exc:
            fallback_reason = _safe_error_reason(exc)
            logger.warning("Gemini assessment fallback: %s", fallback_reason)

    transcript = transcribe_audio_local(audio_path)
    if not transcript:
        raise ValueError("No speech was detected in the recording. Please speak clearly into your microphone.")
    metrics = measure_speech(audio_path, transcript)
    grammar_findings = analyze_grammar_local(transcript)
    feedback = generate_feedback_report(metrics, grammar_findings)
    ai_response = chat_with_ai_local(transcript, f"local_{uuid.uuid4().hex[:8]}", diff, topic_id)

    return {
        "provider": "local_fallback" if fallback_reason else "local",
        "fallback_reason": fallback_reason,
        "transcript": transcript,
        "difficulty": diff,
        "topic_id": topic_id,
        "speech_metrics": metrics,
        "assessment": None,
        "spoken_language": "English",
        "hindi_detected": False,
        "language_note": None,
        "overall_score_10": None,
        "rating": None,
        "grammar_findings": grammar_findings,
        "strengths": feedback["strengths"],
        "areas_for_improvement": feedback["areas_for_improvement"],
        "recommendations": feedback["recommendations"],
        "ai_response": ai_response,
    }


async def generate_speech(text: str, voice_name: str = DEFAULT_VOICE) -> bytes:
    """Generate spoken AI voice using Edge TTS."""
    import edge_tts

    with tempfile.TemporaryDirectory() as tmp_dir:
        out_file = Path(tmp_dir) / f"tts_{uuid.uuid4().hex}.mp3"
        communicate = edge_tts.Communicate(text=text, voice=voice_name)
        await communicate.save(str(out_file))
        return out_file.read_bytes()
