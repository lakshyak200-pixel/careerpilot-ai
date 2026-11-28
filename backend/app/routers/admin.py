"""CareerPilot AI - Secure Administrator API Router."""

from __future__ import annotations

import asyncio
import logging
import uuid
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.auth import AdminUser, require_admin
from app.config import settings

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/admin", tags=["Admin Portal"])
ADMIN_HTTP_TIMEOUT = httpx.Timeout(8.0, connect=3.0)


def _is_valid_service_key(sr_key: str) -> bool:
    if not sr_key:
        return False
    lower = sr_key.lower()
    if lower.startswith("your_") or lower.startswith("your-") or "placeholder" in lower:
        return False
    return True


def _service_headers(sr_key: str) -> Dict[str, str]:
    headers = {
        "apikey": sr_key,
        "Content-Type": "application/json",
    }
    # Legacy service_role keys are JWTs (eyJ...); new sb_secret_ keys use apikey only.
    if sr_key.startswith("eyJ"):
        headers["Authorization"] = f"Bearer {sr_key}"
    return headers


def _require_service_role() -> tuple[str, Dict[str, str]]:
    base_url = settings.SUPABASE_URL.rstrip("/")
    sr_key = (settings.SUPABASE_SERVICE_ROLE_KEY or "").strip()
    if not base_url.startswith("http") or not _is_valid_service_key(sr_key):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Admin reporting requires a valid SUPABASE_SERVICE_ROLE_KEY (service_role or sb_secret_) in backend/.env.",
        )
    return base_url, _service_headers(sr_key)


async def _fetch_table(
    client: httpx.AsyncClient,
    base_url: str,
    headers: Dict[str, str],
    table: str,
    params: Optional[Dict[str, str]] = None,
) -> List[Dict[str, Any]]:
    try:
        resp = await client.get(f"{base_url}/rest/v1/{table}", params=params or {}, headers=headers)
        if resp.status_code == 200:
            data = resp.json()
            return data if isinstance(data, list) else []
    except Exception as exc:
        logger.warning("Admin table fetch notice (%s): %s", table, type(exc).__name__)
    return []


async def _fetch_auth_users(client: httpx.AsyncClient, base_url: str, headers: Dict[str, str]) -> List[Dict[str, Any]]:
    users: List[Dict[str, Any]] = []
    page = 1
    while page <= 10:
        try:
            resp = await client.get(
                f"{base_url}/auth/v1/admin/users",
                params={"page": str(page), "per_page": "200"},
                headers=headers,
            )
            if resp.status_code != 200:
                break
            payload = resp.json()
            batch = payload.get("users", []) if isinstance(payload, dict) else []
            if not batch:
                break
            users.extend(batch)
            if len(batch) < 200:
                break
            page += 1
        except Exception as exc:
            logger.warning("Admin auth users fetch notice: %s", type(exc).__name__)
            break
    return users


async def _log_admin_action(
    admin_id: str,
    action: str,
    target_student_id: Optional[str] = None,
    metadata: Optional[Dict[str, Any]] = None,
) -> None:
    sr_key = (settings.SUPABASE_SERVICE_ROLE_KEY or "").strip()
    base_url = settings.SUPABASE_URL.rstrip("/")
    if not _is_valid_service_key(sr_key) or not base_url.startswith("http"):
        return
    try:
        async with httpx.AsyncClient(timeout=ADMIN_HTTP_TIMEOUT) as client:
            await client.post(
                f"{base_url}/rest/v1/admin_audit_logs",
                headers=_service_headers(sr_key),
                json={
                    "admin_user_id": admin_id,
                    "action": action,
                    "target_student_id": target_student_id,
                    "metadata": metadata or {},
                },
            )
    except Exception:
        pass


def _parse_iso(ts: Optional[str]) -> Optional[datetime]:
    if not ts:
        return None
    try:
        return datetime.fromisoformat(ts.replace("Z", "+00:00"))
    except Exception:
        return None


def _avg(values: List[float]) -> Optional[float]:
    return round(sum(values) / len(values), 2) if values else None


