import os
import threading
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from app.routers import resumes, analysis, interviews, roadmaps, ai_engine, english_fluency, admin
from app.config import settings

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Pre-warm large local career models only when explicitly enabled and not in render_free profile
    if not settings.is_render_free and os.getenv("PREWARM_CAREER_MODEL", "false").strip().lower() in {"1", "true", "yes"}:
        def _warmup():
            try:
                import careerpilot_engine
                careerpilot_engine.load_recommendation_model()
                print("CareerPilot AI Engine models pre-warmed and ready in memory.")
            except Exception as e:
                print("Pre-warm notice:", e)

        threading.Thread(target=_warmup, daemon=True).start()
    yield

app = FastAPI(
    title="CareerPilot AI - Resume Processing Service",
    description=(
        "Production-ready FastAPI service for secure CV uploads, PyMuPDF & python-docx text extraction, "
        "NLP-based structured entity extraction, Supabase private Storage management, and PostgreSQL persistence."
    ),
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan
)

# Configure Cross-Origin Resource Sharing (CORS)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_origin_regex=settings.CORS_ORIGIN_REGEX or None,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers
app.include_router(resumes.router)
app.include_router(analysis.router)
app.include_router(interviews.router)
app.include_router(roadmaps.router)
app.include_router(ai_engine.router)
app.include_router(english_fluency.router)
app.include_router(admin.router)

# Custom Error Handlers
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": f"Internal server error: {str(exc)}"}
    )

@app.get("/")
def read_root():
    return {
        "service": "CareerPilot AI Resume Processing Service",
        "status": "operational",
        "docs_url": "/docs",
        "endpoints": {
            "upload_resume": "POST /api/resumes/upload",
            "list_resumes": "GET /api/resumes",
            "get_resume": "GET /api/resumes/{resume_id}",
            "update_resume": "PUT /api/resumes/{resume_id}",
            "delete_resume": "DELETE /api/resumes/{resume_id}",
            "signed_url": "GET /api/resumes/{resume_id}/signed-url"
        }
    }

@app.get("/health")
@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "service": "careerpilot-ai-backend",
        "version": "1.0.0"
    }

if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", "8000"))
    reload_enabled = os.getenv("UVICORN_RELOAD", "false").strip().lower() in {"1", "true", "yes"}
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=reload_enabled)
