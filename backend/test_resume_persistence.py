"""
End-to-end integration test for CareerPilot AI Resume & Analysis Persistence across sessions.
Tests against a live uvicorn server and real Supabase Storage + PostgreSQL + RLS.
"""
import os
import sys
import time
import uuid
import subprocess
import httpx
import fitz  # PyMuPDF
from dotenv import load_dotenv

BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(BACKEND_DIR, ".env"))

SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
SUPABASE_ANON_KEY = os.environ["SUPABASE_ANON_KEY"]
SUPABASE_SERVICE_ROLE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]

PORT = 8019
API_BASE = f"http://127.0.0.1:{PORT}/api"


def make_pdf_bytes(title_text: str) -> bytes:
    doc = fitz.open()
    page = doc.new_page()
    page.insert_text(
        (72, 72),
        f"{title_text}\nEmail: student@example.com\nSkills: Python, FastAPI, React, PostgreSQL, Docker\nEducation: B.Tech Computer Science CGPA 8.7\nProjects: CareerPilot AI full stack web app with REST APIs.",
        fontsize=11,
    )
    return doc.tobytes()


def create_temp_user(client: httpx.Client, label: str):
    email = f"test_{label}_{uuid.uuid4().hex[:8]}@careerpilot-test.local"
    password = f"TestPass!{uuid.uuid4().hex[:10]}"
    admin_headers = {
        "apikey": SUPABASE_SERVICE_ROLE_KEY,
        "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
        "Content-Type": "application/json",
    }
    res = client.post(
        f"{SUPABASE_URL}/auth/v1/admin/users",
        headers=admin_headers,
        json={"email": email, "password": password, "email_confirm": True},
    )
    assert res.status_code in (200, 201), f"Failed creating test user: {res.text}"
    user_id = res.json()["id"]

    # Sign in to get real user JWT
    login = client.post(
        f"{SUPABASE_URL}/auth/v1/token?grant_type=password",
        headers={"apikey": SUPABASE_ANON_KEY, "Content-Type": "application/json"},
        json={"email": email, "password": password},
    )
    assert login.status_code == 200, f"Failed signing in test user: {login.text}"
    token = login.json()["access_token"]
    return user_id, token, email


def delete_temp_user(client: httpx.Client, user_id: str):
    admin_headers = {
        "apikey": SUPABASE_SERVICE_ROLE_KEY,
        "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
    }
    client.delete(f"{SUPABASE_URL}/auth/v1/admin/users/{user_id}", headers=admin_headers)


def start_server():
    python_exe = sys.executable
    proc = subprocess.Popen(
        [python_exe, "-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", str(PORT)],
        cwd=BACKEND_DIR,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
    )
    deadline = time.time() + 30
    with httpx.Client(timeout=2.0) as client:
        while time.time() < deadline:
            try:
                r = client.get(f"http://127.0.0.1:{PORT}/health")
                if r.status_code == 200:
                    return proc
            except Exception:
                pass
            time.sleep(0.5)
    proc.kill()
    raise RuntimeError("Uvicorn server failed to start within 30s")