def _validate_uuid(value: str) -> str:
    try:
        return str(uuid.UUID(value))
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Invalid student_id format.") from exc


@router.get("/me")
async def get_admin_me(admin: AdminUser = Depends(require_admin)):
    """Confirm server-verified administrator status for the signed-in user."""
    sr_key = (settings.SUPABASE_SERVICE_ROLE_KEY or "").strip()
    return {
        "is_admin": True,
        "user_id": admin.id,
        "email": admin.email,
        "role": admin.admin_role,
        "service_role_configured": _is_valid_service_key(sr_key),
    }


@router.get("/overview")
async def get_admin_overview(admin: AdminUser = Depends(require_admin)):
    """Real-time platform summary statistics from Supabase."""
    base_url, headers = _require_service_role()
    asyncio.create_task(_log_admin_action(admin.id, "VIEW_OVERVIEW"))

    async with httpx.AsyncClient(timeout=ADMIN_HTTP_TIMEOUT) as client:
        auth_users, admin_rows, analyses, interviews, mcqs, english, activity = await asyncio.gather(
            _fetch_auth_users(client, base_url, headers),
            _fetch_table(client, base_url, headers, "admin_users", {"select": "user_id,is_active"}),
            _fetch_table(client, base_url, headers, "resume_analyses", {"select": "id,user_id,match_score,created_at"}),
            _fetch_table(client, base_url, headers, "interview_sessions", {"select": "id,user_id,overall_score,status,created_at"}),
            _fetch_table(client, base_url, headers, "mcq_attempts", {"select": "id,user_id,score_percentage,created_at"}),
            _fetch_table(client, base_url, headers, "english_speaking_sessions", {"select": "id,user_id,overall_score_10,created_at"}),
            _fetch_table(
                client,
                base_url,
                headers,
                "user_activity",
                {"select": "id,user_id,activity_type,metadata,created_at", "order": "created_at.desc", "limit": "15"},
            ),
        )

    admin_ids = {r["user_id"] for r in admin_rows if r.get("is_active")}
    students = [u for u in auth_users if u.get("id") not in admin_ids]

    cutoff_7d = datetime.now(timezone.utc) - timedelta(days=7)
    active_7d_ids = set()
    for u in students:
        last_sign_in = _parse_iso(u.get("last_sign_in_at"))
        if last_sign_in and last_sign_in >= cutoff_7d:
            active_7d_ids.add(u["id"])
    for rows in (analyses, interviews, mcqs, english, activity):
        for r in rows:
            dt = _parse_iso(r.get("created_at"))
            if dt and dt >= cutoff_7d and r.get("user_id") in {s["id"] for s in students}:
                active_7d_ids.add(r["user_id"])

    email_map = {u["id"]: u.get("email", "") for u in auth_users}
    recent_activity = [
        {
            "id": a.get("id"),
            "user_id": a.get("user_id"),
            "user_email": email_map.get(a.get("user_id"), ""),
            "activity_type": a.get("activity_type"),
            "created_at": a.get("created_at"),
        }
        for a in activity
    ]

    return {
        "activity_window_days": 7,
        "total_students": len(students),
        "active_students_7d": len(active_7d_ids),
        "total_resume_analyses": len(analyses),
        "total_mock_interviews": len(interviews),
        "total_mcq_attempts": len(mcqs),
        "total_english_sessions": len(english),
        "comparable_averages": {
            "resume_match_pct": _avg([float(a["match_score"]) for a in analyses if a.get("match_score") is not None]),
            "mcq_score_pct": _avg([float(m["score_percentage"]) for m in mcqs if m.get("score_percentage") is not None]),
            "mock_interview_score_pct": _avg([float(i["overall_score"]) for i in interviews if i.get("overall_score") is not None]),
            "english_fluency_score_10": _avg([float(e["overall_score_10"]) for e in english if e.get("overall_score_10") is not None]),
        },
        "recent_activity": recent_activity,
    }


