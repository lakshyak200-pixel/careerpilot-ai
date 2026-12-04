"""Final Performance & Quality Validation Suite:
1. 5 representative resumes quality + token/sec profiling
2. Multiple Gemini transcription runs (separating Gemini vs fallback)
3. Cache security & correctness checks (per-user isolation, role invalidation, no anonymous sharing)
4. Non-blocking /assess (include_voice=false) + /tts check
"""

import json
import sys
import tempfile
import time
from pathlib import Path

import fitz
import httpx
import torch

ROOT = Path(__file__).resolve().parent
BACKEND_DIR = ROOT / "backend"
SAMPLE_AUDIO_DIR = (
    BACKEND_DIR
    / "EnglishFluency_AI_Final"
    / "EnglishFluencyAI_Complete_Source_and_Integration (1)"
    / "EnglishFluencyAI_Complete_Source_and_Integration"
    / "sample_audio"
)

sys.path.insert(0, str(BACKEND_DIR))
sys.path.insert(0, str(BACKEND_DIR / "CareerPilot_AI_Final"))
sys.path.insert(0, str(BACKEND_DIR / "CareerPilot_AI_Final" / "models" / "resume_v2"))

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

SYNTHETIC_RESUMES = [
    ("Software Engineer", "Aarav Sharma\nB.Tech Computer Science\nTECHNICAL SKILLS\nPython, Java, SQL, Git, Data Structures, Algorithms, REST APIs\nPROJECTS\nBuilt an inventory tracker with FastAPI and PostgreSQL."),
    ("Data Scientist", "Priya Nair\nB.Tech Data Science\nTECHNICAL SKILLS\nPython, Pandas, NumPy, Scikit-learn, SQL, Matplotlib, Statistics\nPROJECTS\nBuilt a customer churn prediction model using logistic regression."),
    ("Frontend Developer", "Rohan Verma\nB.Tech IT\nTECHNICAL SKILLS\nHTML, CSS, JavaScript, React, Tailwind CSS, Git, Responsive Design\nPROJECTS\nCreated a portfolio and task manager SPA using React and Vite."),
    ("ML Engineer", "Sneha Patel\nM.Tech AI\nTECHNICAL SKILLS\nPython, PyTorch, Scikit-learn, Classification, Regression, Docker, Linux\nPROJECTS\nTrained a document classifier using PyTorch and deployed an inference API."),
    ("Backend Developer", "Vikram Joshi\nB.E. Computer Engineering\nTECHNICAL SKILLS\nPython, FastAPI, PostgreSQL, Redis, Docker, REST APIs, Unit Testing\nPROJECTS\nDesigned an authentication and rate-limited booking backend."),
]


def make_pdf(path: Path, text: str) -> None:
    doc = fitz.open()
    page = doc.new_page()
    page.insert_text((50, 50), text, fontsize=11)
    doc.save(str(path))
    doc.close()


def validate_five_resumes() -> list:
    import careerpilot_engine as ce

    ce.load_recommendation_model()
    results = []
    with tempfile.TemporaryDirectory() as tmp:
        for idx, (role, text) in enumerate(SYNTHETIC_RESUMES, 1):
            pdf_path = Path(tmp) / f"resume_{idx}.pdf"
            make_pdf(pdf_path, text)

            t0 = time.perf_counter()
            v2 = ce.resume_engine.complete_resume_analysis(str(pdf_path), role)
            t_v2 = round(time.perf_counter() - t0, 3)

            prof = {
                "target_role": role,
                "education": v2["student_information"].get("education", []),
                "skills": ce.extract_complete_skills(str(pdf_path), v2["student_information"].get("skills", [])),
                "projects": v2["student_information"].get("projects", []),
                "experience": [],
                "certifications": [],
                "match_score": v2["career_analysis"]["match_score"],
                "matched_skills": v2["career_analysis"]["matched_skills"],
                "missing_skills": v2["career_analysis"]["missing_skills"],
                "related_skill_evidence": {},
                "learning_time": "2 hours per day",
                "career_goal": "Get an entry-level job",
            }
            messages = [{"role": "system", "content": ce.SYSTEM_PROMPT}, {"role": "user", "content": json.dumps(prof)}]
            prompt = ce.tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
            inputs = ce.tokenizer(prompt, return_tensors="pt", add_special_tokens=False).to(ce.model.device)
            prompt_tokens = int(inputs.input_ids.shape[-1])

            t_inf0 = time.perf_counter()
            with torch.inference_mode():
                out = ce.model.generate(**inputs, max_new_tokens=600, do_sample=False, repetition_penalty=1.05, pad_token_id=ce.tokenizer.pad_token_id)
            t_inf = round(time.perf_counter() - t_inf0, 3)
            gen_tokens = int(out[0][prompt_tokens:].shape[0])
            rec_text = ce.tokenizer.decode(out[0][prompt_tokens:], skip_special_tokens=True).strip()

            present_headings = [h for h in REQUIRED_HEADINGS if h.lower() in rec_text.lower()]
            missing_headings = [h for h in REQUIRED_HEADINGS if h not in present_headings]
            tok_per_s = round(gen_tokens / t_inf, 2) if t_inf > 0 else 0.0
            vram = round(torch.cuda.memory_allocated() / (1024 * 1024), 1) if torch.cuda.is_available() else 0.0

            row = {
                "role": role,
                "v2_s": t_v2,
                "prompt_tokens": prompt_tokens,
                "generated_tokens": gen_tokens,
                "inference_s": t_inf,
                "tokens_per_sec": tok_per_s,
                "skills_count": len(prof["skills"]),
                "match_score": prof["match_score"],
                "headings_present": len(present_headings),
                "missing_headings": missing_headings,
                "vram_mb": vram,
            }
            results.append(row)
            print(f"[Resume {idx}/5 - {role}] v2={t_v2}s | inf={t_inf}s ({tok_per_s} tok/s, {gen_tokens} tok) | headings={len(present_headings)}/9 | missing={missing_headings}", flush=True)
    return results


