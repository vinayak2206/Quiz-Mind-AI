"""Gemini LLM service for quiz generation, feedback, chat, and notes."""
import os
import json
import re
import uuid
from emergentintegrations.llm.chat import LlmChat, UserMessage


EMERGENT_LLM_KEY = os.environ.get("EMERGENT_LLM_KEY", "")
MODEL_PROVIDER = "gemini"
MODEL_NAME = "gemini-3-flash-preview"


def _new_chat(system_message: str, session_id: str | None = None) -> LlmChat:
    return LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=session_id or f"quizmind-{uuid.uuid4()}",
        system_message=system_message,
    ).with_model(MODEL_PROVIDER, MODEL_NAME)


def _extract_json(text: str):
    """Extract the first JSON array or object from a text blob."""
    # Try direct parse first
    try:
        return json.loads(text)
    except Exception:
        pass
    # Try to find ```json ... ``` block
    m = re.search(r"```(?:json)?\s*(\{.*?\}|\[.*?\])\s*```", text, re.DOTALL)
    if m:
        try:
            return json.loads(m.group(1))
        except Exception:
            pass
    # Fallback: first { ... } or [ ... ]
    m = re.search(r"(\[.*\]|\{.*\})", text, re.DOTALL)
    if m:
        try:
            return json.loads(m.group(1))
        except Exception:
            pass
    return None


async def generate_quiz(
    *,
    source_text: str | None,
    topic: str | None,
    num_questions: int,
    difficulty: str,
    question_type: str,
) -> dict:
    """Generate a quiz. Returns dict with title, topic, and questions[]."""

    type_desc = {
        "mcq": "multiple choice with 4 options",
        "true_false": "true/false",
        "fill_blank": "fill-in-the-blank (short single-word or phrase answer)",
        "short_answer": "short answer (1-2 sentence expected answer)",
        "mixed": "a mix of MCQ, True/False, Fill-in-the-blank, and Short Answer types",
    }.get(question_type, "multiple choice with 4 options")

    if source_text:
        source_block = f"STUDY MATERIAL (base ALL questions strictly on this):\n\"\"\"\n{source_text[:12000]}\n\"\"\""
        subject_line = "Derive the subject/topic from the study material."
    else:
        source_block = f"TOPIC: {topic}"
        subject_line = f"The topic is: {topic}"

    system = (
        "You are an expert exam question generator. You output ONLY valid JSON, no prose, "
        "no markdown fences. All questions must be factually correct and unambiguous."
    )

    user_prompt = f"""{source_block}

Generate a {difficulty} difficulty quiz with EXACTLY {num_questions} questions of type: {type_desc}.
{subject_line}

Return ONLY a JSON object with this exact schema:
{{
  "title": "Short quiz title (max 8 words)",
  "topic": "Main subject/topic",
  "questions": [
    {{
      "id": "q1",
      "type": "mcq" | "true_false" | "fill_blank" | "short_answer",
      "question": "Question text",
      "options": ["A","B","C","D"],           // ONLY for mcq. For true_false use ["True","False"]. Omit or [] otherwise.
      "correct_answer": "The correct answer (must match one option for mcq/tf; concise phrase for others)",
      "explanation": "1-3 sentence explanation of WHY the correct answer is right",
      "concept": "Short subtopic/concept tag (e.g. 'Photosynthesis')",
      "difficulty": "easy" | "medium" | "hard"
    }}
  ]
}}

Rules:
- IDs go q1, q2, ... in order.
- For "mixed" type, vary types across questions.
- correct_answer for MCQ MUST be one of the options verbatim.
- Do NOT wrap in code fences. Output raw JSON only."""

    chat = _new_chat(system)
    response = await chat.send_message(UserMessage(text=user_prompt))
    data = _extract_json(response)
    if not data or "questions" not in data:
        raise ValueError("Could not parse quiz JSON from AI response")
    # Normalize ids
    for i, q in enumerate(data["questions"], 1):
        q["id"] = f"q{i}"
        q.setdefault("options", [])
        q.setdefault("difficulty", difficulty)
        q.setdefault("concept", data.get("topic", "General"))
    return data


async def evaluate_short_answer(question: str, correct: str, user_answer: str) -> bool:
    """Use AI to judge whether a short answer / fill-blank is essentially correct."""
    if not user_answer or not user_answer.strip():
        return False
    system = "You are a strict but fair grader. Reply with ONLY 'YES' or 'NO'."
    prompt = f"""Question: {question}
Expected answer: {correct}
Student answer: {user_answer}

Is the student's answer essentially correct in meaning (allow minor typos, casing, synonyms)? Answer YES or NO."""
    chat = _new_chat(system)
    reply = (await chat.send_message(UserMessage(text=prompt))).strip().upper()
    return reply.startswith("YES")


async def generate_performance_feedback(quiz_topic: str, breakdown: list[dict]) -> dict:
    """Given per-question breakdown, return AI feedback: weak/strong topics and recommendations."""
    system = (
        "You are an encouraging AI tutor. Analyze quiz results and give constructive feedback. "
        "Output ONLY valid JSON, no fences, no prose."
    )
    prompt = f"""Quiz topic: {quiz_topic}
Per-question results (concept, correct?):
{json.dumps(breakdown, indent=2)}

Return ONLY this JSON:
{{
  "summary": "2-3 sentence overall performance summary in a warm, motivating tone.",
  "strong_topics": ["concept1", "concept2"],
  "weak_topics": ["conceptX"],
  "recommendations": ["Actionable study tip 1", "Actionable study tip 2", "Actionable study tip 3"],
  "confidence_score": 0-100
}}"""
    chat = _new_chat(system)
    reply = await chat.send_message(UserMessage(text=prompt))
    data = _extract_json(reply)
    if not data:
        return {
            "summary": "Great effort! Review the questions you missed and try again.",
            "strong_topics": [],
            "weak_topics": [],
            "recommendations": ["Revisit the topics you got wrong.", "Retake the quiz after review."],
            "confidence_score": 60,
        }
    return data


async def chat_with_material(material_text: str | None, history: list[dict], user_message: str) -> str:
    """Non-streaming chat reply grounded (optionally) on uploaded material."""
    system = (
        "You are QuizMind, a friendly AI study assistant. Explain clearly, "
        "use short paragraphs, examples, and bullet points where helpful."
    )
    if material_text:
        system += f"\n\nSTUDY MATERIAL:\n\"\"\"\n{material_text[:8000]}\n\"\"\"\nGround answers in this material when relevant."

    chat = _new_chat(system)
    # Replay history as context
    for msg in history[-6:]:
        if msg.get("role") == "user":
            await chat.send_message(UserMessage(text=msg["content"]))
    reply = await chat.send_message(UserMessage(text=user_message))
    return reply


async def generate_notes(material_text: str, style: str) -> str:
    """Generate summary / flashcards / key points from material."""
    style_prompts = {
        "summary": "Write a well-structured chapter summary (300-500 words) with markdown headings and bullet points.",
        "key_points": "Extract 10-15 key points as a bulleted markdown list.",
        "flashcards": "Create 8-12 flashcards in markdown as '**Q:** ...' followed by '**A:** ...' pairs.",
        "definitions": "List the 10 most important terms with concise definitions in markdown.",
    }
    instruction = style_prompts.get(style, style_prompts["summary"])
    system = "You are a clear, precise study-notes writer. Output clean markdown only."
    prompt = f"""STUDY MATERIAL:
\"\"\"
{material_text[:12000]}
\"\"\"

Task: {instruction}"""
    chat = _new_chat(system)
    return await chat.send_message(UserMessage(text=prompt))
