# SchemeSetu

**Government Scheme Eligibility and Recommendation Platform**

SchemeSetu is a bilingual (Hindi + English) web application that helps Indian citizens discover government welfare schemes they qualify for, understand exact eligibility criteria, compare options side by side, print document checklists, and ask questions through a voice-enabled RAG AI assistant.

> **Core Design Principle:** *Deterministic rules decide eligibility; AI only explains.*  
> Eligibility status (`Eligible`, `More Info Needed`, `Not Eligible`) and match percentages are computed strictly from verified JSON rules—never guessed by an LLM.

---

## Team

- **Team Lead:** Shivam Verma
- **Team Members:** Madhu Rathore, Kumkum Nagar, Tarun Malviya, Aniket Verma
- **Guide:** Prof. Abhishek Kumar Dubey
- **Institution:** Sagar Institute of Science, Technology & Engineering (SISTec-E), Bhopal

---

## Key Features

- **30 Verified Government Schemes (`data/schemes.json`):** Covers Central and Madhya Pradesh schemes across 8 categories (`worker`, `farmer`, `women`, `student`, `pension`, `housing`, `health`, `insurance`), each with official source URLs, required documents, apply steps, and `last_updated` metadata.
- **Deterministic Eligibility Engine (`backend/eligibility.py`):** Evaluates 14 profile fields (`age`, `gender`, `state`, `education`, `occupation`, `annual_income`, `category`, `pays_income_tax`, `has_bank_account`, `land_hectares`, `is_unorganised_worker`, `is_epfo_esic_nps_member`, `is_bpl`, `has_disability`) using explicit rule operators (`==`, `!=`, `>=`, `<=`, `>`, `<`, `in`), returning match percentages, passed/failed rules, and missing fields.
- **Quick Voice / Text Auto-Fill (`POST /profile/extract`):** Speak or type a single line in Hindi, Hinglish, or English (e.g., *"I am a 35 year old farmer in MP with 1.5 hectare land and a bank account"*) to auto-fill profile fields via LLM extraction with deterministic regex fallback.
- **Bilingual UI & Voice Accessibility (`frontend/src/useVoiceInput.js`):** Full Hindi / English toggle, browser Speech-to-Text (`hi-IN` / `en-IN` via Web Speech API), and one-tap Text-to-Speech (`SpeechSynthesis`) read-aloud for chatbot replies.
- **Hybrid Multilingual RAG Chatbot & AI Eligibility Coach (`backend/rag.py`):**
  - Combines **ChromaDB** + `paraphrase-multilingual-MiniLM-L12-v2` semantic embeddings with lexical overlap and Reciprocal Rank Fusion (RRF).
  - Supports **Gemini**, **Groq**, or local **Ollama**, with automatic fallback to grounded `retrieval_only` responses.
  - **AI Coach** buttons on scheme cards and detail pages explain why a scheme matched/failed and surface verified eligible alternatives.
- **Compare Mode & Printable PDF Checklist:** Compare up to 3 schemes side-by-side (`CompareModal.jsx`) and print/save a document checklist (`window.print()`).
- **What-If Simulator & Near-Miss Advisor (`WhatIfSimulator.jsx`, `eligibility.py`):** Interactive Age / Income / Land sliders and condition toggles show newly unlocked/lost schemes in real time without overwriting your saved profile, plus **"1 condition away!"** badges on near-miss cards.
- **Document Readiness Tracker & Master Checklist (`DocumentTracker.jsx`):** Privacy-safe `localStorage` tracker aggregates core documents across eligible schemes, marks each eligible card (`Docs Ready` / `X docs pending`), and prints a combined **Master Document Checklist**.
- **Scam Link & Fake Message Checker (`backend/scam_checker.py`, `POST /check-scam`):** Deterministically inspects pasted URLs and Hindi/Hinglish/English WhatsApp/SMS messages against verified `data/schemes.json` domains and `.gov.in` / `.nic.in` portals, flagging lookalikes, shorteners, raw IPs, punycode, OTP/fee/APK scams, and viral forward pressure.
- **Browse All Schemes, Search, Category Filters & WhatsApp Share (`BrowseSchemes.jsx`, `App.jsx`):** Explore all 30 Central & MP schemes without filling the form, filter results by search keyword or category, and share/copy a clean Hindi or English summary on WhatsApp (`wa.me`).
- **PWA Installable Shell (`manifest.json`, `sw.js`):** Mobile installable web app shell with custom SchemeSetu SVG icon (skips `/api` caching).
- **In-Memory API Rate Limiting (`backend/rate_limit.py`):** Zero-dependency per-IP sliding-window protection on `/login`, `/register`, `/chat`, `/profile/extract`, and `/check-scam`.
- **Citizen Accounts, Chat History & Feedback:** SQLite + SQLAlchemy persistence with `bcrypt` password hashing, 7-day HS256 JWT authentication, saved citizen profiles, persistent chat logs, and 5-star scheme reviews.
- **Role-Based Admin Dashboard (`/admin`):** Live statistics, category breakdown bar chart, user directory, recent feedback/chats, and validated scheme CRUD (`POST`/`PUT`/`DELETE /admin/schemes`).
- **Privacy First:** Never asks for or stores Aadhaar numbers or bank account numbers.

