"""
CareerPilot AI - Trained Model V2 & V4.1 Integration Router
Exposes:
- GET /api/roles: List supported career roles
- POST /api/analyze-resume: End-to-end analysis using trained Model V2 and Model V4.1
"""

import copy
from datetime import datetime, timezone
import hashlib
import importlib
import os
import sys
import threading
import uuid
import tempfile
import pathlib
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, UploadFile, File, Form, HTTPException, status, Header
from starlette.concurrency import run_in_threadpool

# Ensure CareerPilot_AI_Final is importable
AI_FINAL_DIR = pathlib.Path(__file__).resolve().parent.parent.parent / "CareerPilot_AI_Final"
if str(AI_FINAL_DIR) not in sys.path:
    sys.path.insert(0, str(AI_FINAL_DIR))

# Ensure V2 engine directory is importable
V2_DIR = AI_FINAL_DIR / "models" / "resume_v2"
if str(V2_DIR) not in sys.path:
    sys.path.insert(0, str(V2_DIR))

# Remove invalid CURL_CA_BUNDLE if present
if "CURL_CA_BUNDLE" in os.environ and not os.path.exists(os.environ["CURL_CA_BUNDLE"]):
    del os.environ["CURL_CA_BUNDLE"]

from app.schemas.resume import ExtractedResumeData, EducationEntry, ExperienceEntry, ProjectEntry
from app.services.supabase_service import supabase_service

router = APIRouter(prefix="/api", tags=["Trained AI Models"])

_inference_semaphore = threading.Semaphore(1)
_analysis_cache: Dict[str, Dict[str, Any]] = {}
_cache_lock = threading.Lock()
_MAX_CACHE_ENTRIES = 32
_CACHE_MODEL_VERSION = "v4.1-merged-720"


def _resolve_cache_user_id(authorization: Optional[str], x_user_id: Optional[str]) -> Optional[str]:
    """Derive authoritative user ID from JWT `sub` when present; return None if unauthenticated."""
    if authorization and authorization.startswith("Bearer "):
        token = authorization.split("Bearer ", 1)[1].strip()
        if token and not token.startswith("demo-"):
            try:
                from jose import jwt as jose_jwt

                claims = jose_jwt.get_unverified_claims(token)
                if claims.get("sub"):
                    return str(claims["sub"])
            except Exception:
                pass
    if x_user_id and not x_user_id.startswith("demo-"):
        return x_user_id.strip()
    return None


def _get_careerpilot_engine():
    """Lazy-load careerpilot_engine so FastAPI startup does not block on torch/transformers/spacy."""
    return importlib.import_module("careerpilot_engine")

SUPPORTED_ROLES = [
    "Software Engineer",
    "Data Scientist",
    "Data Analyst",
    "ML Engineer",
    "Frontend Developer",
    "Backend Developer",
    "Java Developer",
    "Full Stack Developer"
]

@router.get("/roles", response_model=List[str])
async def get_supported_roles():
    """
    Returns the 8 supported career roles for the trained AI models.
    """
    return SUPPORTED_ROLES

def _map_student_info_to_schema(student_info: Dict[str, Any]) -> ExtractedResumeData:
    """Helper to convert Model V2 student_information into standard ExtractedResumeData."""
    # Education
    education_entries = []
    edu_raw = student_info.get("education", [])
    college_candidates = student_info.get("college_candidates", [])
    
    inst = college_candidates[0] if college_candidates else "University / College"
    if isinstance(edu_raw, list):
        for line in edu_raw:
            education_entries.append(
                EducationEntry(
                    institution=inst,
                    degree=line[:80],
                    field_of_study="Computer Science / Engineering",
                    year="",
                    gpa=student_info.get("cgpa")
                )
            )
    if not education_entries:
        education_entries.append(
            EducationEntry(
                institution=inst,
                degree="Bachelor's Degree",
                field_of_study="Computer Science / Engineering",
                year="",
                gpa=student_info.get("cgpa")
            )
        )

    # Projects
    projects_entries = []
    proj_raw = student_info.get("projects", [])
    proj_names = student_info.get("project_name_candidates", [])
    if isinstance(proj_raw, list):
        for p in proj_raw:
            clean_p = p.lstrip("-•* \t")
            title = proj_names[0] if proj_names else clean_p[:40]
            projects_entries.append(
                ProjectEntry(
                    title=title,
                    technologies=[],
                    description=clean_p
                )
            )

    # Experience
    internships = []
    work_exp = []
    exp_raw = student_info.get("experience", [])
    if isinstance(exp_raw, list):
        for e in exp_raw:
            clean_e = e.lstrip("-•* \t")
            is_intern = any(k in clean_e.lower() for k in ["intern", "trainee", "academic project"])
            entry = ExperienceEntry(
                role=clean_e[:60],
                organization="Technology Organization",
                duration="",
                description=clean_e,
                is_internship=is_intern
            )
            if is_intern:
                internships.append(entry)
            else:
                work_exp.append(entry)

    # Summary
    summary_raw = student_info.get("summary", [])
    summary_str = " ".join(summary_raw) if isinstance(summary_raw, list) else str(summary_raw or "")

    return ExtractedResumeData(
        full_name=student_info.get("name"),
        email=student_info.get("email"),
        phone=student_info.get("phone"),
        education=education_entries,
        technical_skills=student_info.get("skills", []),
        soft_skills=[],
        certifications=student_info.get("certifications", []),
        projects=projects_entries,
        internship_experience=internships,
        work_experience=work_exp,
        summary=summary_str or None,
        is_scanned_pdf=False,
        warning=None
    )