@router.get("/students")
async def list_students(
    search: str = Query(default="", max_length=120),
    target_role: str = Query(default="", max_length=80),
    sort_by: str = Query(default="created_at"),
    sort_dir: str = Query(default="desc"),
    page: int = Query(default=1, ge=1, le=500),
    page_size: int = Query(default=20, ge=1, le=100),
    admin: AdminUser = Depends(require_admin),
):
    """Searchable, filterable, sortable, paginated student directory."""
    base_url, headers = _require_service_role()
    asyncio.create_task(_log_admin_action(admin.id, "LIST_STUDENTS", metadata={"page": page, "search": bool(search)}))

    async with httpx.AsyncClient(timeout=ADMIN_HTTP_TIMEOUT) as client:
        auth_users, admin_rows, profiles, analyses, interviews, mcqs, english = await asyncio.gather(
            _fetch_auth_users(client, base_url, headers),
            _fetch_table(client, base_url, headers, "admin_users", {"select": "user_id,is_active"}),
            _fetch_table(client, base_url, headers, "profiles", {"select": "id,full_name,college,degree,branch,graduation_year,target_job_role,created_at,updated_at"}),
            _fetch_table(client, base_url, headers, "resume_analyses", {"select": "user_id,created_at"}),
            _fetch_table(client, base_url, headers, "interview_sessions", {"select": "user_id,created_at"}),
            _fetch_table(client, base_url, headers, "mcq_attempts", {"select": "user_id,created_at"}),
            _fetch_table(client, base_url, headers, "english_speaking_sessions", {"select": "user_id,created_at"}),
        )

    admin_ids = {r["user_id"] for r in admin_rows if r.get("is_active")}
    profile_map = {p["id"]: p for p in profiles}

    def _count_and_latest(rows: List[Dict[str, Any]]):
        counts: Counter = Counter()
        latest: Dict[str, str] = {}
        for r in rows:
            uid = r.get("user_id")
            if not uid:
                continue
            counts[uid] += 1
            ts = r.get("created_at") or ""
            if ts > latest.get(uid, ""):
                latest[uid] = ts
        return counts, latest

    c_res, l_res = _count_and_latest(analyses)
    c_int, l_int = _count_and_latest(interviews)
    c_mcq, l_mcq = _count_and_latest(mcqs)
    c_eng, l_eng = _count_and_latest(english)

    directory = []
    for u in auth_users:
        uid = u.get("id")
        if not uid or uid in admin_ids:
            continue
        prof = profile_map.get(uid, {})
        meta = u.get("user_metadata") or {}
        name = prof.get("full_name") or meta.get("full_name") or (u.get("email", "").split("@")[0])
        role = prof.get("target_job_role") or meta.get("target_job_role") or ""
        completed = bool(prof.get("full_name") and role and prof.get("college"))
        last_dates = [d for d in [u.get("last_sign_in_at"), l_res.get(uid), l_int.get(uid), l_mcq.get(uid), l_eng.get(uid)] if d]
        last_activity = max(last_dates) if last_dates else None

        directory.append({
            "id": uid,
            "full_name": name,
            "email": u.get("email", ""),
            "college": prof.get("college") or "",
            "target_job_role": role,
            "profile_completed": completed,
            "created_at": u.get("created_at"),
            "last_activity_at": last_activity,
            "resume_analysis_count": c_res[uid],
            "mock_interview_count": c_int[uid],
            "mcq_count": c_mcq[uid],
            "english_session_count": c_eng[uid],
        })

    if search.strip():
        q = search.strip().lower()
        directory = [s for s in directory if q in s["full_name"].lower() or q in s["email"].lower() or q in s["target_job_role"].lower()]
    if target_role.strip():
        tr = target_role.strip().lower()
        directory = [s for s in directory if s["target_job_role"].lower() == tr]

    allowed_sorts = {"created_at", "full_name", "last_activity_at", "resume_analysis_count", "mock_interview_count", "mcq_count", "english_session_count"}
    sort_key = sort_by if sort_by in allowed_sorts else "created_at"
    reverse = sort_dir.lower() != "asc"
    directory.sort(key=lambda item: (item.get(sort_key) is not None, item.get(sort_key) or ""), reverse=reverse)

    total = len(directory)
    start = (page - 1) * page_size
    items = directory[start:start + page_size]

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "students": items,
    }


