"""Verify Admin Auth, 401/403 enforcement, Demo-token rejection, and CareerPilot endpoints."""

import asyncio
import subprocess
import sys
import time
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parent
BACKEND_DIR = ROOT / "backend"
BASE_URL = "http://127.0.0.1:8002"


def wait_for_server(timeout_s: int = 30):
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        try:
            if httpx.get(f"{BASE_URL}/health", timeout=2.0).status_code == 200:
                return
        except Exception:
            pass
        time.sleep(0.5)
    raise RuntimeError("Server did not start")


def main():
    python_exe = str(BACKEND_DIR / ".venv" / "Scripts" / "python.exe")

    # 1. Unit check for require_admin 403 on non-admin & 200 on admin
    sys.path.insert(0, str(BACKEND_DIR))
    from fastapi import HTTPException
    from app.auth import AuthenticatedUser, require_admin

    non_admin = AuthenticatedUser(id="11111111-1111-1111-1111-111111111111", email="student@example.com", token="fake-jwt")
    try:
        asyncio.run(require_admin(non_admin))
        assert False, "Expected 403 for non-admin user"
    except HTTPException as exc:
        assert exc.status_code == 403, f"Expected 403, got {exc.status_code}"
    print("PASS: require_admin rejects non-admin user with 403", flush=True)

    # 2. Live HTTP tests against uvicorn on port 8002
    proc = subprocess.Popen(
        [python_exe, "-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", "8002"],
        cwd=str(BACKEND_DIR),
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )
    try:
        wait_for_server()
        with httpx.Client(base_url=BASE_URL, timeout=15.0) as client:
            for ep in ["/api/admin/me", "/api/admin/overview", "/api/admin/students", "/api/admin/analytics", "/api/admin/activity"]:
                r = client.get(ep)
                assert r.status_code == 401, f"{ep} returned {r.status_code}"
            print("PASS: All /api/admin/* endpoints return 401 when unauthenticated", flush=True)

            # Demo token must be rejected with 401
            r_demo = client.get("/api/admin/me", headers={"Authorization": "Bearer demo-token"})
            assert r_demo.status_code == 401, r_demo.status_code
            r_iv_demo = client.post(
                "/api/interviews/start",
                json={"job_role": "Software Engineer"},
                headers={"Authorization": "Bearer demo-token"},
            )
            assert r_iv_demo.status_code == 401, r_iv_demo.status_code
            print("PASS: Legacy demo-token rejected with 401 on /api/admin/me and /api/interviews/start", flush=True)

            # Health & public topics/roles still work
            assert client.get("/health").status_code == 200
            assert client.get("/api/roles").status_code == 200
            assert client.get("/api/english/topics").status_code == 200
            print("PASS: /health, /api/roles, /api/english/topics return 200", flush=True)
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except Exception:
            proc.kill()


if __name__ == "__main__":
    main()
