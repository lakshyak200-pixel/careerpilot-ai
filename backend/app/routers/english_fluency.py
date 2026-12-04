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
    DIFFICULTY_LEVELS,
    analyze_grammar_with_meta,
    assess_audio,
    chat_with_ai_with_meta,
    generate_speech,
    get_audio_duration,
    should_use_gemini,
    transcribe_audio_with_metadata,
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


class TTSRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=2000)
    voice_name: Optional[str] = "en-US-JennyNeural"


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
    return {
        "topics": CONVERSATION_TOPICS,
        "difficulty_levels": list(DIFFICULTY_LEVELS),
        "external_ai_enabled": should_use_gemini(),
    }


@router.post("/transcribe")
async def transcribe_speech(audio: UploadFile = File(...), external_consent: bool = Form(True)):
    """Transcribe an uploaded voice recording to text using Gemini (with Whisper fallback)."""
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
        res = await run_in_threadpool(transcribe_audio_with_metadata, tmp_path, external_consent)
        duration = await run_in_threadpool(get_audio_duration, tmp_path)
        return {
            "transcript": res.get("transcript", ""),
            "language_analysis": res.get("language_analysis"),
            "provider": res.get("provider"),
            "fallback_reason": res.get("fallback_reason"),
            "duration_seconds": duration,
            "filename": audio.filename,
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
    """Chat with the AI English Teacher Emma (Gemini primary with Qwen2.5-1.5B fallback)."""
    sid = req.session_id or f"sess_{uuid.uuid4().hex[:12]}"

    try:
        res = await run_in_threadpool(
            chat_with_ai_with_meta,
            req.text,
            sid,
            req.difficulty or "intermediate",
            req.topic_id or "intro",
        )
        ai_reply = res["reply"]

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
            "provider": res.get("provider"),
            "fallback_reason": res.get("fallback_reason"),
            "voice_base64": voice_base64,
            "voice_mime_type": voice_mime,
            "difficulty": req.difficulty,
            "topic_id": req.topic_id,
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Conversation engine error: {str(e)}")


@router.post("/grammar")
async def check_grammar(req: GrammarCheckRequest):
    """Analyze English grammar, detect errors and suggest natural corrections."""
    try:
        res = await run_in_threadpool(analyze_grammar_with_meta, req.text)
        findings = res["findings"]
        return {
            "original_text": req.text,
            "error_count": len(findings),
            "findings": findings,
            "provider": res.get("provider"),
            "fallback_reason": res.get("fallback_reason"),
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Grammar analysis failed: {str(e)}")


def _extract_bearer_token(authorization: Optional[str]) -> str:
    if not authorization:
        return ""
    if authorization.lower().startswith("bearer "):
        return authorization.split(" ", 1)[1].strip()
    return authorization.strip()


@router.post("/tts")
async def synthesize_tts(req: TTSRequest):
    """Generate Edge TTS audio independently so text/assessment responses are not blocked."""
    try:
        voice_bytes = await generate_speech(req.text, req.voice_name or "en-US-JennyNeural")
        return {
            "voice_base64": base64.b64encode(voice_bytes).decode("utf-8"),
            "voice_mime_type": "audio/mpeg",
        }
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"TTS synthesis failed: {str(exc)[:200]}") from exc


@router.post("/assess")
async def assess_speaking(
    audio: UploadFile = File(...),
    session_id: Optional[str] = Form(None),
    topic_id: Optional[str] = Form("intro"),
    difficulty: Optional[str] = Form("intermediate"),
    voice_name: Optional[str] = Form("en-US-JennyNeural"),
    include_voice: bool = Form(True),
    external_consent: bool = Form(True),
    x_user_id: Optional[str] = Header(None),
    authorization: Optional[str] = Header(None),
):
    """
    End-to-end Speaking Assessment:
    Audio -> Gemini (or Whisper fallback) -> Speech Metrics ->
    0-10 Multimodal Assessment & Grammar Review -> Edge TTS -> Supabase Persistence.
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
        report = await run_in_threadpool(
            assess_audio,
            tmp_path,
            difficulty or "intermediate",
            topic_id or "intro",
            external_consent,
        )
        report["session_id"] = sid

        ai_response = report.get("ai_response") or ""
        voice_base64 = None
        voice_mime = None
        if include_voice and ai_response:
            try:
                voice_bytes = await generate_speech(ai_response, voice_name or "en-US-JennyNeural")
                voice_base64 = base64.b64encode(voice_bytes).decode("utf-8")
                voice_mime = "audio/mpeg"
            except Exception as tts_err:
                print("TTS voice synthesis notice:", tts_err)

        report["voice_base64"] = voice_base64
        report["voice_mime_type"] = voice_mime

        # Persist to Supabase if authenticated
        if x_user_id and not x_user_id.startswith("demo-"):
            try:
                topic_title = next((t["title"] for t in CONVERSATION_TOPICS if t["id"] == topic_id), "General Practice")
                metrics = report.get("speech_metrics", {})
                db_record = {
                    "user_id": x_user_id,
                    "session_id": sid,
                    "topic": topic_title,
                    "difficulty": difficulty,
                    "transcript": report.get("transcript", ""),
                    "duration_seconds": metrics.get("duration_seconds", 0),
                    "word_count": metrics.get("word_count", 0),
                    "wpm": metrics.get("wpm", 0),
                    "vocabulary_diversity": metrics.get("vocabulary_diversity", 0),
                    "filler_words": metrics.get("filler_words", []),
                    "grammar_findings": report.get("grammar_findings", []),
                    "strengths": report.get("strengths", []),
                    "areas_for_improvement": report.get("areas_for_improvement", []),
                    "spoken_language": report.get("spoken_language", "English"),
                    "hindi_detected": report.get("hindi_detected", False),
                    "overall_score_10": report.get("overall_score_10"),
                    "assessment": report.get("assessment") or {},
                    "ai_response": ai_response,
                }
                user_jwt = _extract_bearer_token(authorization)
                save_res = await supabase_service.insert_english_speaking_session(db_record, user_jwt)
                report["storage"] = save_res.get("storage")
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
async def get_speaking_history(
    x_user_id: Optional[str] = Header(None),
    authorization: Optional[str] = Header(None),
):
    """Fetch previous speaking sessions for the authenticated user."""
    if not x_user_id or x_user_id.startswith("demo-"):
        return {"sessions": []}

    try:
        user_jwt = _extract_bearer_token(authorization)
        sessions = await supabase_service.get_english_speaking_sessions(x_user_id, user_jwt, limit=20)
        return {"sessions": sessions}
    except Exception as e:
        print("Error fetching speaking history:", e)
        return {"sessions": []}


@router.post("/practice/submit")
async def submit_practice_record(
    req: PracticeSubmitRequest,
    x_user_id: Optional[str] = Header(None),
    authorization: Optional[str] = Header(None),
):
    """Submit a completed daily speaking exercise record."""
    if x_user_id and not x_user_id.startswith("demo-"):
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
            user_jwt = _extract_bearer_token(authorization)
            await supabase_service.insert_english_practice_record(db_record, user_jwt)
        except Exception as e:
            print("Practice record save notice:", e)

    return {"status": "saved", "exercise_id": req.exercise_id}