async def _load_student_detail(student_id: str) -> Dict[str, Any]:
    base_url, headers = _require_service_role()
    async with httpx.AsyncClient(timeout=ADMIN_HTTP_TIMEOUT) as client:
        auth_resp = await client.get(f"{base_url}/auth/v1/admin/users/{student_id}", headers=headers)
        if auth_resp.status_code == 404:
            raise HTTPException(status_code=404, detail="Student not found.")
        if auth_resp.status_code != 200:
            raise HTTPException(status_code=502, detail="Unable to load student account.")
        auth_user = auth_resp.json()

        admin_check, profiles, target_profiles, analyses, interviews, mcqs, english, roadmaps, activity = await asyncio.gather(
            _fetch_table(client, base_url, headers, "admin_users", {"user_id": f"eq.{student_id}", "is_active": "eq.true", "select": "user_id"}),
            _fetch_table(client, base_url, headers, "profiles", {"id": f"eq.{student_id}", "select": "*"}),
            _fetch_table(client, base_url, headers, "user_target_profiles", {"user_id": f"eq.{student_id}", "select": "id,profile_name,target_job_role,is_active,created_at"}),
            _fetch_table(
                client, base_url, headers, "resume_analyses",
                {"user_id": f"eq.{student_id}", "select": "id,match_score,matched_skills,missing_skills,strengths,improvement_suggestions,raw_ai_response,created_at", "order": "created_at.desc", "limit": "20"},
            ),
            _fetch_table(
                client, base_url, headers, "interview_sessions",
                {"user_id": f"eq.{student_id}", "select": "id,interview_type,difficulty,status,overall_score,summary_feedback,duration_seconds,created_at,completed_at", "order": "created_at.desc", "limit": "20"},
            ),
            _fetch_table(
                client, base_url, headers, "mcq_attempts",
                {"user_id": f"eq.{student_id}", "select": "id,job_role,topic,difficulty,mode,total_questions,correct_answers,score_percentage,time_spent_seconds,created_at,completed_at", "order": "created_at.desc", "limit": "30"},
            ),
            _fetch_table(
                client, base_url, headers, "english_speaking_sessions",
                {"user_id": f"eq.{student_id}", "select": "id,topic,difficulty,duration_seconds,word_count,wpm,vocabulary_diversity,spoken_language,hindi_detected,overall_score_10,assessment,strengths,areas_for_improvement,created_at", "order": "created_at.desc", "limit": "30"},
            ),
            _fetch_table(
                client, base_url, headers, "learning_roadmaps",
                {"user_id": f"eq.{student_id}", "select": "id,skill_name,phase_number,priority,estimated_hours,completion_status,completed_at,created_at", "order": "phase_number.asc"},
            ),
            _fetch_table(
                client, base_url, headers, "user_activity",
                {"user_id": f"eq.{student_id}", "select": "id,activity_type,created_at", "order": "created_at.desc", "limit": "20"},
            ),
        )
        if admin_check:
            raise HTTPException(status_code=403, detail="Cannot inspect administrator accounts via student progress endpoint.")

    prof = profiles[0] if profiles else {}
    meta = auth_user.get("user_metadata") or {}
    latest_skills = analyses[0].get("matched_skills", []) if analyses else []

    resume_history = [
        {
            "id": a.get("id"),
            "target_role": (a.get("raw_ai_response") or {}).get("target_role") or prof.get("target_job_role"),
            "match_score": a.get("match_score"),
            "matched_skills": a.get("matched_skills") or [],
            "missing_skills": a.get("missing_skills") or [],
            "improvement_suggestions": a.get("improvement_suggestions") or [],
            "created_at": a.get("created_at"),
        }
        for a in analyses
    ]

    mcq_subject_map: Dict[str, List[float]] = defaultdict(list)
    for m in mcqs:
        subj = m.get("topic") or m.get("job_role") or "General"
        if m.get("score_percentage") is not None:
            mcq_subject_map[subj].append(float(m["score_percentage"]))

    english_scores = [float(e["overall_score_10"]) for e in english if e.get("overall_score_10") is not None]
    english_wpms = [float(e["wpm"]) for e in english if e.get("wpm")]

    completed_milestones = sum(1 for r in roadmaps if r.get("completion_status") == "completed")

    return {
        "student": {
            "id": student_id,
            "full_name": prof.get("full_name") or meta.get("full_name") or auth_user.get("email", "").split("@")[0],
            "email": auth_user.get("email", ""),
            "college": prof.get("college") or "",
            "degree": prof.get("degree") or "",
            "branch": prof.get("branch") or "",
            "graduation_year": prof.get("graduation_year") or "",
            "target_job_role": prof.get("target_job_role") or meta.get("target_job_role") or "",
            "skills": latest_skills,
            "target_profiles": target_profiles,
            "created_at": auth_user.get("created_at"),
            "last_sign_in_at": auth_user.get("last_sign_in_at"),
        },
        "resume_analysis": {
            "total": len(resume_history),
            "average_match_pct": _avg([float(a["match_score"]) for a in analyses if a.get("match_score") is not None]),
            "items": resume_history,
        },
        "mock_interviews": {
            "total": len(interviews),
            "average_score_pct": _avg([float(i["overall_score"]) for i in interviews if i.get("overall_score") is not None]),
            "items": interviews,
        },
        "mcq_performance": {
            "total_attempts": len(mcqs),
            "average_score_pct": _avg([float(m["score_percentage"]) for m in mcqs if m.get("score_percentage") is not None]),
            "total_correct": sum(int(m.get("correct_answers") or 0) for m in mcqs),
            "total_questions": sum(int(m.get("total_questions") or 0) for m in mcqs),
            "subject_breakdown": [
                {"subject": k, "average_pct": _avg(v), "attempts": len(v)}
                for k, v in mcq_subject_map.items()
            ],
            "items": mcqs,
        },
        "spoken_english": {
            "total_sessions": len(english),
            "average_overall_10": _avg(english_scores),
            "average_wpm": _avg(english_wpms),
            "sessions": [
                {
                    "id": e.get("id"),
                    "topic": e.get("topic"),
                    "difficulty": e.get("difficulty"),
                    "duration_seconds": e.get("duration_seconds"),
                    "wpm": e.get("wpm"),
                    "vocabulary_diversity": e.get("vocabulary_diversity"),
                    "spoken_language": e.get("spoken_language"),
                    "overall_score_10": e.get("overall_score_10"),
                    "assessment": e.get("assessment") or {},
                    "strengths": e.get("strengths") or [],
                    "areas_for_improvement": e.get("areas_for_improvement") or [],
                    "created_at": e.get("created_at"),
                }
                for e in english
            ],
        },
        "roadmap": {
            "total_milestones": len(roadmaps),
            "completed_milestones": completed_milestones,
            "pending_milestones": max(0, len(roadmaps) - completed_milestones),
            "items": roadmaps,
        },
        "recent_activity": activity,
    }