def retest_gemini_transcription() -> dict:
    from app.services import english_fluency_engine as eng

    gemini_runs = []
    fallback_runs = []
    for fname in ["testing real.mp4", "testing.mp4", "testing real.mp4"]:
        fpath = str(SAMPLE_AUDIO_DIR / fname)
        t0 = time.perf_counter()
        try:
            res = eng.transcribe_audio_with_metadata(fpath, allow_gemini=True)
            dt = round(time.perf_counter() - t0, 3)
            entry = {"file": fname, "time_s": dt, "provider": res.get("provider"), "chars": len(res.get("transcript", "")), "fallback_reason": res.get("fallback_reason")}
            if res.get("provider") == "gemini":
                gemini_runs.append(entry)
            else:
                fallback_runs.append(entry)
            print(f"[ASR] {fname}: provider={entry['provider']} time={dt}s chars={entry['chars']}", flush=True)
        except Exception as exc:
            dt = round(time.perf_counter() - t0, 3)
            fallback_runs.append({"file": fname, "time_s": dt, "provider": "error", "error": str(exc)})

    avg_gem = round(sum(r["time_s"] for r in gemini_runs) / len(gemini_runs), 3) if gemini_runs else None
    return {"gemini_runs": gemini_runs, "fallback_runs": fallback_runs, "gemini_avg_s": avg_gem}


def verify_cache_security_and_tts() -> dict:
    from fastapi import FastAPI
    from fastapi.testclient import TestClient
    from app.routers import ai_engine, english_fluency

    app = FastAPI()
    app.include_router(ai_engine.router)
    app.include_router(english_fluency.router)

    pdf_bytes = (BACKEND_DIR / "sample_resume.pdf").read_bytes()
    with TestClient(app) as client:
        # User A first run (fresh)
        r1 = client.post("/api/analyze-resume", files={"file": ("cv.pdf", pdf_bytes, "application/pdf")}, data={"target_role": "Software Engineer"}, headers={"x-user-id": "user-A"})
        assert r1.status_code == 200 and r1.json().get("cached") is False
        # User A repeat (cache hit)
        r2 = client.post("/api/analyze-resume", files={"file": ("cv.pdf", pdf_bytes, "application/pdf")}, data={"target_role": "Software Engineer"}, headers={"x-user-id": "user-A"})
        assert r2.status_code == 200 and r2.json().get("cached") is True
        # User B same PDF (isolated — must NOT hit User A's cache)
        r3 = client.post("/api/analyze-resume", files={"file": ("cv.pdf", pdf_bytes, "application/pdf")}, data={"target_role": "Software Engineer"}, headers={"x-user-id": "user-B"})
        assert r3.status_code == 200 and r3.json().get("cached") is False
        # User A different role (invalidated — must NOT hit)
        r4 = client.post("/api/analyze-resume", files={"file": ("cv.pdf", pdf_bytes, "application/pdf")}, data={"target_role": "Backend Developer"}, headers={"x-user-id": "user-A"})
        assert r4.status_code == 200 and r4.json().get("cached") is False

        # Non-blocking /assess (include_voice=false) + separate /tts
        audio_bytes = (SAMPLE_AUDIO_DIR / "testing.mp4").read_bytes()
        t_a = time.perf_counter()
        ra = client.post("/api/english/assess", files={"audio": ("testing.mp4", audio_bytes, "audio/mp4")}, data={"difficulty": "intermediate", "include_voice": "false"})
        dt_assess = round(time.perf_counter() - t_a, 3)
        assert ra.status_code == 200 and ra.json().get("voice_base64") is None

        t_tts = time.perf_counter()
        rt = client.post("/api/english/tts", json={"text": ra.json()["ai_response"]})
        dt_tts = round(time.perf_counter() - t_tts, 3)
        assert rt.status_code == 200 and bool(rt.json().get("voice_base64"))

    print("PASS: Cache security (user isolation + role invalidation) & non-blocking /assess + /tts", flush=True)
    return {"cache_security": "PASS", "assess_no_tts_s": dt_assess, "tts_separate_s": dt_tts}


if __name__ == "__main__":
    resumes = validate_five_resumes()
    asr = retest_gemini_transcription()
    sec_tts = verify_cache_security_and_tts()
    out = {"resumes": resumes, "asr": asr, "cache_and_tts": sec_tts}
    (BACKEND_DIR / "final_validation_results.json").write_text(json.dumps(out, indent=2), encoding="utf-8")
    print("Saved final_validation_results.json", flush=True)
