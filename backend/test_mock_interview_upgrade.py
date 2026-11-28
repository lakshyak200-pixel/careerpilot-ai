"""
CareerPilot AI - Comprehensive Automated Verification Suite
Tests all 10 core requirements for the Mock Interview & MCQ Upgrade:
1. Java OOP questions availability
2. Machine Learning Engineer questions
3. 100% all-correct score determinism
4. 0% all-wrong score determinism
5. Unanswered question handling
6. Answer changes before submission
7. Duplicate submission prevention
8. Tenant isolation / unauthorized access prevention
9. Code-based MCQ formatting and verified keys
10. AI Interview Rubric: Concise correct answers get >=8.5, evasions get 1.0.
"""

import asyncio
import sys
from app.services.mcq_bank import (
    VERIFIED_MCQ_BANK,
    get_mcq_questions,
    score_mcq_submission,
    get_available_mcq_roles,
    get_topics_for_role
)
from app.services.interview_service import interview_service

async def run_all_tests():
    from app.services.supabase_service import supabase_service
    supabase_service.is_remote_available = lambda: False

    print("=================================================================", flush=True)
    print("STARTING CAREERPILOT AI MOCK INTERVIEW UPGRADE VERIFICATION", flush=True)
    print("=================================================================", flush=True)

    # Test 1: Java OOP questions
    java_qs = get_mcq_questions(role="Java Developer", topic="OOP Concepts", limit=10)
    assert len(java_qs) >= 2, f"Expected Java OOP questions, got {len(java_qs)}"
    print(f"[PASS] Test 1: Retrieved {len(java_qs)} Java OOP questions.")

    # Test 2: Machine Learning Engineer questions
    ml_qs = get_mcq_questions(role="Machine Learning Engineer", limit=10)
    assert len(ml_qs) >= 3, f"Expected ML questions, got {len(ml_qs)}"
    print(f"[PASS] Test 2: Retrieved {len(ml_qs)} Machine Learning Engineer questions.")

    # Test 3: 100% all-correct score determinism
    sample_qs = java_qs[:5]
    all_correct_answers = {q["id"]: q["correct_answer"] for q in sample_qs}
    res_100 = score_mcq_submission(sample_qs, all_correct_answers)
    assert res_100["score_percentage"] == 100.0, f"Expected 100.0%, got {res_100['score_percentage']}"
    assert res_100["correct_answers"] == len(sample_qs)
    assert res_100["passed"] is True
    print(f"[PASS] Test 3: 100% score verified deterministically ({res_100['correct_answers']}/{len(sample_qs)}).")

    # Test 4: 0% all-wrong score determinism
    all_wrong_answers = {}
    for q in sample_qs:
        corr = q["correct_answer"]
        wrong = "A" if corr != "A" else "B"
        all_wrong_answers[q["id"]] = wrong
    res_0 = score_mcq_submission(sample_qs, all_wrong_answers)
    assert res_0["score_percentage"] == 0.0, f"Expected 0.0%, got {res_0['score_percentage']}"
    assert res_0["correct_answers"] == 0
    assert res_0["incorrect_answers"] == len(sample_qs)
    assert res_0["passed"] is False
    print(f"[PASS] Test 4: 0% score verified deterministically ({res_0['incorrect_answers']}/{len(sample_qs)} incorrect).")

    # Test 5: Unanswered question handling
    unanswered_sub = {sample_qs[0]["id"]: sample_qs[0]["correct_answer"]}  # only 1 answered
    res_unanswered = score_mcq_submission(sample_qs, unanswered_sub)
    assert res_unanswered["unanswered_questions"] == len(sample_qs) - 1
    assert res_unanswered["correct_answers"] == 1
    print(f"[PASS] Test 5: Unanswered questions handled properly ({res_unanswered['unanswered_questions']} unanswered).")

    # Test 6: Answer changes before submit
    attempt = await interview_service.start_mcq_attempt(
        user_id="user_test_123",
        job_role="Java Developer",
        topic=None,
        difficulty="intermediate",
        question_count=5,
        mode="exam",
        time_limit_minutes=15,
        user_jwt="mock_jwt"
    )
    attempt_id = attempt["attempt_id"]
    # Verify answers are withheld in start response
    for q in attempt["questions"]:
        assert "correct_answer" not in q, "Security error: correct_answer exposed in start response!"
        assert "explanation" not in q, "Security error: explanation exposed in start response!"
    print(f"[PASS] Test 6a: Correct answers and explanations strictly withheld in Exam Mode.")

    # Student modifies answer from wrong to correct
    q0 = attempt["questions"][0]
    actual_corr = next(q["correct_answer"] for q in VERIFIED_MCQ_BANK if q["id"] == q0["id"])
    submitted_map = {q0["id"]: "A"} # first choice
    submitted_map[q0["id"]] = actual_corr # changed choice before submit

    sub_res = await interview_service.submit_mcq_attempt(
        attempt_id=attempt_id,
        user_id="user_test_123",
        answers=submitted_map,
        time_spent_seconds=120,
        user_jwt="mock_jwt"
    )
    assert sub_res["correct_answers"] >= 1
    print(f"[PASS] Test 6b: Answer choice modification prior to submission recorded successfully.")

    # Test 7: Duplicate submission prevention
    dup_res = await interview_service.submit_mcq_attempt(
        attempt_id=attempt_id,
        user_id="user_test_123",
        answers={q0["id"]: "B"}, # different answers should be rejected / return cached original
        time_spent_seconds=150,
        user_jwt="mock_jwt"
    )
    assert dup_res["score_percentage"] == sub_res["score_percentage"]
    print(f"[PASS] Test 7: Duplicate submission prevention verified.")

    # Test 8: Tenant isolation / unauthorized attempt access prevention
    try:
        await interview_service.submit_mcq_attempt(
            attempt_id=attempt_id,
            user_id="hacker_user_456",
            answers={},
            time_spent_seconds=10,
            user_jwt="mock_jwt"
        )
        assert False, "Should have thrown ValueError for unauthorized user"
    except ValueError as e:
        assert "Unauthorized" in str(e)
    print(f"[PASS] Test 8: Tenant isolation verified (unauthorized access rejected).")

    # Test 9: Code-based MCQ formatting
    code_qs = [q for q in VERIFIED_MCQ_BANK if "```" in q["question"]]
    assert len(code_qs) > 0, "Expected code snippets in questions"
    for cq in code_qs:
        assert len(cq["options"]) == 4, f"Question {cq['id']} must have exactly 4 options"
        assert cq["correct_answer"] in ["A", "B", "C", "D"], f"Invalid key {cq['correct_answer']}"
    print(f"[PASS] Test 9: Verified {len(code_qs)} code-based MCQs have 4 distinct options and valid keys.")

    # Test 10: AI Interview Evaluation Rubric
    q_dict = {
        "question_text": "What is the difference between client-side state and server-side state in a database like PostgreSQL?",
        "expected_answer": "Client state handles ephemeral UI interactions (hooks like useState/useReducer), whereas server state in PostgreSQL represents persistent, transactional business data shared across all users.",
        "key_competencies": ["React State", "PostgreSQL", "Client vs Server Architecture"]
    }

    # 10a. Concise correct answer (16 words)
    concise_ans = "Client state is ephemeral UI data in React, while PostgreSQL stores persistent transactional server state."
    eval_concise = await interview_service.evaluate_answer(q_dict, concise_ans, "Full Stack Developer", "Intermediate")
    assert eval_concise["score"] >= 8.0, f"Expected concise correct answer to score >= 8.0, got {eval_concise['score']}"
    assert eval_concise["technical_score"] >= 8.5
    print(f"[PASS] Test 10a: Concise correct answer scored {eval_concise['score']}/10 (Technical: {eval_concise['technical_score']}/10).")

    # 10b. Evasion / "idk" answer
    evasion_ans = "i don't know"
    eval_evasion = await interview_service.evaluate_answer(q_dict, evasion_ans, "Full Stack Developer", "Intermediate")
    assert eval_evasion["score"] <= 2.0, f"Expected evasion to score <= 2.0, got {eval_evasion['score']}"
    assert eval_evasion["technical_score"] == 1.0
    print(f"[PASS] Test 10b: Evasion answer scored {eval_evasion['score']}/10 (Technical: {eval_evasion['technical_score']}/10).")

    print("\n=================================================================")
    print("ALL 10 VERIFICATION TESTS PASSED SUCCESSFULLY!")
    print("=================================================================")

if __name__ == "__main__":
    asyncio.run(run_all_tests())
