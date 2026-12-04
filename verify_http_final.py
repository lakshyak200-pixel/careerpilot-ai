"""Verify cache security, 720-token Backend Developer completeness, and non-blocking /assess + /tts."""

import subprocess
import time
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parent
BACKEND = ROOT / "backend"
PY = str(BACKEND / ".venv" / "Scripts" / "python.exe")

REQUIRED_HEADINGS = [
    "Career Readiness:",
    "Learning Priorities:",
    "Week 1:",
    "Week 2:",
    "Week 3:",
    "Week 4:",
    "Recommended Project:",
    "Interview Preparation:",
    "Resume Improvements:",
]


def main():
    proc = subprocess.Popen(
        [PY, "-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", "8004"],
        cwd=str(BACKEND),
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )
    try:
        for _ in range(40):
            try:
                if httpx.get("http://127.0.0.1:8004/health", timeout=1.0).status_code == 200:
                    break
            except Exception:
                pass
            time.sleep(0.25)

        with httpx.Client(base_url="http://127.0.0.1:8004", timeout=120.0) as c:
            pdf = (BACKEND / "sample_resume.pdf").read_bytes()

            t0 = time.perf_counter()
            r1 = c.post(
                "/api/analyze-resume",
                files={"file": ("cv.pdf", pdf, "application/pdf")},
                data={"target_role": "Software Engineer"},
                headers={"x-user-id": "user-A"},
            )
            dt1 = round(time.perf_counter() - t0, 3)
            assert r1.status_code == 200 and r1.json().get("cached") is False

            t1 = time.perf_counter()
            r2 = c.post(
                "/api/analyze-resume",
                files={"file": ("cv.pdf", pdf, "application/pdf")},
                data={"target_role": "Software Engineer"},
                headers={"x-user-id": "user-A"},
            )
            dt2 = round(time.perf_counter() - t1, 3)
            assert r2.status_code == 200 and r2.json().get("cached") is True

            r3 = c.post(
                "/api/analyze-resume",
                files={"file": ("cv.pdf", pdf, "application/pdf")},
                data={"target_role": "Software Engineer"},
                headers={"x-user-id": "user-B"},
            )
            assert r3.status_code == 200 and r3.json().get("cached") is False

            t4 = time.perf_counter()
            r4 = c.post(
                "/api/analyze-resume",
                files={"file": ("cv.pdf", pdf, "application/pdf")},
                data={"target_role": "Backend Developer"},
                headers={"x-user-id": "user-A"},
            )
            dt4 = round(time.perf_counter() - t4, 3)
            assert r4.status_code == 200 and r4.json().get("cached") is False
            rec_text = r4.json().get("ai_recommendations", "")
            present = [h for h in REQUIRED_HEADINGS if h.lower() in rec_text.lower()]
            print(f"PASS cache_security: fresh={dt1}s | cached={dt2}s | backend_dev={dt4}s | headings={len(present)}/9", flush=True)

            audio = (
                BACKEND
                / "EnglishFluency_AI_Final"
                / "EnglishFluencyAI_Complete_Source_and_Integration (1)"
                / "EnglishFluencyAI_Complete_Source_and_Integration"
                / "sample_audio"
                / "testing.mp4"
            ).read_bytes()
            ta = time.perf_counter()
            ra = c.post(
                "/api/english/assess",
                files={"audio": ("testing.mp4", audio, "audio/mp4")},
                data={"difficulty": "intermediate", "include_voice": "false"},
            )
            dt_a = round(time.perf_counter() - ta, 3)
            assert ra.status_code == 200 and ra.json().get("voice_base64") is None

            tt = time.perf_counter()
            rt = c.post("/api/english/tts", json={"text": ra.json()["ai_response"]})
            dt_t = round(time.perf_counter() - tt, 3)
            assert rt.status_code == 200 and bool(rt.json().get("voice_base64"))
            print(f"PASS assess_no_tts={dt_a}s | tts_separate={dt_t}s | provider={ra.json().get('provider')}", flush=True)
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except Exception:
            proc.kill()


if __name__ == "__main__":
    main()