@router.get("/students/{student_id}")
async def get_student_summary(student_id: str, admin: AdminUser = Depends(require_admin)):
    sid = _validate_uuid(student_id)
    await _log_admin_action(admin.id, "VIEW_STUDENT_SUMMARY", target_student_id=sid)
    return await _load_student_detail(sid)


@router.get("/students/{student_id}/progress")
async def get_student_progress(student_id: str, admin: AdminUser = Depends(require_admin)):
    sid = _validate_uuid(student_id)
    await _log_admin_action(admin.id, "VIEW_STUDENT_PROGRESS", target_student_id=sid)
    return await _load_student_detail(sid)


@router.get("/analytics")
async def get_admin_analytics(
    days: int = Query(default=14, ge=7, le=90),
    admin: AdminUser = Depends(require_admin),
):
    """Real platform analytics aggregated by day from Supabase tables."""
    base_url, headers = _require_service_role()
    asyncio.create_task(_log_admin_action(admin.id, "VIEW_ANALYTICS", metadata={"days": days}))

    async with httpx.AsyncClient(timeout=ADMIN_HTTP_TIMEOUT) as client:
        auth_users, admin_rows, analyses, interviews, mcqs, english, roadmaps = await asyncio.gather(
            _fetch_auth_users(client, base_url, headers),
            _fetch_table(client, base_url, headers, "admin_users", {"select": "user_id,is_active"}),
            _fetch_table(client, base_url, headers, "resume_analyses", {"select": "created_at,match_score"}),
            _fetch_table(client, base_url, headers, "interview_sessions", {"select": "created_at,overall_score"}),
            _fetch_table(client, base_url, headers, "mcq_attempts", {"select": "created_at,score_percentage,job_role"}),
            _fetch_table(client, base_url, headers, "english_speaking_sessions", {"select": "created_at,overall_score_10,difficulty"}),
            _fetch_table(client, base_url, headers, "learning_roadmaps", {"select": "completion_status,created_at"}),
        )

    admin_ids = {r["user_id"] for r in admin_rows if r.get("is_active")}
    students = [u for u in auth_users if u.get("id") not in admin_ids]

    today = datetime.now(timezone.utc).date()
    date_keys = [(today - timedelta(days=i)).isoformat() for i in range(days - 1, -1, -1)]
    daily = {d: {"date": d, "registrations": 0, "resumes": 0, "interviews": 0, "mcqs": 0, "english": 0} for d in date_keys}

    def _bucket(rows: List[Dict[str, Any]], field: str):
        for r in rows:
            dt = _parse_iso(r.get("created_at"))
            if dt:
                key = dt.date().isoformat()
                if key in daily:
                    daily[key][field] += 1

    _bucket(students, "registrations")
    _bucket(analyses, "resumes")
    _bucket(interviews, "interviews")
    _bucket(mcqs, "mcqs")
    _bucket(english, "english")

    roadmap_counts = Counter(r.get("completion_status") or "not_started" for r in roadmaps)
    english_levels = Counter(e.get("difficulty") or "intermediate" for e in english)

    return {
        "aggregation_window_days": days,
        "daily_series": list(daily.values()),
        "roadmap_breakdown": {
            "completed": roadmap_counts["completed"],
            "in_progress": roadmap_counts["in_progress"],
            "not_started": roadmap_counts["not_started"],
        },
        "english_difficulty_breakdown": dict(english_levels),
        "scoring_notes": {
            "resume_match": "0-100% ATS & skill match",
            "mcq_score": "0-100% objective test accuracy",
            "mock_interview": "0-100% rubric evaluation",
            "spoken_english": "0-10 coaching estimate across 5 speaking dimensions",
        },
    }


