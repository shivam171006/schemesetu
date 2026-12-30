from collections import Counter
from contextlib import asynccontextmanager
from datetime import date
import json
import os
from typing import Any, Literal, Optional

from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from auth import (
    create_access_token,
    get_current_user,
    get_current_user_optional,
    hash_password,
    require_admin,
    verify_password,
)
from database import ChatLog, Feedback, User, get_db, init_db, sync_schemes_to_db
from eligibility import check_all, load_schemes, save_schemes
from rag import answer_question, extract_profile_from_text, get_active_provider
from rate_limit import rate_limit
from scam_checker import check_message_or_url
from validate_schemes import validate_scheme


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(title="SchemeSetu API", lifespan=lifespan)

def _get_cors_origins() -> list[str]:
    raw = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
    origins = [origin.strip().rstrip("/") for origin in raw.split(",") if origin.strip()]
    return origins or ["http://localhost:5173", "http://127.0.0.1:5173"]


app.add_middleware(
    CORSMiddleware,
    allow_origins=_get_cors_origins(),
    allow_methods=["*"],
    allow_headers=["*"],
)


class Profile(BaseModel):
    name: Optional[str] = None
    age: Optional[int] = None
    gender: Optional[str] = None
    state: Optional[str] = None
    education: Optional[str] = None
    occupation: Optional[str] = None
    annual_income: Optional[int] = None
    category: Optional[str] = None
    pays_income_tax: Optional[bool] = None
    has_bank_account: Optional[bool] = None
    land_hectares: Optional[float] = None
    is_unorganised_worker: Optional[bool] = None
    is_epfo_esic_nps_member: Optional[bool] = None
    is_bpl: Optional[bool] = None
    has_disability: Optional[bool] = None


class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=5, max_length=255)
    password: str = Field(..., min_length=6, max_length=128)


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=255)
    password: str = Field(..., min_length=1, max_length=128)


class FeedbackRequest(BaseModel):
    scheme_id: Optional[str] = Field(default=None, max_length=100)
    rating: int = Field(..., ge=1, le=5)
    comment: str = Field(default="", max_length=1000)


class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=2000)


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=1000)
    lang: Literal["hi", "en"] = "hi"
    profile: Optional[Profile] = None
    history: list[ChatTurn] = Field(default_factory=list)


def normalize(profile: Profile) -> dict:
    data = profile.model_dump(exclude_none=True)
    for key, value in data.items():
        if isinstance(value, str):
            data[key] = value.strip().lower()
    return data


def _serialize_user(user: User) -> dict:
    saved_profile = None
    if user.profile_json:
        try:
            saved_profile = json.loads(user.profile_json)
        except json.JSONDecodeError:
            saved_profile = None
    return {
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "role": user.role,
        "profile": saved_profile,
    }


@app.get("/")
def home():
    return {"message": "SchemeSetu API chal raha hai"}


@app.post("/register", status_code=status.HTTP_201_CREATED, dependencies=[Depends(rate_limit("register", 8, 60))])
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    if "@" not in email or "." not in email.split("@")[-1]:
        raise HTTPException(status_code=422, detail="Valid email address required")

    existing = db.scalar(select(User).where(User.email == email))
    if existing is not None:
        raise HTTPException(status_code=409, detail="Email already registered")

    user = User(
        name=payload.name.strip(),
        email=email,
        password_hash=hash_password(payload.password),
        role="citizen",
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, user.email, user.role)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": _serialize_user(user),
    }


@app.post("/login", dependencies=[Depends(rate_limit("login", 12, 60))])
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    user = db.scalar(select(User).where(User.email == email))
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    token = create_access_token(user.id, user.email, user.role)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": _serialize_user(user),
    }


@app.get("/me")
def get_me(current_user: User = Depends(get_current_user)):
    return {"user": _serialize_user(current_user)}