---

## System Architecture

```text
Citizen / Admin (Browser + Web Speech Voice I/O)
        │
        ▼
React 19 + Vite + Tailwind CSS v4 (Hindi / English UI)
        │  (/api proxy -> FastAPI)
        ▼
FastAPI Backend (Python · JWT + RBAC · Pydantic)
   ├── Deterministic Rule Engine (14 citizen fields)
   ├── Scheme Catalog (30 verified schemes in data/schemes.json)
   ├── SQLite + SQLAlchemy (users, schemes, chat_logs, feedback)
   └── Hybrid RAG + Multi-LLM (ChromaDB + MiniLM-L12-v2 + Gemini / Groq / Ollama)
```

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, Vite, Tailwind CSS v4, Web Speech API (STT & TTS) |
| **Backend** | Python, FastAPI, Uvicorn, Pydantic v2 |
| **Database & Auth** | SQLite, SQLAlchemy, `bcrypt`, HS256 JWT |
| **AI & Retrieval** | ChromaDB, `sentence-transformers` (`paraphrase-multilingual-MiniLM-L12-v2`), Gemini / Groq / Ollama |
| **Testing & Eval** | `pytest`, `validate_schemes.py`, 50-profile + 50-query evaluation suite (`eval/run_eval.py`) |

---

## Project Structure

```text
schemesetu/
├── backend/
│   ├── auth.py               # bcrypt hashing, HS256 JWT tokens, RBAC dependencies
│   ├── database.py           # SQLAlchemy models (User, SchemeRecord, Feedback, ChatLog)
│   ├── eligibility.py        # Deterministic rule evaluation engine
│   ├── main.py               # FastAPI endpoints (auth, schemes, eligibility, extract, chat, admin)
│   ├── rag.py                # Hybrid ChromaDB + lexical RRF retriever, LLM router & profile extractor
│   ├── rate_limit.py         # Per-IP sliding-window rate limiter
│   ├── scam_checker.py       # Deterministic URL & message phishing/scam detector
│   ├── validate_schemes.py   # JSON schema & rule validator for data/schemes.json
│   ├── requirements.txt      # Python dependencies
│   ├── .env.example          # Environment variable template
│   └── test_*.py             # Automated pytest suite (30 test cases)
├── data/
│   └── schemes.json          # 30 verified Central + MP welfare schemes
├── frontend/
│   ├── src/
│   │   ├── components/       # ProfileForm, SchemeCard, SchemeDetail, CompareModal, ChatWidget, AuthModal, AdminDashboard
│   │   ├── App.jsx           # Main citizen & admin views
│   │   ├── api.js            # Backend REST client
│   │   ├── i18n.js           # Hindi & English translations
│   │   ├── LanguageContext.jsx
│   │   └── useVoiceInput.js  # Browser SpeechRecognition hook
│   ├── package.json
│   └── vite.config.js        # Dev server + /api proxy to 127.0.0.1:8000
├── eval/
│   └── run_eval.py           # 50 citizen profiles + 50 multilingual RAG query benchmark
└── docs/
    ├── SchemeSetu_Presentation.pptx
    └── eval_report.md
```

---

## Setup & Running Locally

### 1. Backend (FastAPI)

```bash
cd backend
python -m venv venv
# Windows PowerShell:
.\venv\Scripts\Activate.ps1
# Linux/macOS:
# source venv/bin/activate

pip install -r requirements.txt
copy .env.example .env   # Optional: add GEMINI_API_KEY or GROQ_API_KEY
uvicorn main:app --reload --port 8000
```

