"""Repeatable performance benchmark for CareerPilot AI (Before vs After)."""

import asyncio
import json
import os
import subprocess
import sys
import time
from pathlib import Path

import httpx
import psutil
import torch

ROOT = Path(__file__).resolve().parent
BACKEND_DIR = ROOT / "backend"
SAMPLE_PDF = BACKEND_DIR / "sample_resume.pdf"
SAMPLE_AUDIO = (
    BACKEND_DIR
    / "EnglishFluency_AI_Final"
    / "EnglishFluencyAI_Complete_Source_and_Integration (1)"
    / "EnglishFluencyAI_Complete_Source_and_Integration"
    / "sample_audio"
    / "testing.mp4"
)
PYTHON_EXE = str(BACKEND_DIR / ".venv" / "Scripts" / "python.exe")


def rss_mb() -> float:
    return round(psutil.Process(os.getpid()).memory_info().rss / (1024 * 1024), 1)


def vram_mb() -> float:
    if torch.cuda.is_available():
        return round(torch.cuda.memory_allocated() / (1024 * 1024), 1)
    return 0.0


def bench_backend_startup() -> float:
    t0 = time.perf_counter()
    proc = subprocess.Popen(
        [PYTHON_EXE, "-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", "8003"],
        cwd=str(BACKEND_DIR),
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )
    try:
        while time.perf_counter() - t0 < 30:
            try:
                if httpx.get("http://127.0.0.1:8003/health", timeout=1.0).status_code == 200:
                    return round(time.perf_counter() - t0, 3)
            except Exception:
                pass
            time.sleep(0.1)
        raise RuntimeError("Startup timeout")
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except Exception:
            proc.kill()


def bench_resume_pipeline() -> dict:
    sys.path.insert(0, str(BACKEND_DIR))
    sys.path.insert(0, str(BACKEND_DIR / "CareerPilot_AI_Final"))
    v2_dir = BACKEND_DIR / "CareerPilot_AI_Final" / "models" / "resume_v2"
    sys.path.insert(0, str(v2_dir))

    rss0, vram0 = rss_mb(), vram_mb()
    t_import = time.perf_counter()
    import careerpilot_engine
    import resume_engine
    dt_import = round(time.perf_counter() - t_import, 3)

    t_ner_load = time.perf_counter()
    nlp = resume_engine.load_ner_model() if hasattr(resume_engine, "load_ner_model") else None
    dt_ner_load = round(time.perf_counter() - t_ner_load, 3)

    t_qwen_load = time.perf_counter()
    careerpilot_engine.load_recommendation_model()
    dt_qwen_load = round(time.perf_counter() - t_qwen_load, 3)

    # Cold / first run
    t_r1 = time.perf_counter()
    res1 = careerpilot_engine.analyze_resume(str(SAMPLE_PDF), "Software Engineer")
    dt_r1 = round(time.perf_counter() - t_r1, 3)

    # Second (warm) run on same PDF
    t_r2 = time.perf_counter()
    res2 = careerpilot_engine.analyze_resume(str(SAMPLE_PDF), "Software Engineer")
    dt_r2 = round(time.perf_counter() - t_r2, 3)

    return {
        "import_s": dt_import,
        "ner_load_s": dt_ner_load,
        "qwen_lora_load_s": dt_qwen_load,
        "resume_run_1_s": dt_r1,
        "resume_run_2_s": dt_r2,
        "rec_chars": len(str(res1.get("ai_recommendations", ""))),
        "rss_before_mb": rss0,
        "rss_after_mb": rss_mb(),
        "vram_after_mb": vram_mb(),
    }


def bench_english_pipeline() -> dict:
    sys.path.insert(0, str(BACKEND_DIR))
    from app.services import english_fluency_engine as eng

    t_trans = time.perf_counter()
    tr = eng.transcribe_audio_with_metadata(str(SAMPLE_AUDIO), allow_gemini=True)
    dt_trans = round(time.perf_counter() - t_trans, 3)

    t_assess = time.perf_counter()
    as_res = eng.assess_audio(str(SAMPLE_AUDIO), difficulty="intermediate", topic_id="daily_routine", allow_gemini=True)
    dt_assess = round(time.perf_counter() - t_assess, 3)

    t_chat = time.perf_counter()
    ch = eng.chat_with_ai_with_meta("I am preparing for backend developer interviews.", "bench_s1", "intermediate", "hr_interview")
    dt_chat = round(time.perf_counter() - t_chat, 3)

    t_tts = time.perf_counter()
    tts_bytes = asyncio.run(eng.generate_speech(ch["reply"]))
    dt_tts = round(time.perf_counter() - t_tts, 3)

    return {
        "gemini_transcribe_s": dt_trans,
        "gemini_assess_s": dt_assess,
        "gemini_chat_s": dt_chat,
        "edge_tts_s": dt_tts,
        "tts_bytes": len(tts_bytes),
        "assess_score": as_res.get("overall_score_10"),
    }


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "baseline"
    print(f"Running {mode} benchmark...", flush=True)
    startup_s = bench_backend_startup()
    print(f"Backend startup: {startup_s}s", flush=True)
    resume_m = bench_resume_pipeline()
    print("Resume pipeline:", json.dumps(resume_m), flush=True)
    eng_m = bench_english_pipeline()
    print("English pipeline:", json.dumps(eng_m), flush=True)

    out = {"mode": mode, "startup_s": startup_s, "resume": resume_m, "english": eng_m}
    out_file = BACKEND_DIR / f"perf_{mode}.json"
    out_file.write_text(json.dumps(out, indent=2), encoding="utf-8")
    print(f"Saved {out_file}", flush=True)
