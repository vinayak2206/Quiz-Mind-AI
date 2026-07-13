import os
import json
import re
import requests


def _extract_json(text: str):
    try:
        return json.loads(text)
    except Exception:
        pass

    m = re.search(r"```(?:json)?\s*(\{.*?\}|\[.*?\])\s*```", text, re.DOTALL)
    if m:
        try:
            return json.loads(m.group(1))
        except Exception:
            pass

    m = re.search(r"(\{.*\}|\[.*\])", text, re.DOTALL)
    if m:
        try:
            return json.loads(m.group(1))
        except Exception:
            pass

    return None


async def _ask(prompt: str):
    try:
        response = requests.post(
            "https://openrouter.ai/api/v1/chat/completions",
            headers={
                "Authorization": f"Bearer {os.getenv('OPENROUTER_API_KEY')}",
                "Content-Type": "application/json",
            },
            json={
                "model": "openrouter/free",
                "messages": [
                    {
                        "role": "user",
                        "content": prompt
                    }
                ]
            },
            timeout=120,
        )

        response.raise_for_status()

        return response.json()["choices"][0]["message"]["content"]

    except Exception as e:
        raise Exception(f"OpenRouter API Error: {e}")

async def generate_quiz(
    *,
    source_text,
    topic,
    num_questions,
    difficulty,
    question_type,
):

    if source_text:
        context = source_text[:12000]
        source = f"Study Material:\n{context}"
    else:
        source = f"Topic: {topic}"

    prompt = f"""
{source}

Generate EXACTLY {num_questions} {difficulty} difficulty quiz questions.

Question Type:
{question_type}

Return ONLY valid JSON.

Schema:

{{
  "title": "Quiz",
  "topic": "{topic if topic else 'Study Material'}",
  "questions": [
    {{
      "id": "q1",
      "type": "mcq",
      "question": "Question text",
      "options": [
        "A) Option 1",
        "B) Option 2",
        "C) Option 3",
        "D) Option 4"
      ],
      "correct_answer": "B) Option 2",
      "explanation": "Explain why this answer is correct.",
      "concept": "Concept name",
      "difficulty": "{difficulty}"
    }}
  ]
}}

IMPORTANT RULES:

1. Generate exactly {num_questions} questions.
2. Each MCQ must have exactly 4 options.
3. Prefix every option with A), B), C), and D).
4. The field "correct_answer" MUST contain the COMPLETE option text, NOT just A, B, C, or D.
5. "correct_answer" must exactly match one of the values in the options array.
6. Do NOT use markdown.
7. Do NOT wrap the response in ```json.
8. Return raw JSON only.
"""

    text = await _ask(prompt)

    data = _extract_json(text)

    if not data:
        raise Exception("Invalid AI response")

    return data

async def evaluate_short_answer(question, correct, user_answer):

    prompt=f"""
Question:
{question}

Correct Answer:
{correct}

Student Answer:
{user_answer}

Reply ONLY YES or NO.
"""

    result=(await _ask(prompt)).strip().upper()

    return result.startswith("YES")


async def generate_performance_feedback(topic, breakdown):

    prompt=f"""
Quiz Topic:
{topic}

Results:
{json.dumps(breakdown)}

Return JSON:

{{
"summary":"",
"strong_topics":[],
"weak_topics":[],
"recommendations":[],
"confidence_score":0
}}
"""

    text=await _ask(prompt)

    data=_extract_json(text)

    if data:
        return data

    return {
        "summary":"Good attempt.",
        "strong_topics":[],
        "weak_topics":[],
        "recommendations":["Practice more"],
        "confidence_score":50
    }


async def chat_with_material(material_text, history, user_message):

    prompt="You are QuizMind AI.\n"

    if material_text:
        prompt += material_text[:8000]

    prompt += "\nUser:\n"+user_message

    return await _ask(prompt)


async def generate_notes(material_text, style):

    prompt=f"""
Material:

{material_text[:12000]}

Generate {style} notes.
Use markdown.
"""

    return await _ask(prompt)
