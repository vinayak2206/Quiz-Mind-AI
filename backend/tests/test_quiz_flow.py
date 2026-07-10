"""Quiz generation + submit + result + dashboard + notes + chat (real Gemini calls)."""
import time
import requests
import pytest


AI_TIMEOUT = 90


class TestQuizAndAI:
    def test_generate_quiz_from_topic(self, base_url, user_headers, test_user):
        payload = {
            "topic": "Basics of Photosynthesis",
            "num_questions": 3,
            "difficulty": "easy",
            "question_type": "mcq",
            "time_per_question": 30,
        }
        r = requests.post(f"{base_url}/api/quizzes/generate", json=payload,
                          headers=user_headers, timeout=AI_TIMEOUT)
        assert r.status_code == 200, f"{r.status_code} {r.text}"
        quiz = r.json()
        assert "id" in quiz and quiz["title"]
        qs = quiz["questions"]
        assert len(qs) == 3, f"Expected 3 questions, got {len(qs)}"
        for q in qs:
            assert q["type"] == "mcq"
            assert q["question"] and len(q["question"]) > 5
            assert isinstance(q["options"], list) and len(q["options"]) >= 2
            assert "correct_answer" not in q, "correct_answer must NOT be exposed publicly"
        test_user["topic_quiz_id"] = quiz["id"]
        test_user["topic_quiz_questions"] = qs

    def test_get_quiz_public(self, base_url, user_headers, test_user):
        qid = test_user.get("topic_quiz_id")
        if not qid:
            pytest.skip("no quiz to fetch")
        r = requests.get(f"{base_url}/api/quizzes/{qid}", headers=user_headers, timeout=15)
        assert r.status_code == 200
        d = r.json()
        assert d["id"] == qid
        assert all("correct_answer" not in q for q in d["questions"])

    def test_generate_quiz_from_material(self, base_url, user_headers, test_user):
        # create a material first
        material = {
            "name": "TEST_Newton",
            "text": (
                "Newton's first law states that an object at rest stays at rest and an "
                "object in motion stays in motion unless acted upon by a force. "
                "The second law is F=ma. The third law says every action has an equal and opposite reaction."
            ),
        }
        m = requests.post(f"{base_url}/api/materials/text", json=material,
                          headers=user_headers, timeout=15)
        assert m.status_code == 200
        material_id = m.json()["id"]
        test_user["material_grounded_id"] = material_id

        payload = {
            "material_id": material_id,
            "num_questions": 2,
            "difficulty": "easy",
            "question_type": "true_false",
            "time_per_question": 20,
        }
        r = requests.post(f"{base_url}/api/quizzes/generate", json=payload,
                          headers=user_headers, timeout=AI_TIMEOUT)
        assert r.status_code == 200, r.text
        d = r.json()
        assert len(d["questions"]) == 2
        for q in d["questions"]:
            assert q["type"] == "true_false"
            # true_false options should be ["True","False"] per prompt
            assert len(q.get("options", [])) >= 2

    def test_submit_quiz(self, base_url, user_headers, test_user):
        qid = test_user.get("topic_quiz_id")
        qs = test_user.get("topic_quiz_questions")
        if not qid or not qs:
            pytest.skip("no quiz to submit")
        # Submit random first-option answers
        answers = [{"question_id": q["id"], "answer": q["options"][0] if q.get("options") else "true",
                    "time_taken": 5.0} for q in qs]
        r = requests.post(f"{base_url}/api/quizzes/submit",
                          json={"quiz_id": qid, "answers": answers, "total_time": 15.0},
                          headers=user_headers, timeout=AI_TIMEOUT)
        assert r.status_code == 200, r.text
        d = r.json()
        # Result payload
        assert d["quiz_id"] == qid
        assert d["total"] == len(qs)
        assert 0 <= d["accuracy"] <= 100
        assert isinstance(d["per_question"], list) and len(d["per_question"]) == len(qs)
        for pq in d["per_question"]:
            assert "correct_answer" in pq and "explanation" in pq and "is_correct" in pq
        # AI feedback
        fb = d["feedback"]
        assert "summary" in fb and isinstance(fb["summary"], str) and len(fb["summary"]) > 5
        assert "recommendations" in fb
        test_user["result_id"] = d["id"]

    def test_get_result(self, base_url, user_headers, test_user):
        rid = test_user.get("result_id")
        if not rid:
            pytest.skip("no result_id")
        r = requests.get(f"{base_url}/api/results/{rid}", headers=user_headers, timeout=15)
        assert r.status_code == 200
        assert r.json()["id"] == rid

    def test_list_results(self, base_url, user_headers):
        r = requests.get(f"{base_url}/api/results", headers=user_headers, timeout=15)
        assert r.status_code == 200
        assert isinstance(r.json(), list)
        assert len(r.json()) >= 1

    def test_dashboard_stats(self, base_url, user_headers):
        r = requests.get(f"{base_url}/api/dashboard/stats", headers=user_headers, timeout=15)
        assert r.status_code == 200
        d = r.json()
        for k in ("total_quizzes", "avg_score", "avg_accuracy", "xp", "trend", "topics", "recent",
                  "strong_topics", "weak_topics"):
            assert k in d, f"missing {k} in dashboard stats"
        assert d["total_quizzes"] >= 1

    def test_chat_no_material(self, base_url, user_headers):
        r = requests.post(f"{base_url}/api/chat",
                          json={"message": "In one sentence, what is photosynthesis?", "history": []},
                          headers=user_headers, timeout=AI_TIMEOUT)
        assert r.status_code == 200, r.text
        reply = r.json().get("reply", "")
        assert isinstance(reply, str) and len(reply) > 10, f"empty/short chat reply: {reply!r}"

    def test_chat_with_material(self, base_url, user_headers, test_user):
        mid = test_user.get("material_grounded_id")
        if not mid:
            pytest.skip("no material for chat")
        r = requests.post(f"{base_url}/api/chat",
                          json={"material_id": mid,
                                "message": "According to the material, what is Newton's second law?",
                                "history": []},
                          headers=user_headers, timeout=AI_TIMEOUT)
        assert r.status_code == 200, r.text
        reply = r.json().get("reply", "")
        assert len(reply) > 10

    def test_notes_generate(self, base_url, user_headers, test_user):
        mid = test_user.get("material_grounded_id")
        if not mid:
            pytest.skip("no material for notes")
        r = requests.post(f"{base_url}/api/notes/generate",
                          json={"material_id": mid, "style": "key_points"},
                          headers=user_headers, timeout=AI_TIMEOUT)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["style"] == "key_points"
        assert isinstance(d["content"], str) and len(d["content"]) > 20

    def test_notes_list(self, base_url, user_headers):
        r = requests.get(f"{base_url}/api/notes", headers=user_headers, timeout=15)
        assert r.status_code == 200
        assert isinstance(r.json(), list)
        assert len(r.json()) >= 1
