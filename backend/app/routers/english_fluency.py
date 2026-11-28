"""
CareerPilot AI - EnglishFluency AI Router
Endpoints for Spoken English Learning:
- GET /api/english/topics
- POST /api/english/transcribe
- POST /api/english/conversation
- POST /api/english/grammar
- POST /api/english/assess
- GET /api/english/history
- POST /api/english/practice/submit
- GET /api/english/progress
"""

import os
import uuid
import base64
import tempfile
import pathlib
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, UploadFile, File, Form, HTTPException, status, Header
from pydantic import BaseModel, Field
from starlette.concurrency import run_in_threadpool

from app.services.english_fluency_engine import (
    CONVERSATION_TOPICS,
    transcribe_audio,
    measure_speech,
    analyze_grammar,
    chat_with_ai,
    generate_speech,
    generate_feedback_report,
    get_audio_duration
)
from app.services.supabase_service import supabase_service

router = APIRouter(prefix="/api/english", tags=["EnglishFluency AI"])

ALLOWED_AUDIO_EXT = {".wav", ".mp3", ".m4a", ".webm", ".ogg", ".mp4", ".flac"}
MAX_AUDIO_MB = 25
MAX_AUDIO_BYTES = MAX_AUDIO_MB * 1024 * 1024


class ConversationRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=4000)
    session_id: Optional[str] = None
    difficulty: Optional[str] = "intermediate"
    topic_id: Optional[str] = "intro"
    include_voice: Optional[bool] = True
    voice_name: Optional[str] = "en-US-JennyNeural"


class GrammarCheckRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=3000)


class PracticeSubmitRequest(BaseModel):
    exercise_id: str
    exercise_title: str
    category: Optional[str] = "Daily Practice"
    transcript: str
    wpm: Optional[float] = 0.0
    filler_count: Optional[int] = 0
    grammar_score: Optional[float] = 100.0


@router.get("/topics")
async def get_topics():
    """List available spoken English conversation & practice topics."""
    return {"topics": CONVERSATION_TOPICS}