@app.put("/me/profile")
def update_my_profile(
    profile: Profile,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    raw_profile = profile.model_dump(exclude_none=True)
    current_user.profile_json = json.dumps(raw_profile, ensure_ascii=False)
    db.add(current_user)
    db.commit()
    db.refresh(current_user)
    return {"user": _serialize_user(current_user)}


@app.delete("/me", dependencies=[Depends(rate_limit("delete_account", 5, 60))])
def delete_my_account(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Permanently delete the authenticated citizen's account and associated logs."""
    user_id = current_user.id
    db.query(ChatLog).filter(ChatLog.user_id == user_id).delete(synchronize_session=False)
    db.query(Feedback).filter(Feedback.user_id == user_id).delete(synchronize_session=False)
    db.delete(current_user)
    db.commit()
    return {"deleted": True, "user_id": user_id}


@app.get("/schemes")
def get_schemes():
    return load_schemes()


@app.get("/schemes/{scheme_id}")
def get_scheme(scheme_id: str):
    for scheme in load_schemes():
        if scheme["id"] == scheme_id:
            return scheme
    raise HTTPException(status_code=404, detail="Scheme nahi mili")


@app.post("/check-eligibility")
def check_eligibility(
    profile: Profile,
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
):
    if current_user is not None:
        raw_profile = profile.model_dump(exclude_none=True)
        current_user.profile_json = json.dumps(raw_profile, ensure_ascii=False)
        db.add(current_user)
        db.commit()
    return check_all(normalize(profile))


class ExtractProfileRequest(BaseModel):
    text: str = Field(..., min_length=3, max_length=1500)


class ScamCheckRequest(BaseModel):
    text: str = Field(..., min_length=3, max_length=2500)


@app.post("/profile/extract", dependencies=[Depends(rate_limit("extract", 20, 60))])
def extract_profile(payload: ExtractProfileRequest):
    cleaned = payload.text.strip()
    if len(cleaned) < 3:
        raise HTTPException(status_code=422, detail="Please enter a short description")
    return extract_profile_from_text(cleaned)


@app.post("/check-scam", dependencies=[Depends(rate_limit("scam", 30, 60))])
def check_scam(payload: ScamCheckRequest):
    cleaned = payload.text.strip()
    if len(cleaned) < 3:
        raise HTTPException(status_code=422, detail="Please paste a link or message to check")
    return check_message_or_url(cleaned)


@app.get("/chat/status")
def chat_status():
    return {
        "provider": get_active_provider(),
        "total_schemes": len(load_schemes()),
    }


@app.get("/chat/history")
def chat_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = db.scalars(
        select(ChatLog)
        .where(ChatLog.user_id == current_user.id)
        .order_by(ChatLog.id.desc())
        .limit(20)
    ).all()
    rows = list(reversed(rows))
    return [
        {
            "id": row.id,
            "question": row.question,
            "answer": row.answer,
            "provider": row.provider,
            "lang": row.lang,
            "sources": json.loads(row.sources_json) if row.sources_json else [],
            "created_at": row.created_at.isoformat() if row.created_at else None,
        }
        for row in rows
    ]


@app.post("/chat", dependencies=[Depends(rate_limit("chat", 25, 60))])
def chat(
    request: ChatRequest,
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
):
    message = request.message.strip()
    if not message:
        raise HTTPException(status_code=422, detail="Message cannot be empty")
    normalized_profile = normalize(request.profile) if request.profile else None
    history = [turn.model_dump() for turn in request.history]
    result = answer_question(
        message=message,
        lang=request.lang,
        profile=normalized_profile,
        history=history,
    )

    log = ChatLog(
        user_id=current_user.id if current_user else None,
        question=message,
        answer=result["answer"],
        provider=result["provider"],
        lang=request.lang,
        sources_json=json.dumps(result.get("sources", []), ensure_ascii=False),
    )
    db.add(log)
    db.commit()
    return result


@app.post("/feedback", status_code=status.HTTP_201_CREATED)
def create_feedback(
    payload: FeedbackRequest,
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
):
    entry = Feedback(
        user_id=current_user.id if current_user else None,
        scheme_id=payload.scheme_id.strip() if payload.scheme_id else None,
        rating=payload.rating,
        comment=payload.comment.strip(),
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return {
        "id": entry.id,
        "scheme_id": entry.scheme_id,
        "rating": entry.rating,
        "comment": entry.comment,
        "created_at": entry.created_at.isoformat() if entry.created_at else None,
    }


class SchemeRuleInput(BaseModel):
    field: str
    op: str
    value: Any
    label: str = Field(..., min_length=1, max_length=300)


class SchemeInput(BaseModel):
    id: str = Field(..., min_length=2, max_length=100)
    name: str = Field(..., min_length=2, max_length=255)
    category: str = Field(..., min_length=2, max_length=64)
    benefits: str = Field(..., min_length=3, max_length=1000)
    rules: list[SchemeRuleInput] = Field(..., min_length=1)
    documents: list[str] = Field(default_factory=list)
    apply_steps: list[str] = Field(default_factory=list)
    source_url: str = Field(..., min_length=8, max_length=500)
    last_updated: Optional[str] = None


def _clean_scheme_payload(payload: SchemeInput, forced_id: Optional[str] = None) -> dict:
    scheme_dict = {
        "id": (forced_id or payload.id).strip().lower(),
        "name": payload.name.strip(),
        "category": payload.category.strip().lower(),
        "benefits": payload.benefits.strip(),
        "rules": [r.model_dump() for r in payload.rules],
        "documents": [d.strip() for d in payload.documents if d.strip()],
        "apply_steps": [s.strip() for s in payload.apply_steps if s.strip()],
        "source_url": payload.source_url.strip(),
        "last_updated": (payload.last_updated or date.today().isoformat()).strip(),
    }
    errors = validate_scheme(scheme_dict)
    if errors:
        raise HTTPException(status_code=422, detail="; ".join(errors))
    return scheme_dict


@app.get("/admin/stats")
def admin_stats(
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    schemes = load_schemes()
    cat_counts = Counter(s.get("category", "other") for s in schemes)
    category_breakdown = [
        {"category": cat, "count": count}
        for cat, count in sorted(cat_counts.items(), key=lambda x: (-x[1], x[0]))
    ]

    total_users = db.scalar(select(func.count()).select_from(User)) or 0
    total_chats = db.scalar(select(func.count()).select_from(ChatLog)) or 0
    total_feedback = db.scalar(select(func.count()).select_from(Feedback)) or 0
    avg_rating = db.scalar(select(func.avg(Feedback.rating)))

    recent_feedback = db.scalars(
        select(Feedback).order_by(Feedback.id.desc()).limit(10)
    ).all()
    recent_chats = db.scalars(
        select(ChatLog).order_by(ChatLog.id.desc()).limit(10)
    ).all()
    users = db.scalars(select(User).order_by(User.id.desc()).limit(100)).all()

    return {
        "total_schemes": len(schemes),
        "total_users": total_users,
        "total_chats": total_chats,
        "total_feedback": total_feedback,
        "average_rating": round(float(avg_rating), 2) if avg_rating is not None else None,
        "category_breakdown": category_breakdown,
        "users": [
            {
                "id": u.id,
                "name": u.name,
                "email": u.email,
                "role": u.role,
                "has_profile": bool(u.profile_json),
                "created_at": u.created_at.isoformat() if u.created_at else None,
            }
            for u in users
        ],
        "recent_feedback": [
            {
                "id": f.id,
                "scheme_id": f.scheme_id,
                "rating": f.rating,
                "comment": f.comment,
                "created_at": f.created_at.isoformat() if f.created_at else None,
            }
            for f in recent_feedback
        ],
        "recent_chats": [
            {
                "id": c.id,
                "question": c.question,
                "provider": c.provider,
                "lang": c.lang,
                "created_at": c.created_at.isoformat() if c.created_at else None,
            }
            for c in recent_chats
        ],
    }


@app.post("/admin/schemes", status_code=status.HTTP_201_CREATED)
def admin_create_scheme(
    payload: SchemeInput,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    scheme_dict = _clean_scheme_payload(payload)
    schemes = load_schemes()
    if any(s["id"] == scheme_dict["id"] for s in schemes):
        raise HTTPException(status_code=409, detail="Scheme ID already exists")

    schemes.append(scheme_dict)
    save_schemes(schemes)
    sync_schemes_to_db(db)
    return scheme_dict


@app.put("/admin/schemes/{scheme_id}")
def admin_update_scheme(
    scheme_id: str,
    payload: SchemeInput,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    scheme_dict = _clean_scheme_payload(payload, forced_id=scheme_id)
    schemes = load_schemes()
    idx = next((i for i, s in enumerate(schemes) if s["id"] == scheme_id), None)
    if idx is None:
        raise HTTPException(status_code=404, detail="Scheme not found")

    schemes[idx] = scheme_dict
    save_schemes(schemes)
    sync_schemes_to_db(db)
    return scheme_dict


@app.delete("/admin/schemes/{scheme_id}")
def admin_delete_scheme(
    scheme_id: str,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    schemes = load_schemes()
    filtered = [s for s in schemes if s["id"] != scheme_id]
    if len(filtered) == len(schemes):
        raise HTTPException(status_code=404, detail="Scheme not found")

    save_schemes(filtered)
    sync_schemes_to_db(db)
    return {"deleted": scheme_id}


@app.get("/feedback")
def list_feedback(scheme_id: Optional[str] = None, db: Session = Depends(get_db)):
    stmt = select(Feedback).order_by(Feedback.id.desc())
    if scheme_id:
        stmt = stmt.where(Feedback.scheme_id == scheme_id)
    rows = db.scalars(stmt.limit(50)).all()
    count = len(rows)
    avg = round(sum(r.rating for r in rows) / count, 2) if count else None
    return {
        "count": count,
        "average_rating": avg,
        "items": [
            {
                "id": r.id,
                "scheme_id": r.scheme_id,
                "rating": r.rating,
                "comment": r.comment,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in rows
        ],
    }