@router.post("/analyze-resume")
async def analyze_resume_endpoint(
    file: UploadFile = File(...),
    target_role: str = Form("Full Stack Developer"),
    learning_time: str = Form("2 hours per day"),
    career_goal: str = Form("Get an entry-level job"),
    resume_id: Optional[str] = Form(None),
    force_reanalyze: bool = Form(False),
    authorization: Optional[str] = Header(None),
    x_user_id: Optional[str] = Header(None),
    x_user_email: Optional[str] = Header(None),
    x_user_name: Optional[str] = Header(None)
):
    """
    Accepts multipart/form-data:
    - file: PDF resume
    - target_role: selected career role
    - learning_time: student's available daily learning time
    - career_goal: student's career objective

    Executes:
    1. Validates PDF format and size.
    2. Runs trained Model V2 (spaCy NER) & Model V4.1 (Qwen fine-tuned LoRA).
    3. Saves generated career report to Supabase if credentials available.
    4. Returns structured career report with AI recommendations.
    """
    # 1. Validation
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Only PDF documents are supported for AI resume analysis. Please upload a .pdf file."
        )

    file_bytes = await file.read()
    if len(file_bytes) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty. Please select a valid resume PDF."
        )

    if len(file_bytes) > 10 * 1024 * 1024:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="File size exceeds the 10 MB limit."
        )

    # Match target role to supported catalog (fuzzy match case-insensitively)
    matched_role = None
    for r in SUPPORTED_ROLES:
        if r.lower() == target_role.strip().lower():
            matched_role = r
            break
        elif r.lower().replace(" ", "-") == target_role.strip().lower().replace(" ", "-"):
            matched_role = r
            break
        elif r.lower().replace(" ", "") == target_role.strip().lower().replace(" ", ""):
            matched_role = r
            break
    
    if not matched_role:
        matched_role = target_role.strip() or "Software Engineer"

    jwt_token = None
    if authorization and authorization.startswith("Bearer "):
        jwt_token = authorization.split("Bearer ")[1].strip()
    user_id = _resolve_cache_user_id(authorization, x_user_id)

    # Verify resume_id ownership if provided
    verified_resume_id: Optional[str] = None
    if resume_id and user_id and jwt_token:
        owned_resume = await supabase_service.get_resume_by_id(
            resume_id=resume_id,
            user_id=user_id,
            user_jwt=jwt_token
        )
        if owned_resume:
            verified_resume_id = str(owned_resume.get("id") or resume_id)

    # Return persisted Supabase analysis for (user_id, resume_id, target_role, analysis_version)
    # without re-running Qwen unless force_reanalyze is requested
    if not force_reanalyze and verified_resume_id and user_id and jwt_token:
        saved_row = await supabase_service.get_latest_analysis_for_resume(
            user_id=user_id,
            resume_id=verified_resume_id,
            target_role=matched_role,
            analysis_version=_CACHE_MODEL_VERSION,
            user_jwt=jwt_token,
        )
        if saved_row and isinstance(saved_row.get("raw_ai_response"), dict):
            resp = copy.deepcopy(saved_row["raw_ai_response"])
            resp["id"] = str(saved_row.get("id") or resp.get("id") or uuid.uuid4())
            resp["resume_id"] = verified_resume_id
            resp["file_name"] = resp.get("file_name") or file.filename
            resp["cached"] = True
            resp["persisted"] = True
            if saved_row.get("created_at"):
                resp["created_at"] = saved_row["created_at"]
            return resp

    # Per-user + content-hash + model-version cache (only for authenticated users; never shared)
    content_hash = hashlib.sha256(file_bytes).hexdigest()
    cache_key = (
        f"{user_id}:{_CACHE_MODEL_VERSION}:{content_hash}:{matched_role}:"
        f"{learning_time or '2 hours per day'}:{career_goal or 'Get an entry-level job'}"
    ) if user_id else None
    if not force_reanalyze and cache_key:
        with _cache_lock:
            cached = _analysis_cache.get(cache_key)
        if cached is not None:
            resp = copy.deepcopy(cached)
            resp["id"] = str(uuid.uuid4())
            resp["file_name"] = file.filename
            resp["cached"] = True
            if verified_resume_id:
                resp["resume_id"] = verified_resume_id
            return resp

    # 2. Render Free guard (after cache/Supabase persistence checks)
    from app.config import settings
    if settings.is_render_free:
        if settings.EXTERNAL_INFERENCE_URL:
            import httpx
            forward_url = settings.EXTERNAL_INFERENCE_URL.rstrip("/")
            if not forward_url.endswith("/analyze-resume"):
                forward_url = f"{forward_url}/api/analyze-resume"
            forward_headers = {}
            if authorization:
                forward_headers["Authorization"] = authorization
            if x_user_id:
                forward_headers["x-user-id"] = x_user_id
            async with httpx.AsyncClient(timeout=180.0) as client:
                ext_res = await client.post(
                    forward_url,
                    headers=forward_headers,
                    files={"file": (file.filename or "resume.pdf", file_bytes, file.content_type or "application/pdf")},
                    data={
                        "target_role": matched_role,
                        "learning_time": learning_time or "2 hours per day",
                        "career_goal": career_goal or "Get an entry-level job",
                        "resume_id": verified_resume_id or "",
                        "force_reanalyze": "true" if force_reanalyze else "false",
                    },
                )
            if ext_res.status_code != 200:
                raise HTTPException(status_code=ext_res.status_code, detail=ext_res.text)
            return ext_res.json()

        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Live Qwen2.5-1.5B + LoRA V4.1 inference requires dedicated GPU/high-RAM compute and is "
                "disabled on Render Free (512 MB RAM). Previously saved analyses remain available, or "
                "configure EXTERNAL_INFERENCE_URL / use Weighted Role Analysis."
            ),
        )

    # 3. Load AI engine only after cache/Supabase persistence checks miss
    careerpilot_engine = _get_careerpilot_engine()
    if matched_role not in SUPPORTED_ROLES and matched_role not in careerpilot_engine.resume_engine.job_roles:
        matched_role = "Software Engineer"

    # 3. Save temporary PDF
    temp_pdf_path = None
    try:
        with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as tmp:
            tmp.write(file_bytes)
            temp_pdf_path = tmp.name

        def _run_bounded():
            with _inference_semaphore:
                return careerpilot_engine.analyze_resume(
                    pdf_path=temp_pdf_path,
                    target_role=matched_role,
                    learning_time=learning_time or "2 hours per day",
                    career_goal=career_goal or "Get an entry-level job"
                )

        # 3. Run complete AI analysis using bounded inference concurrency
        result = await run_in_threadpool(_run_bounded)

        if "error" in result:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=result.get("error", "Failed to analyze resume.")
            )

        # 4. Map student info to ExtractedResumeData schema
        extracted_schema = _map_student_info_to_schema(result.get("student_information", {}))
        extracted_dict = extracted_schema.model_dump()
        result["extracted_resume_data"] = extracted_dict
        result["id"] = str(uuid.uuid4())
        result["file_name"] = file.filename
        result["target_role"] = matched_role
        result["analysis_version"] = _CACHE_MODEL_VERSION
        result["created_at"] = datetime.now(timezone.utc).isoformat()
        result["cached"] = False

        # 5. Ensure a real public.resumes row exists & persist analysis to Supabase
        if user_id and jwt_token:
            try:
                if not verified_resume_id:
                    storage_path = await supabase_service.upload_file_to_storage(
                        user_id=user_id,
                        file_name=file.filename or "resume.pdf",
                        file_bytes=file_bytes,
                        mime_type=file.content_type or "application/pdf",
                        user_jwt=jwt_token,
                    )
                    resume_record = await supabase_service.insert_resume_record(
                        user_id=user_id,
                        file_name=file.filename or "resume.pdf",
                        file_path=storage_path,
                        file_size_bytes=len(file_bytes),
                        mime_type=file.content_type or "application/pdf",
                        extracted_text="",
                        parsed_data=extracted_dict,
                        user_jwt=jwt_token,
                    )
                    verified_resume_id = str(resume_record.get("id")) if resume_record.get("id") else None

                result["resume_id"] = verified_resume_id
                saved_row = await supabase_service.insert_resume_analysis(
                    user_id=user_id,
                    resume_id=verified_resume_id,
                    analysis_data=result,
                    user_jwt=jwt_token
                )
                result["persisted"] = bool(saved_row and verified_resume_id)
            except Exception as persist_err:
                print(f"[AI Engine] Supabase persistence notice: {persist_err}")
                result["persisted"] = False

        if cache_key:
            with _cache_lock:
                if len(_analysis_cache) >= _MAX_CACHE_ENTRIES:
                    _analysis_cache.pop(next(iter(_analysis_cache)))
                _analysis_cache[cache_key] = copy.deepcopy(result)

        return result

    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"AI model inference error: {str(exc)}"
        )
    finally:
        # 6. Delete temporary PDF
        if temp_pdf_path and os.path.exists(temp_pdf_path):
            try:
                os.remove(temp_pdf_path)
            except Exception:
                pass