@router.post("/transcribe")
async def transcribe_speech(audio: UploadFile = File(...)):
    """Transcribe an uploaded voice recording to text using Whisper."""
    ext = pathlib.Path(audio.filename or "recording.wav").suffix.lower()
    if ext not in ALLOWED_AUDIO_EXT:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported audio format '{ext}'. Allowed: {', '.join(sorted(ALLOWED_AUDIO_EXT))}"
        )

    content = await audio.read()
    if len(content) == 0:
        raise HTTPException(status_code=400, detail="Uploaded audio file is empty.")
    if len(content) > MAX_AUDIO_BYTES:
        raise HTTPException(status_code=413, detail=f"Audio file exceeds {MAX_AUDIO_MB}MB limit.")

    with tempfile.NamedTemporaryFile(suffix=ext, delete=False) as tmp:
        tmp.write(content)
        tmp_path = tmp.name

    try:
        transcript = await run_in_threadpool(transcribe_audio, tmp_path)
        duration = await run_in_threadpool(get_audio_duration, tmp_path)
        return {
            "transcript": transcript,
            "duration_seconds": duration,
            "filename": audio.filename
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Transcription failed: {str(e)}")
    finally:
        try:
            os.remove(tmp_path)
        except Exception:
            pass


@router.post("/conversation")
async def handle_conversation(req: ConversationRequest):
    """Chat with the AI English Teacher Emma (powered by base Qwen 2.5-1.5B)."""
    sid = req.session_id or f"sess_{uuid.uuid4().hex[:12]}"

    try:
        ai_reply = await run_in_threadpool(
            chat_with_ai,
            req.text,
            sid,
            req.difficulty or "intermediate",
            req.topic_id or "intro"
        )

        voice_base64 = None
        voice_mime = None

        if req.include_voice and ai_reply:
            try:
                voice_bytes = await generate_speech(ai_reply, req.voice_name or "en-US-JennyNeural")
                voice_base64 = base64.b64encode(voice_bytes).decode("utf-8")
                voice_mime = "audio/mpeg"
            except Exception as v_err:
                print("TTS generation notice (silent fallback):", v_err)

        return {
            "session_id": sid,
            "ai_response": ai_reply,
            "voice_base64": voice_base64,
            "voice_mime_type": voice_mime,
            "difficulty": req.difficulty,
            "topic_id": req.topic_id
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Conversation engine error: {str(e)}")


@router.post("/grammar")
async def check_grammar(req: GrammarCheckRequest):
    """Analyze English grammar, detect errors and suggest natural corrections."""
    try:
        findings = await run_in_threadpool(analyze_grammar, req.text)
        return {
            "original_text": req.text,
            "error_count": len(findings),
            "findings": findings
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Grammar analysis failed: {str(e)}")


@router.post("/assess")
async def assess_speaking(
    audio: UploadFile = File(...),
    session_id: Optional[str] = Form(None),
    topic_id: Optional[str] = Form("intro"),
    difficulty: Optional[str] = Form("intermediate"),
    voice_name: Optional[str] = Form("en-US-JennyNeural"),
    x_user_id: Optional[str] = Header(None)
):
    """
    End-to-end Speaking Assessment:
    Audio -> Whisper ASR -> Speech Metrics (WPM, Fillers, Diversity) ->
    Grammar Review -> AI Teacher Response -> Edge TTS Voice -> Supabase Persistence.
    """
    ext = pathlib.Path(audio.filename or "speech.wav").suffix.lower()
    if ext not in ALLOWED_AUDIO_EXT:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported audio format '{ext}'. Allowed: {', '.join(sorted(ALLOWED_AUDIO_EXT))}"
        )

    content = await audio.read()
    if len(content) == 0:
        raise HTTPException(status_code=400, detail="Empty audio recording received.")
    if len(content) > MAX_AUDIO_BYTES:
        raise HTTPException(status_code=413, detail=f"Recording exceeds {MAX_AUDIO_MB}MB limit.")

    sid = session_id or f"sess_{uuid.uuid4().hex[:12]}"

    with tempfile.NamedTemporaryFile(suffix=ext, delete=False) as tmp:
        tmp.write(content)
        tmp_path = tmp.name

    try:
        # 1. Transcribe with Whisper
        transcript = await run_in_threadpool(transcribe_audio, tmp_path)
        if not transcript:
            raise HTTPException(status_code=422, detail="No speech was detected in the recording. Please speak clearly into your microphone.")

        # 2. Compute speech analytics
        metrics = await run_in_threadpool(measure_speech, tmp_path, transcript)

        # 3. Analyze grammar
        grammar_findings = await run_in_threadpool(analyze_grammar, transcript)

        # 4. Generate feedback report
        feedback = await run_in_threadpool(generate_feedback_report, metrics, grammar_findings)

        # 5. Generate AI teacher response
        ai_response = await run_in_threadpool(
            chat_with_ai,
            transcript,
            sid,
            difficulty or "intermediate",
            topic_id or "intro"
        )

        # 6. Generate spoken response via Edge TTS
        voice_base64 = None
        voice_mime = None
        if ai_response:
            try:
                voice_bytes = await generate_speech(ai_response, voice_name or "en-US-JennyNeural")
                voice_base64 = base64.b64encode(voice_bytes).decode("utf-8")
                voice_mime = "audio/mpeg"
            except Exception as tts_err:
                print("TTS voice synthesis notice:", tts_err)

        report = {
            "session_id": sid,
            "topic_id": topic_id,
            "difficulty": difficulty,
            "transcript": transcript,
            "speech_metrics": metrics,
            "grammar_findings": grammar_findings,
            "strengths": feedback["strengths"],
            "areas_for_improvement": feedback["areas_for_improvement"],
            "recommendations": feedback["recommendations"],
            "ai_response": ai_response,
            "voice_base64": voice_base64,
            "voice_mime_type": voice_mime
        }

        # 7. Persist to Supabase if authenticated
        if x_user_id and not x_user_id.startswith("demo-") and supabase_service.is_configured:
            try:
                topic_title = next((t["title"] for t in CONVERSATION_TOPICS if t["id"] == topic_id), "General Practice")
                db_record = {
                    "user_id": x_user_id,
                    "session_id": sid,
                    "topic": topic_title,
                    "difficulty": difficulty,
                    "transcript": transcript,
                    "duration_seconds": metrics.get("duration_seconds", 0),
                    "word_count": metrics.get("word_count", 0),
                    "wpm": metrics.get("wpm", 0),
                    "vocabulary_diversity": metrics.get("vocabulary_diversity", 0),
                    "filler_words": metrics.get("filler_words", []),
                    "grammar_findings": grammar_findings,
                    "strengths": feedback["strengths"],
                    "areas_for_improvement": feedback["areas_for_improvement"],
                    "ai_response": ai_response,
                }
                supabase_service.client.table("english_speaking_sessions").insert(db_record).execute()
            except Exception as db_err:
                print("Supabase session save notice (skipped gracefully):", db_err)

        return report

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Assessment pipeline error: {str(e)}")
    finally:
        try:
            os.remove(tmp_path)
        except Exception:
            pass


@router.get("/history")
async def get_speaking_history(x_user_id: Optional[str] = Header(None)):
    """Fetch previous speaking sessions for the authenticated user."""
    if not x_user_id or x_user_id.startswith("demo-") or not supabase_service.is_configured:
        return {"sessions": []}

    try:
        resp = supabase_service.client.table("english_speaking_sessions") \
            .select("*") \
            .eq("user_id", x_user_id) \
            .order("created_at", desc=True) \
            .limit(20) \
            .execute()
        return {"sessions": resp.data or []}
    except Exception as e:
        print("Error fetching speaking history:", e)
        return {"sessions": []}


@router.post("/practice/submit")
async def submit_practice_record(req: PracticeSubmitRequest, x_user_id: Optional[str] = Header(None)):
    """Submit a completed daily speaking exercise record."""
    if x_user_id and not x_user_id.startswith("demo-") and supabase_service.is_configured:
        try:
            db_record = {
                "user_id": x_user_id,
                "exercise_id": req.exercise_id,
                "exercise_title": req.exercise_title,
                "category": req.category,
                "transcript": req.transcript,
                "wpm": req.wpm,
                "filler_count": req.filler_count,
                "grammar_score": req.grammar_score
            }
            supabase_service.client.table("english_practice_records").insert(db_record).execute()
        except Exception as e:
            print("Practice record save notice:", e)

    return {"status": "saved", "exercise_id": req.exercise_id}