> On startup, `init_db()` creates `schemesetu.db`, syncs `data/schemes.json`, and seeds a default admin user from `ADMIN_EMAIL` / `ADMIN_PASSWORD` (defaults in `.env.example`: `admin@schemesetu.in` / `admin123`). Without an LLM key, the chatbot automatically runs in `retrieval_only` mode and `/profile/extract` uses deterministic heuristic extraction.

### 2. Frontend (React + Vite)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api/*` requests to `http://127.0.0.1:8000`.

---

## Main API Endpoints

- `GET /schemes` & `GET /schemes/{scheme_id}` — List all schemes or fetch full scheme details.
- `POST /check-eligibility` — Evaluate a citizen profile deterministically across all 30 schemes (includes `near_miss` flag).
- `POST /profile/extract` — Extract structured profile fields from natural Hindi/Hinglish/English text.
- `POST /check-scam` — Analyze URLs or Hindi/Hinglish/English messages for government-scheme phishing and scam risks.
- `POST /chat`, `GET /chat/status`, `GET /chat/history` — Grounded RAG chatbot and saved user chat logs.
- `POST /register`, `POST /login`, `GET /me`, `PUT /me/profile`, `DELETE /me` — Authentication, saved profile management, and permanent account deletion.
- `POST /feedback`, `GET /feedback` — Scheme ratings and reviews.
- `GET /admin/stats`, `POST /admin/schemes`, `PUT /admin/schemes/{scheme_id}`, `DELETE /admin/schemes/{scheme_id}` — Admin analytics and validated scheme CRUD.

---

## Validation, Testing & Evaluation

### Commands

```bash
# Validate scheme JSON schema and rule syntax
cd backend
python validate_schemes.py

# Run backend tests (30 test cases)
python -m pytest -p no:cacheprovider -v

# Run 50-profile eligibility + 50-query RAG benchmark
cd ..
python eval/run_eval.py
```

### Benchmark Results (`docs/eval_report.md`)

- **Deterministic Eligibility Engine (50 Citizen Profiles):** **100.0%** accuracy (`264 / 264` rule/status assertions passed in `25.8 ms`).
- **Multilingual RAG Retriever (50 Queries — Hindi, Hinglish, English):**
  - **Top-3 Recall (Hit@3):** `49 / 50` (**98.0%**) — English `100.0%` (`16/16`), Hinglish `100.0%` (`17/17`), Hindi `94.1%` (`16/17`).
  - **Top-1 Accuracy (Hit@1):** `42 / 50` (**84.0%**), **MRR@3:** `0.907`, **Avg Retrieval Latency:** `37.6 ms / query`.

---

## Presentation

- Updated slide deck: [docs/SchemeSetu_Presentation.pptx](docs/SchemeSetu_Presentation.pptx)

---

## Deployment (Vercel + Render)

- **Backend (Render Web Service — Free Tier):**
  - Uses [render.yaml](render.yaml) and lightweight [backend/requirements-prod.txt](backend/requirements-prod.txt) (omits `chromadb` / `sentence-transformers` so it fits within 512 MB RAM using lexical + alias hybrid RAG + LLM).
  - Keep **Root Directory** at the repo root (so `../data/schemes.json` resolves properly).
  - Set env vars: `CORS_ORIGINS` (your Vercel URL, no trailing slash), `ADMIN_PASSWORD`, and optional `GEMINI_API_KEY` or `GROQ_API_KEY`.
  - Note: SQLite resets on free-tier restarts/redeploys; attach PostgreSQL (`DATABASE_URL`) for durable production storage.
- **Frontend (Vercel):**
  - Set **Root Directory** to `frontend` (uses [frontend/vercel.json](frontend/vercel.json)).
  - Set env var `VITE_API_URL` to your Render backend URL (e.g., `https://schemesetu-api.onrender.com`).
- **Google Play Store (TWA via PWABuilder):**
  - Ready-to-use icons (`frontend/public/icons/`), feature graphic, Privacy Policy & Account Deletion page (`/#/privacy`), non-government disclaimer, `assetlinks.json.example`, and complete Play Console answers are in [docs/playstore/PLAYSTORE_CHECKLIST.md](docs/playstore/PLAYSTORE_CHECKLIST.md).
