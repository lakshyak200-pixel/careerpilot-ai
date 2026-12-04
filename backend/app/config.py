import json
import os
from pathlib import Path
from pydantic_settings import BaseSettings
from dotenv import load_dotenv

# Load .env file from backend directory, current directory, or parent
_BACKEND_ENV = Path(__file__).resolve().parent.parent / ".env"
if _BACKEND_ENV.exists():
    load_dotenv(_BACKEND_ENV)
load_dotenv()
load_dotenv("../.env")

_env_origins = (os.getenv("CORS_ORIGINS") or os.getenv("FRONTEND_ORIGINS") or "").strip()
_parsed_origins: list[str] = []
if _env_origins:
    if _env_origins.startswith("["):
        try:
            loaded = json.loads(_env_origins)
            if isinstance(loaded, list):
                _parsed_origins = [str(x).strip() for x in loaded if str(x).strip()]
        except Exception:
            _parsed_origins = []
    if not _parsed_origins:
        _parsed_origins = [x.strip().strip('"').strip("'") for x in _env_origins.strip("[]").split(",") if x.strip()]


class Settings(BaseSettings):
    PROJECT_NAME: str = "CareerPilot AI Resume Engine"
    API_V1_STR: str = "/api"
    SUPABASE_URL: str = os.getenv("VITE_SUPABASE_URL", os.getenv("SUPABASE_URL", "https://jqanihczhljhdkdenxoi.supabase.co"))
    SUPABASE_ANON_KEY: str = os.getenv("VITE_SUPABASE_ANON_KEY", os.getenv("SUPABASE_ANON_KEY", "sb_publishable_OB6wNXixfdzOHpKjmpB7GA_rHCXcr1l"))
    SUPABASE_SERVICE_ROLE_KEY: str = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")
    SUPABASE_JWT_SECRET: str = os.getenv("SUPABASE_JWT_SECRET", "")
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "")
    LLM_MODEL: str = os.getenv("LLM_MODEL", "gemini-1.5-flash")
    ENGLISH_AI_PROVIDER: str = os.getenv("ENGLISH_AI_PROVIDER", "gemini").strip().lower()
    GEMINI_TRANSCRIPTION_MODEL: str = os.getenv("GEMINI_TRANSCRIPTION_MODEL", "gemini-3.5-transcribe")
    GEMINI_ASSESSMENT_MODEL: str = os.getenv("GEMINI_ASSESSMENT_MODEL", "gemini-3.5-flash-lite")
    GEMINI_REQUEST_TIMEOUT_SECONDS: int = int(os.getenv("GEMINI_REQUEST_TIMEOUT_SECONDS", "60"))
    DEPLOYMENT_PROFILE: str = os.getenv("DEPLOYMENT_PROFILE", "local").strip().lower()
    EXTERNAL_INFERENCE_URL: str = os.getenv("EXTERNAL_INFERENCE_URL", "").strip()
    MAX_FILE_SIZE: int = 5 * 1024 * 1024  # 5 MB
    MAX_FILE_SIZE_BYTES: int = 5 * 1024 * 1024  # 5 MB
    ALLOWED_MIME_TYPES: list[str] = [
        "application/pdf",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/msword",
        "text/plain"
    ]
    CORS_ORIGINS: list[str] = _parsed_origins or [
        "http://localhost:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5174",
        "http://localhost:3000",
    ]
    CORS_ORIGIN_REGEX: str = os.getenv("CORS_ORIGIN_REGEX", r"https://.*\.vercel\.app")

    @property
    def is_render_free(self) -> bool:
        return self.DEPLOYMENT_PROFILE == "render_free"

settings = Settings()