@router.get("/activity")
async def get_admin_activity(
    limit: int = Query(default=40, ge=1, le=100),
    admin: AdminUser = Depends(require_admin),
):
    """Recent platform student activity and admin audit logs."""
    base_url, headers = _require_service_role()
    asyncio.create_task(_log_admin_action(admin.id, "VIEW_ACTIVITY"))

    async with httpx.AsyncClient(timeout=ADMIN_HTTP_TIMEOUT) as client:
        auth_users, activity, audit_logs = await asyncio.gather(
            _fetch_auth_users(client, base_url, headers),
            _fetch_table(
                client, base_url, headers, "user_activity",
                {"select": "id,user_id,activity_type,created_at", "order": "created_at.desc", "limit": str(limit)},
            ),
            _fetch_table(
                client, base_url, headers, "admin_audit_logs",
                {"select": "id,admin_user_id,action,target_student_id,created_at", "order": "created_at.desc", "limit": str(limit)},
            ),
        )

    email_map = {u["id"]: u.get("email", "") for u in auth_users}
    return {
        "student_activity": [
            {**a, "user_email": email_map.get(a.get("user_id"), "")}
            for a in activity
        ],
        "admin_audit_logs": [
            {**l, "admin_email": email_map.get(l.get("admin_user_id"), "")}
            for l in audit_logs
        ],
    }