def main():
    created_users = []
    proc = start_server()
    try:
        with httpx.Client(timeout=120.0) as client:
            uid_a, token_a, _ = create_temp_user(client, "student_a")
            created_users.append(uid_a)
            uid_b, token_b, _ = create_temp_user(client, "student_b")
            created_users.append(uid_b)

            headers_a = {"Authorization": f"Bearer {token_a}", "x-user-id": uid_a}
            headers_b = {"Authorization": f"Bearer {token_b}", "x-user-id": uid_b}

            # 1. Student A uploads CV 1
            pdf_1 = make_pdf_bytes("Alice Student Resume v1")
            up = client.post(
                f"{API_BASE}/resumes/upload",
                headers=headers_a,
                files={"file": ("alice_cv_v1.pdf", pdf_1, "application/pdf")},
            )
            assert up.status_code == 201, f"Upload failed: {up.status_code} {up.text}"
            resume_1 = up.json()
            resume_1_id = resume_1["id"]
            assert resume_1["file_path"].startswith(f"{uid_a}/"), "Storage path must be scoped to user_id"
            print("[PASS] 1. CV upload persisted to Supabase Storage + public.resumes:", resume_1_id)

            # 2. Signed URL downloads real file bytes from private Supabase Storage
            su = client.get(f"{API_BASE}/resumes/{resume_1_id}/signed-url", headers=headers_a)
            assert su.status_code == 200, f"Signed URL failed: {su.text}"
            signed_url = su.json()["signed_url"]
            dl = client.get(signed_url)
            assert dl.status_code == 200 and len(dl.content) == len(pdf_1), "Signed URL download mismatch"
            print("[PASS] 2. Private signed URL generated & downloaded exact PDF bytes")

            # 3. Run AI analysis linked to resume_1_id
            t0 = time.time()
            an1 = client.post(
                f"{API_BASE}/analyze-resume",
                headers=headers_a,
                files={"file": ("alice_cv_v1.pdf", pdf_1, "application/pdf")},
                data={
                    "target_role": "Full Stack Developer",
                    "learning_time": "2 hours per day",
                    "career_goal": "Get an entry-level job",
                    "resume_id": resume_1_id,
                },
            )
            dt1 = time.time() - t0
            assert an1.status_code == 200, f"Analyze failed: {an1.status_code} {an1.text}"
            an1_json = an1.json()
            assert an1_json.get("persisted") is True, f"Expected persisted=True, got {an1_json.get('persisted')}"
            assert an1_json.get("resume_id") == resume_1_id
            print(f"[PASS] 3. AI analysis completed in {dt1:.2f}s & persisted to public.resume_analyses")

            # 4. Simulate logout/login & server restart (fresh uvicorn process) -> restore from Supabase!
            proc.terminate()
            proc.wait(timeout=10)
            proc = start_server()

            # List resumes after restart
            resumes_after = client.get(f"{API_BASE}/resumes", headers=headers_a)
            assert resumes_after.status_code == 200
            assert any(r["id"] == resume_1_id for r in resumes_after.json()), "Resume missing after restart!"

            # Restore saved analysis via GET /api/resumes/{id}/analyses
            saved_res = client.get(
                f"{API_BASE}/resumes/{resume_1_id}/analyses?target_role=Full%20Stack%20Developer",
                headers=headers_a,
            )
            assert saved_res.status_code == 200, f"Get analyses failed: {saved_res.text}"
            latest = saved_res.json().get("latest_analysis")
            assert latest is not None, "Saved analysis not found in Supabase after restart!"
            assert latest["resume_id"] == resume_1_id

            # Also verify POST /analyze-resume hits Supabase persistence cache instead of re-running Qwen
            t1 = time.time()
            an2 = client.post(
                f"{API_BASE}/analyze-resume",
                headers=headers_a,
                files={"file": ("alice_cv_v1.pdf", pdf_1, "application/pdf")},
                data={"target_role": "Full Stack Developer", "resume_id": resume_1_id},
            )
            dt2 = time.time() - t1
            assert an2.status_code == 200
            assert an2.json().get("cached") is True, "Expected cached=True from Supabase on fresh server!"
            print(f"[PASS] 4. Post-restart restoration succeeded (saved analysis restored, cached hit in {dt2:.2f}s)")

            # 5. Replace CV (upload CV 2) -> must NOT show CV 1's analysis
            pdf_2 = make_pdf_bytes("Alice Student Resume v2 Updated")
            up2 = client.post(
                f"{API_BASE}/resumes/upload",
                headers=headers_a,
                files={"file": ("alice_cv_v2.pdf", pdf_2, "application/pdf")},
            )
            assert up2.status_code == 201
            resume_2_id = up2.json()["id"]
            saved_2 = client.get(f"{API_BASE}/resumes/{resume_2_id}/analyses", headers=headers_a)
            assert saved_2.status_code == 200
            assert saved_2.json().get("latest_analysis") is None, "New CV must not inherit old CV analysis!"
            print("[PASS] 5. Replacing CV created new resume with clean empty analysis state")

            # 6. Cross-user isolation: Student B cannot access Student A's resume, signed URL, analyses, or delete
            assert client.get(f"{API_BASE}/resumes/{resume_1_id}/signed-url", headers=headers_b).status_code == 404
            assert client.get(f"{API_BASE}/resumes/{resume_1_id}/analyses", headers=headers_b).status_code == 404
            assert client.delete(f"{API_BASE}/resumes/{resume_1_id}", headers=headers_b).status_code == 404
            assert client.get(f"{API_BASE}/resumes", headers=headers_b).json() == []
            print("[PASS] 6. Cross-user isolation verified (Student B blocked from Student A CV & analysis)")

            # 7. Student A cleanup delete
            assert client.delete(f"{API_BASE}/resumes/{resume_1_id}", headers=headers_a).status_code == 200
            assert client.delete(f"{API_BASE}/resumes/{resume_2_id}", headers=headers_a).status_code == 200
            print("[PASS] 7. Resume deletion cleaned up Storage + DB records")
            print("\nALL RESUME PERSISTENCE & SECURITY TESTS PASSED!")
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=10)
        except Exception:
            proc.kill()
        with httpx.Client(timeout=15.0) as cleanup_client:
            for uid in created_users:
                delete_temp_user(cleanup_client, uid)


if __name__ == "__main__":
    main()
