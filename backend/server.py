from dotenv import load_dotenv
from pathlib import Path
ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

import os
import logging
import uuid
from datetime import datetime, timezone
from typing import List, Optional, Literal

from fastapi import FastAPI, APIRouter, HTTPException, Depends, UploadFile, File, Form, Request
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, EmailStr, Field

from auth import (
    hash_password, verify_password, create_access_token, decode_token,
    new_user_id, get_bearer_token,
)
from file_service import extract_text
from ai_service import (
    generate_quiz, evaluate_short_answer, generate_performance_feedback,
    chat_with_material, generate_notes,
)


# MongoDB
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

app = FastAPI(title="QuizMind AI API")
api = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)


# ------------------------ Models ------------------------
class RegisterInput(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)


class LoginInput(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    id: str
    name: str
    email: EmailStr
    role: str = "user"
    xp: int = 0
    streak: int = 0
    created_at: str


class AuthResponse(BaseModel):
    user: UserOut
    token: str


class MaterialOut(BaseModel):
    id: str
    name: str
    kind: str  # 'file' | 'text'
    filename: Optional[str] = None
    char_count: int
    created_at: str


class QuizGenInput(BaseModel):
    material_id: Optional[str] = None
    topic: Optional[str] = None
    num_questions: int = Field(5, ge=1, le=25)
    difficulty: Literal["easy", "medium", "hard"] = "medium"
    question_type: Literal["mcq", "true_false", "fill_blank", "short_answer", "mixed"] = "mcq"
    time_per_question: int = Field(30, ge=10, le=300)


class QuizSubmitAnswer(BaseModel):
    question_id: str
    answer: str
    time_taken: float = 0


class QuizSubmitInput(BaseModel):
    quiz_id: str
    answers: List[QuizSubmitAnswer]
    total_time: float = 0


class ChatMessageIn(BaseModel):
    material_id: Optional[str] = None
    message: str
    history: List[dict] = []


class NotesGenInput(BaseModel):
    material_id: str
    style: Literal["summary", "key_points", "flashcards", "definitions"] = "summary"


# ------------------------ Auth dep ------------------------
async def get_current_user(request: Request) -> dict:
    token = get_bearer_token(request)
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    payload = decode_token(token)
    if payload.get("type") != "access":
        raise HTTPException(status_code=401, detail="Invalid token type")
    user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user


def user_to_out(u: dict) -> UserOut:
    return UserOut(
        id=u["id"],
        name=u["name"],
        email=u["email"],
        role=u.get("role", "user"),
        xp=u.get("xp", 0),
        streak=u.get("streak", 0),
        created_at=u["created_at"],
    )


# ------------------------ Auth routes ------------------------
@api.post("/auth/register", response_model=AuthResponse)
async def register(payload: RegisterInput):
    email = payload.email.lower().strip()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    user = {
        "id": new_user_id(),
        "name": payload.name.strip(),
        "email": email,
        "password_hash": hash_password(payload.password),
        "role": "user",
        "xp": 0,
        "streak": 0,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.users.insert_one(user)
    token = create_access_token(user["id"], user["email"])
    return AuthResponse(user=user_to_out(user), token=token)


@api.post("/auth/login", response_model=AuthResponse)
async def login(payload: LoginInput):
    email = payload.email.lower().strip()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(payload.password, user.get("password_hash", "")):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = create_access_token(user["id"], user["email"])
    return AuthResponse(user=user_to_out(user), token=token)


@api.get("/auth/me", response_model=UserOut)
async def me(current=Depends(get_current_user)):
    return user_to_out(current)


# ------------------------ Materials ------------------------
@api.post("/materials/upload", response_model=MaterialOut)
async def upload_material(
    file: UploadFile = File(...),
    current=Depends(get_current_user),
):
    content = await file.read()
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File too large (max 10MB)")
    text = extract_text(file.filename or "", content)
    if not text or len(text) < 20:
        raise HTTPException(status_code=400, detail="Could not extract meaningful text from file")
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": current["id"],
        "name": (file.filename or "Uploaded file").rsplit(".", 1)[0][:80],
        "kind": "file",
        "filename": file.filename,
        "text": text,
        "char_count": len(text),
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.materials.insert_one(doc)
    return MaterialOut(**{k: doc[k] for k in ["id", "name", "kind", "filename", "char_count", "created_at"]})


class TextMaterialIn(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    text: str = Field(..., min_length=20)


@api.post("/materials/text", response_model=MaterialOut)
async def add_text_material(payload: TextMaterialIn, current=Depends(get_current_user)):
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": current["id"],
        "name": payload.name.strip(),
        "kind": "text",
        "filename": None,
        "text": payload.text,
        "char_count": len(payload.text),
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.materials.insert_one(doc)
    return MaterialOut(**{k: doc[k] for k in ["id", "name", "kind", "filename", "char_count", "created_at"]})


@api.get("/materials", response_model=List[MaterialOut])
async def list_materials(current=Depends(get_current_user)):
    cursor = db.materials.find({"user_id": current["id"]}, {"_id": 0, "text": 0, "user_id": 0}).sort("created_at", -1)
    docs = await cursor.to_list(200)
    return [MaterialOut(**d) for d in docs]


@api.delete("/materials/{material_id}")
async def delete_material(material_id: str, current=Depends(get_current_user)):
    res = await db.materials.delete_one({"id": material_id, "user_id": current["id"]})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Material not found")
    return {"ok": True}


# ------------------------ Quiz gen ------------------------
@api.post("/quizzes/generate")
async def generate_quiz_route(payload: QuizGenInput, current=Depends(get_current_user)):
    material_text = None
    material_id = None
    if payload.material_id:
        mat = await db.materials.find_one({"id": payload.material_id, "user_id": current["id"]})
        if not mat:
            raise HTTPException(status_code=404, detail="Material not found")
        material_text = mat["text"]
        material_id = mat["id"]
    elif not payload.topic:
        raise HTTPException(status_code=400, detail="Provide either material_id or topic")

    try:
        data = await generate_quiz(
            source_text=material_text,
            topic=payload.topic,
            num_questions=payload.num_questions,
            difficulty=payload.difficulty,
            question_type=payload.question_type,
        )
    except Exception as e:
        logger.exception("Quiz generation failed")
        raise HTTPException(status_code=502, detail=f"AI quiz generation failed: {e}")

    quiz = {
        "id": str(uuid.uuid4()),
        "user_id": current["id"],
        "title": data.get("title", "AI Generated Quiz"),
        "topic": data.get("topic", payload.topic or "General"),
        "difficulty": payload.difficulty,
        "question_type": payload.question_type,
        "time_per_question": payload.time_per_question,
        "material_id": material_id,
        "questions": data["questions"],
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.quizzes.insert_one(quiz)
    return _quiz_public(quiz)


def _quiz_public(quiz: dict) -> dict:
    """Public quiz payload — hide correct_answer / explanation until submit."""
    public_qs = []
    for q in quiz["questions"]:
        public_qs.append({
            "id": q["id"],
            "type": q["type"],
            "question": q["question"],
            "options": q.get("options", []),
            "difficulty": q.get("difficulty", quiz["difficulty"]),
            "concept": q.get("concept", ""),
        })
    return {
        "id": quiz["id"],
        "title": quiz["title"],
        "topic": quiz["topic"],
        "difficulty": quiz["difficulty"],
        "question_type": quiz["question_type"],
        "time_per_question": quiz["time_per_question"],
        "questions": public_qs,
        "created_at": quiz["created_at"],
    }


@api.get("/quizzes/{quiz_id}")
async def get_quiz(quiz_id: str, current=Depends(get_current_user)):
    quiz = await db.quizzes.find_one({"id": quiz_id, "user_id": current["id"]}, {"_id": 0})
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found")
    return _quiz_public(quiz)


@api.post("/quizzes/submit")
async def submit_quiz(payload: QuizSubmitInput, current=Depends(get_current_user)):
    quiz = await db.quizzes.find_one({"id": payload.quiz_id, "user_id": current["id"]}, {"_id": 0})
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found")

    ans_map = {a.question_id: a for a in payload.answers}
    per_question = []
    correct_count = 0
    breakdown_for_feedback = []

    for q in quiz["questions"]:
        ua = ans_map.get(q["id"])
        user_answer = (ua.answer if ua else "").strip()
        time_taken = ua.time_taken if ua else 0
        correct_answer = str(q.get("correct_answer", "")).strip()
        is_correct = False

        if q["type"] in ("mcq", "true_false"):
            is_correct = user_answer.lower() == correct_answer.lower()
        elif q["type"] == "fill_blank":
            if user_answer:
                is_correct = user_answer.lower() == correct_answer.lower()
                if not is_correct:
                    try:
                        is_correct = await evaluate_short_answer(q["question"], correct_answer, user_answer)
                    except Exception:
                        pass
        elif q["type"] == "short_answer":
            if user_answer:
                try:
                    is_correct = await evaluate_short_answer(q["question"], correct_answer, user_answer)
                except Exception:
                    is_correct = user_answer.lower() == correct_answer.lower()

        if is_correct:
            correct_count += 1

        per_question.append({
            "question_id": q["id"],
            "question": q["question"],
            "type": q["type"],
            "options": q.get("options", []),
            "user_answer": user_answer,
            "correct_answer": correct_answer,
            "is_correct": is_correct,
            "explanation": q.get("explanation", ""),
            "concept": q.get("concept", ""),
            "difficulty": q.get("difficulty", quiz["difficulty"]),
            "time_taken": time_taken,
        })
        breakdown_for_feedback.append({
            "concept": q.get("concept", ""),
            "correct": is_correct,
            "difficulty": q.get("difficulty", quiz["difficulty"]),
        })

    total = len(quiz["questions"])
    accuracy = round((correct_count / total) * 100, 1) if total else 0
    avg_time = round(payload.total_time / total, 1) if total else 0

    try:
        feedback = await generate_performance_feedback(quiz["topic"], breakdown_for_feedback)
    except Exception:
        feedback = {
            "summary": "Nice work! Review your mistakes and try again.",
            "strong_topics": [], "weak_topics": [], "recommendations": [], "confidence_score": 60,
        }

    xp_earned = correct_count * 10 + (20 if accuracy >= 80 else 0)

    result = {
        "id": str(uuid.uuid4()),
        "user_id": current["id"],
        "quiz_id": quiz["id"],
        "quiz_title": quiz["title"],
        "topic": quiz["topic"],
        "difficulty": quiz["difficulty"],
        "score": correct_count,
        "total": total,
        "accuracy": accuracy,
        "avg_time": avg_time,
        "total_time": payload.total_time,
        "per_question": per_question,
        "feedback": feedback,
        "xp_earned": xp_earned,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.results.insert_one(result)
    await db.users.update_one({"id": current["id"]}, {"$inc": {"xp": xp_earned}})

    result.pop("_id", None)
    return result


@api.get("/results/{result_id}")
async def get_result(result_id: str, current=Depends(get_current_user)):
    r = await db.results.find_one({"id": result_id, "user_id": current["id"]}, {"_id": 0})
    if not r:
        raise HTTPException(status_code=404, detail="Result not found")
    return r


@api.get("/results")
async def list_results(current=Depends(get_current_user)):
    cursor = db.results.find(
        {"user_id": current["id"]},
        {"_id": 0, "per_question": 0},
    ).sort("created_at", -1).limit(50)
    return await cursor.to_list(50)


# ------------------------ Dashboard ------------------------
@api.get("/dashboard/stats")
async def dashboard_stats(current=Depends(get_current_user)):
    results = await db.results.find(
        {"user_id": current["id"]}, {"_id": 0, "per_question": 0}
    ).sort("created_at", 1).to_list(500)

    total_quizzes = len(results)
    if total_quizzes == 0:
        return {
            "total_quizzes": 0, "avg_score": 0, "avg_accuracy": 0,
            "total_time_min": 0, "xp": current.get("xp", 0),
            "trend": [], "topics": [], "recent": [],
            "strong_topics": [], "weak_topics": [],
        }

    avg_accuracy = round(sum(r["accuracy"] for r in results) / total_quizzes, 1)
    avg_score = round(sum(r["score"] for r in results) / total_quizzes, 1)
    total_time_min = round(sum(r.get("total_time", 0) for r in results) / 60, 1)

    trend = [
        {"idx": i + 1, "accuracy": r["accuracy"], "topic": r["topic"][:20]}
        for i, r in enumerate(results[-10:])
    ]

    topic_stats = {}
    for r in results:
        t = r["topic"]
        s = topic_stats.setdefault(t, {"topic": t, "attempts": 0, "acc_sum": 0})
        s["attempts"] += 1
        s["acc_sum"] += r["accuracy"]
    topics = [
        {"topic": v["topic"], "attempts": v["attempts"], "avg_accuracy": round(v["acc_sum"] / v["attempts"], 1)}
        for v in topic_stats.values()
    ]
    topics_sorted = sorted(topics, key=lambda x: x["avg_accuracy"], reverse=True)

    recent = sorted(results, key=lambda r: r["created_at"], reverse=True)[:6]

    return {
        "total_quizzes": total_quizzes,
        "avg_score": avg_score,
        "avg_accuracy": avg_accuracy,
        "total_time_min": total_time_min,
        "xp": current.get("xp", 0),
        "trend": trend,
        "topics": topics,
        "strong_topics": [t["topic"] for t in topics_sorted[:3]],
        "weak_topics": [t["topic"] for t in topics_sorted[-3:] if t["avg_accuracy"] < 70],
        "recent": recent,
    }


# ------------------------ Chat / Notes ------------------------
@api.post("/chat")
async def chat_route(payload: ChatMessageIn, current=Depends(get_current_user)):
    material_text = None
    if payload.material_id:
        mat = await db.materials.find_one({"id": payload.material_id, "user_id": current["id"]})
        if not mat:
            raise HTTPException(status_code=404, detail="Material not found")
        material_text = mat["text"]
    try:
        reply = await chat_with_material(material_text, payload.history, payload.message)
    except Exception as e:
        logger.exception("Chat failed")
        raise HTTPException(status_code=502, detail=f"AI chat failed: {e}")
    return {"reply": reply}


@api.post("/notes/generate")
async def notes_route(payload: NotesGenInput, current=Depends(get_current_user)):
    mat = await db.materials.find_one({"id": payload.material_id, "user_id": current["id"]})
    if not mat:
        raise HTTPException(status_code=404, detail="Material not found")
    try:
        notes = await generate_notes(mat["text"], payload.style)
    except Exception as e:
        logger.exception("Notes gen failed")
        raise HTTPException(status_code=502, detail=f"AI notes generation failed: {e}")
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": current["id"],
        "material_id": mat["id"],
        "material_name": mat["name"],
        "style": payload.style,
        "content": notes,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.notes.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.get("/notes")
async def list_notes(current=Depends(get_current_user)):
    cursor = db.notes.find({"user_id": current["id"]}, {"_id": 0}).sort("created_at", -1).limit(50)
    return await cursor.to_list(50)


# ------------------------ Root ------------------------
@api.get("/")
async def root():
    return {"service": "QuizMind AI", "status": "ok"}


# ------------------------ Startup ------------------------
@app.on_event("startup")
async def on_startup():
    await db.users.create_index("email", unique=True)
    await db.materials.create_index([("user_id", 1), ("created_at", -1)])
    await db.quizzes.create_index([("user_id", 1), ("created_at", -1)])
    await db.results.create_index([("user_id", 1), ("created_at", -1)])
    # Seed admin
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@quizmind.ai").lower()
    admin_password = os.environ.get("ADMIN_PASSWORD", "Admin@123")
    existing = await db.users.find_one({"email": admin_email})
    if not existing:
        await db.users.insert_one({
            "id": new_user_id(),
            "name": "Admin",
            "email": admin_email,
            "password_hash": hash_password(admin_password),
            "role": "admin",
            "xp": 0,
            "streak": 0,
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
        logger.info("Admin user seeded")
    elif not verify_password(admin_password, existing.get("password_hash", "")):
        await db.users.update_one({"email": admin_email}, {"$set": {"password_hash": hash_password(admin_password)}})
        logger.info("Admin password updated")


@app.on_event("shutdown")
async def on_shutdown():
    client.close()


app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)
