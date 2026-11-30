from typing import Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from eligibility import check_all, load_schemes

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


@app.post("/check-eligibility")
def check_eligibility(profile: Profile):
    return check_all(normalize(profile))