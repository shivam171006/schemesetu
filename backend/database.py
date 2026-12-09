import json
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

import bcrypt
from sqlalchemy import DateTime, ForeignKey, Integer, String, Text, create_engine, select
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, relationship, sessionmaker

from eligibility import load_schemes

BACKEND_DIR = Path(__file__).resolve().parent
DEFAULT_DB_PATH = BACKEND_DIR / "schemesetu.db"
DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{DEFAULT_DB_PATH.as_posix()}")


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(32), default="citizen", nullable=False)
    profile_json: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)

    feedbacks: Mapped[list["Feedback"]] = relationship(back_populates="user")
    chat_logs: Mapped[list["ChatLog"]] = relationship(back_populates="user")


class SchemeRecord(Base):
    __tablename__ = "schemes"

    id: Mapped[str] = mapped_column(String(100), primary_key=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[str] = mapped_column(String(64), nullable=False)
    benefits: Mapped[str] = mapped_column(Text, nullable=False)
    rules_json: Mapped[str] = mapped_column(Text, nullable=False)
    documents_json: Mapped[str] = mapped_column(Text, nullable=False)
    apply_steps_json: Mapped[str] = mapped_column(Text, nullable=False)
    source_url: Mapped[str] = mapped_column(String(500), nullable=False)
    last_updated: Mapped[str] = mapped_column(String(32), nullable=False)


class Feedback(Base):
    __tablename__ = "feedback"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    scheme_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    rating: Mapped[int] = mapped_column(Integer, nullable=False)
    comment: Mapped[str] = mapped_column(Text, default="", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)

    user: Mapped[Optional[User]] = relationship(back_populates="feedbacks")


class ChatLog(Base):
    __tablename__ = "chat_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    question: Mapped[str] = mapped_column(Text, nullable=False)
    answer: Mapped[str] = mapped_column(Text, nullable=False)
    provider: Mapped[str] = mapped_column(String(32), nullable=False)
    lang: Mapped[str] = mapped_column(String(8), default="hi", nullable=False)
    sources_json: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)

    user: Mapped[Optional[User]] = relationship(back_populates="chat_logs")


def build_engine(db_url: str = DATABASE_URL):
    connect_args = {"check_same_thread": False} if db_url.startswith("sqlite") else {}
    return create_engine(db_url, connect_args=connect_args)


engine = build_engine()
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


def sync_schemes_to_db(db: Session) -> None:
    """Sync verified JSON schemes into the SQLite schemes table."""
    schemes = load_schemes()
    active_ids = {s["id"] for s in schemes}

    for existing in db.scalars(select(SchemeRecord)).all():
        if existing.id not in active_ids:
            db.delete(existing)

    for scheme in schemes:
        record = db.get(SchemeRecord, scheme["id"])
        fields = {
            "name": scheme["name"],
            "category": scheme.get("category", ""),
            "benefits": scheme.get("benefits", ""),
            "rules_json": json.dumps(scheme.get("rules", []), ensure_ascii=False),
            "documents_json": json.dumps(scheme.get("documents", []), ensure_ascii=False),
            "apply_steps_json": json.dumps(scheme.get("apply_steps", []), ensure_ascii=False),
            "source_url": scheme.get("source_url", ""),
            "last_updated": scheme.get("last_updated", ""),
        }
        if record is None:
            db.add(SchemeRecord(id=scheme["id"], **fields))
        else:
            for key, value in fields.items():
                setattr(record, key, value)
    db.commit()


def ensure_default_admin(db: Session) -> None:
    """Seed an admin account if none exists yet."""
    has_admin = db.scalar(select(User.id).where(User.role == "admin"))
    if has_admin is not None:
        return

    admin_email = os.getenv("ADMIN_EMAIL", "admin@schemesetu.in").strip().lower()
    admin_password = os.getenv("ADMIN_PASSWORD", "admin123")
    existing_user = db.scalar(select(User).where(User.email == admin_email))
    if existing_user is not None:
        existing_user.role = "admin"
        db.add(existing_user)
    else:
        pw_hash = bcrypt.hashpw(admin_password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
        db.add(
            User(
                name="SchemeSetu Admin",
                email=admin_email,
                password_hash=pw_hash,
                role="admin",
            )
        )
    db.commit()


def init_db(target_engine=engine, session_factory=SessionLocal) -> None:
    """Create tables if missing, seed schemes, and ensure an admin user exists."""
    Base.metadata.create_all(bind=target_engine)
    with session_factory() as db:
        sync_schemes_to_db(db)
        ensure_default_admin(db)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
