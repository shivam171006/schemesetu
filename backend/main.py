from typing import Literal, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from eligibility import check_all, load_schemes
from rag import answer_question, get_active_provider

app = FastAPI(title="SchemeSetu API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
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


def normalize(profile: Profile) -> dict:
    data = profile.model_dump(exclude_none=True)
    for key, value in data.items():
        if isinstance(value, str):
            data[key] = value.strip().lower()
    return data


@app.get("/")
def home():
    return {"message": "SchemeSetu API chal raha hai"}


@app.get("/schemes")
def get_schemes():
    return load_schemes()


@app.get("/schemes/{scheme_id}")
def get_scheme(scheme_id: str):
    for scheme in load_schemes():
        if scheme["id"] == scheme_id:
            return scheme
    raise HTTPException(status_code=404, detail="Scheme nahi mili")


class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=2000)


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=1000)
    lang: Literal["hi", "en"] = "hi"
    profile: Optional[Profile] = None
    history: list[ChatTurn] = Field(default_factory=list)


@app.post("/check-eligibility")
def check_eligibility(profile: Profile):
    return check_all(normalize(profile))


@app.get("/chat/status")
def chat_status():
    return {
        "provider": get_active_provider(),
        "total_schemes": len(load_schemes()),
    }


@app.post("/chat")
def chat(request: ChatRequest):
    message = request.message.strip()
    if not message:
        raise HTTPException(status_code=422, detail="Message cannot be empty")
    normalized_profile = normalize(request.profile) if request.profile else None
    history = [turn.model_dump() for turn in request.history]
    return answer_question(
        message=message,
        lang=request.lang,
        profile=normalized_profile,
        history=history,
    )