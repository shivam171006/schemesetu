import hashlib
import json
import logging
import os
import re
from pathlib import Path
from typing import Any, Optional

import httpx
from dotenv import load_dotenv

try:
    import truststore

    truststore.inject_into_ssl()
except ImportError:
    pass

from eligibility import check_scheme, load_schemes

logger = logging.getLogger(__name__)

BACKEND_DIR = Path(__file__).resolve().parent
CHROMA_DIR = BACKEND_DIR / "chroma_db"
COLLECTION_NAME = "schemesetu_schemes"
EMBEDDING_MODEL_NAME = "paraphrase-multilingual-MiniLM-L12-v2"

load_dotenv(BACKEND_DIR / ".env")

CATEGORY_ALIASES = {
    "farmer": "farmer kisan krishi kheti किसान खेती कृषि",
    "insurance": "insurance bima suraksha jeevan cover बीमा सुरक्षा",
    "pension": "pension retirement budhapa maandan पेंशन बुढ़ापा मानधन",
    "women": "women mahila behna beti ladli महिला बहन बेटी लाड़ली",
    "worker": "worker labour shramik mazdoor unorganised श्रमिक मजदूर कामगार असंगठित",
    "student": "student scholarship vidyarthi padhai छात्र विद्यार्थी छात्रवृत्ति",
    "health": "health swasthya ilaj hospital ayushman स्वास्थ्य इलाज",
    "housing": "housing awas ghar makan आवास घर मकान",
}

SCHEME_ALIASES = {
    "pm-kisan": "pm kisan samman nidhi kisan yojana पीएम किसान सम्मान निधि",
    "mp-cm-kisan-kalyan": "cm kisan kalyan madhya pradesh मुख्यमंत्री किसान कल्याण योजना",
    "atal-pension-yojana": "apy atal pension yojana अटल पेंशन योजना",
    "ignoaps-pension": "ignoaps old age pension vridhavastha वृद्धावस्था पेंशन",
    "igndps-disability": "igndps disability pension divyang दिव्यांग पेंशन",
    "ladli-behna": "ladli behna yojana mp madhya pradesh mahila लाड़ली बहना योजना मध्य प्रदेश",
    "mp-ladli-laxmi": "ladli laxmi yojana mp girl child लाड़ली लक्ष्मी योजना",
    "pmjjby": "pmjjby jeevan jyoti bima life insurance 436 जीवन ज्योति बीमा",
    "pmsby": "pmsby suraksha bima accidental insurance 20 durghatna सुरक्षा बीमा दुर्घटना",
    "pm-sym": "pm sym shram yogi maandhan labour asangathit mazdooron pension श्रम योगी मानधन",
    "pm-kmy": "pm kmy kisan maandhan farmer pension किसान मानधन",
    "pm-fasal-bima": "pmfby fasal bima crop insurance फसल बीमा",
    "kisan-credit-card": "kcc kisan credit card loan किसान क्रेडिट कार्ड ऋण",
    "pm-ujjwala": "pmuy ujjwala gas cylinder lpg उज्ज्वला योजना गैस",
    "pm-matru-vandana": "pmmvy matru vandana pregnant mother मातृ वंदना गर्भवती",
    "sukanya-samriddhi": "ssy sukanya samriddhi girl savings सुकन्या समृद्धि",
    "mp-sambal": "sambal yojana mp worker labour संबल योजना मजदूर",
    "e-shram": "eshram e-shram card unorganised worker ई-श्रम कार्ड",
    "pm-vishwakarma": "vishwakarma artisan craftspeople toolkit विश्वकर्मा योजना",
    "pm-mudra": "mudra loan business shishu kishore tarun मुद्रा लोन ऋण",
    "pmkvy": "pmkvy kaushal vikas skill training कौशल विकास",
    "mp-mmvy": "mmvy medhavi vidyarthi scholarship मेधावी विद्यार्थी छात्रवृत्ति",
    "mp-gaon-ki-beti": "gaon ki beti rural girl scholarship गाँव की बेटी",
    "mp-pratibha-kiran": "pratibha kiran urban bpl girl scholarship प्रतिभा किरण",
    "mp-post-matric-sc": "mptaas post matric scholarship sc छात्रवृत्ति",
    "ayushman-bharat-pmjay": "ayushman bharat pmjay health hospital card आयुष्मान भारत इलाज",
    "ayushman-senior-70": "ayushman vaya vandana 70 senior citizen स्वास्थ्य बीमा बुजुर्ग",
    "pmay-gramin": "pmayg awas yojana gramin gaon rural house आवास योजना ग्रामीण",
    "pmay-urban": "pmayu awas yojana urban shahar shahri ews lig house आवास योजना शहरी",
    "pm-surya-ghar": "surya ghar muft bijli solar rooftop subsidy सूर्य घर मुफ्त बिजली सोलर",
}


def _tokenize(text: str) -> set[str]:
    """Extract lowercase alphanumeric/Devanagari tokens (preserving formatted numbers like 3,000)."""
    cleaned = re.sub(r"(?<=\d),(?=\d)", "", text.lower())
    return set(re.findall(r"[\w\u0900-\u097F]+", cleaned))


def _schemes_fingerprint(schemes: list[dict]) -> str:
    payload = json.dumps(schemes, sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()[:16]


def build_scheme_document(scheme: dict) -> str:
    """Format a scheme dictionary into a multilingual searchable document."""
    sid = scheme["id"]
    category = scheme.get("category", "")
    rules_text = "; ".join(
        f"{r['label']} ({r['field']} {r['op']} {r['value']})"
        for r in scheme.get("rules", [])
    )
    docs_text = ", ".join(scheme.get("documents", []))
    steps_text = " -> ".join(scheme.get("apply_steps", []))
    aliases = " ".join(
        part for part in [CATEGORY_ALIASES.get(category, ""), SCHEME_ALIASES.get(sid, "")] if part
    )

    return (
        f"Scheme Name: {scheme['name']} (ID: {sid})\n"
        f"Category: {category}\n"
        f"Benefits: {scheme.get('benefits', '')}\n"
        f"Eligibility Rules: {rules_text}\n"
        f"Required Documents: {docs_text}\n"
        f"Apply Steps: {steps_text}\n"
        f"Official Source: {scheme.get('source_url', '')}\n"
        f"Last Updated: {scheme.get('last_updated', '')}\n"
        f"Keywords: {aliases}"
    )


class SchemeRetriever:
    """Hybrid ChromaDB + multilingual embedding retriever with lexical fallback."""

    def __init__(self, chroma_dir: Path = CHROMA_DIR, use_embeddings: bool = True):
        self.chroma_dir = chroma_dir
        self.use_embeddings = use_embeddings
        self._client = None
        self._collection = None
        self._embedder = None
        self._embedding_failed = False
        self._indexed_hash: Optional[str] = None

    def _get_embedder(self):
        if not self.use_embeddings or self._embedding_failed:
            return None
        if self._embedder is None:
            try:
                from sentence_transformers import SentenceTransformer

                self._embedder = SentenceTransformer(EMBEDDING_MODEL_NAME)
            except Exception:
                self._embedding_failed = True
                return None
        return self._embedder

    def _ensure_chroma_index(self, schemes: list[dict]) -> bool:
        embedder = self._get_embedder()
        if embedder is None:
            return False

        current_hash = _schemes_fingerprint(schemes)
        if self._collection is not None and self._indexed_hash == current_hash:
            return True

        try:
            import chromadb

            self.chroma_dir.mkdir(parents=True, exist_ok=True)
            self._client = chromadb.PersistentClient(path=str(self.chroma_dir))
            existing = None
            try:
                existing = self._client.get_collection(name=COLLECTION_NAME)
            except Exception:
                existing = None

            if (
                existing is not None
                and existing.metadata
                and existing.metadata.get("schemes_hash") == current_hash
                and existing.count() == len(schemes)
            ):
                self._collection = existing
                self._indexed_hash = current_hash
                return True

            if existing is not None:
                self._client.delete_collection(name=COLLECTION_NAME)

            collection = self._client.create_collection(
                name=COLLECTION_NAME,
                metadata={"schemes_hash": current_hash, "hnsw:space": "cosine"},
            )

            docs = [build_scheme_document(s) for s in schemes]
            ids = [s["id"] for s in schemes]
            metadatas = [
                {
                    "id": s["id"],
                    "name": s["name"],
                    "category": s.get("category", ""),
                    "source_url": s.get("source_url", ""),
                }
                for s in schemes
            ]
            embeddings = embedder.encode(docs, normalize_embeddings=True).tolist()
            collection.add(ids=ids, documents=docs, metadatas=metadatas, embeddings=embeddings)

            self._collection = collection
            self._indexed_hash = current_hash
            return True
        except Exception:
            self._embedding_failed = True
            return False

    def _lexical_scored(self, query: str, schemes: list[dict]) -> list[tuple[int, dict]]:
        query_lower = query.lower()
        query_tokens = _tokenize(query)
        scored = []

        for scheme in schemes:
            doc = build_scheme_document(scheme)
            doc_tokens = _tokenize(doc)
            name_tokens = _tokenize(scheme["name"])
            sid_low = scheme["id"].lower()
            sid_space = sid_low.replace("-", " ")
            alias_tokens = _tokenize(SCHEME_ALIASES.get(sid_low, ""))

            overlap = len(query_tokens & doc_tokens)
            name_overlap = len(query_tokens & name_tokens) * 2
            alias_overlap = len(query_tokens & alias_tokens) * 2
            phrase_bonus = 8 if (sid_low in query_lower or sid_space in query_lower) else 0
            if scheme["name"].lower() in query_lower:
                phrase_bonus += 10
            score = overlap + name_overlap + alias_overlap + phrase_bonus
            scored.append((score, scheme))

        scored.sort(key=lambda item: item[0], reverse=True)
        return scored

    def _lexical_rank(self, query: str, schemes: list[dict], top_k: int) -> list[dict]:
        scored = self._lexical_scored(query, schemes)
        positive = [s for score, s in scored if score > 0][:top_k]
        return positive if positive else [s for _, s in scored[:top_k]]

    def retrieve(self, query: str, top_k: int = 3) -> list[dict]:
        """Return the most relevant schemes using Hybrid RRF (ChromaDB + Lexical)."""
        schemes = load_schemes()
        if not schemes:
            return []

        top_k = max(1, min(top_k, len(schemes)))
        scheme_by_id = {s["id"]: s for s in schemes}
        lexical_scored = self._lexical_scored(query, schemes)
        lexical_positive = [s for score, s in lexical_scored if score > 0]

        if self._ensure_chroma_index(schemes):
            try:
                query_emb = self._embedder.encode([query], normalize_embeddings=True).tolist()
                n_candidates = min(len(schemes), max(top_k * 4, 10))
                res = self._collection.query(query_embeddings=query_emb, n_results=n_candidates)
                hit_ids = res.get("ids", [[]])[0]

                rrf_scores: dict[str, float] = {}
                for rank, sid in enumerate(hit_ids, start=1):
                    if sid in scheme_by_id:
                        rrf_scores[sid] = rrf_scores.get(sid, 0.0) + 1.0 / (10 + rank)

                for rank, scheme in enumerate(lexical_positive[:n_candidates], start=1):
                    sid = scheme["id"]
                    rrf_scores[sid] = rrf_scores.get(sid, 0.0) + 1.4 / (10 + rank)

                q_low = query.lower()
                for sid in list(rrf_scores.keys()):
                    if sid in q_low or sid.replace("-", " ") in q_low:
                        rrf_scores[sid] += 0.5

                ranked_ids = sorted(rrf_scores, key=lambda sid: rrf_scores[sid], reverse=True)
                hits = [scheme_by_id[sid] for sid in ranked_ids[:top_k]]
                if hits:
                    return hits
            except Exception:
                pass

        return lexical_positive[:top_k] if lexical_positive else [s for _, s in lexical_scored[:top_k]]


_retriever = SchemeRetriever()


def get_active_provider() -> str:
    """Return configured LLM provider name or 'retrieval_only'."""
    load_dotenv(BACKEND_DIR / ".env", override=False)
    preferred = os.getenv("LLM_PROVIDER", "auto").strip().lower()
    has_gemini = bool(os.getenv("GEMINI_API_KEY", "").strip())
    has_groq = bool(os.getenv("GROQ_API_KEY", "").strip())
    has_ollama = bool(os.getenv("OLLAMA_MODEL", "").strip())

    if preferred == "gemini" and has_gemini:
        return "gemini"
    if preferred == "groq" and has_groq:
        return "groq"
    if preferred == "ollama" and has_ollama:
        return "ollama"
    if preferred == "auto":
        if has_gemini:
            return "gemini"
        if has_groq:
            return "groq"
        if has_ollama:
            return "ollama"
    return "retrieval_only"


def _build_context(schemes: list[dict], profile: Optional[dict]) -> tuple[str, list[dict]]:
    blocks = []
    sources = []

    for scheme in schemes:
        doc = build_scheme_document(scheme)
        source_entry = {
            "id": scheme["id"],
            "name": scheme["name"],
            "category": scheme.get("category", ""),
            "source_url": scheme.get("source_url", ""),
        }

        if profile:
            eval_res = check_scheme(scheme, profile)
            source_entry["status"] = eval_res["status"]
            source_entry["match_percent"] = eval_res["match_percent"]
            doc += (
                f"\nUser Deterministic Eligibility Check:\n"
                f"- Status: {eval_res['status']} ({eval_res['match_percent']}% match)\n"
                f"- Passed rules: {', '.join(eval_res['passed_rules']) or 'None'}\n"
                f"- Failed rules: {', '.join(eval_res['failed_rules']) or 'None'}\n"
                f"- Missing fields: {', '.join(eval_res['missing_fields']) or 'None'}\n"
            )

        blocks.append(doc)
        sources.append(source_entry)

    return "\n\n---\n\n".join(blocks), sources


def _system_prompt(lang: str) -> str:
    lang_rule = (
        "Reply in simple, clear Hindi (Devanagari script). Keep official scheme names and acronyms clear."
        if lang == "hi"
        else "Reply in simple, clear English."
    )
    return (
        "You are SchemeSetu AI, a helpful Indian government scheme assistant.\n"
        f"{lang_rule}\n"
        "Strict rules:\n"
        "1. Answer ONLY from the provided VERIFIED SCHEME CONTEXT below. Do not invent schemes, amounts, or rules.\n"
        "2. If 'User Deterministic Eligibility Check' is present for a scheme, state that exact status and the passed/failed/missing points. Never override or guess eligibility.\n"
        "3. Always mention required documents, apply steps, or official source URL when relevant.\n"
        "4. If the answer is not in the context, clearly say so and suggest checking the official portal or adding more scheme details.\n"
        "5. Keep the response concise and easy to read with bullet points."
    )


def _call_gemini(prompt: str, system: str, history: list[dict]) -> str:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    model = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip() or "gemini-3.5-flash-lite"
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"

    contents = []
    for turn in history[-6:]:
        role = "user" if turn.get("role") == "user" else "model"
        contents.append({"role": role, "parts": [{"text": turn.get("content", "")}]})
    contents.append({"role": "user", "parts": [{"text": prompt}]})

    payload = {
        "system_instruction": {"parts": [{"text": system}]},
        "contents": contents,
        "generationConfig": {"temperature": 0.2, "maxOutputTokens": 700},
    }
    resp = httpx.post(url, params={"key": api_key}, json=payload, timeout=30.0)
    resp.raise_for_status()
    data = resp.json()
    return data["candidates"][0]["content"]["parts"][0]["text"].strip()


def _call_groq(prompt: str, system: str, history: list[dict]) -> str:
    api_key = os.getenv("GROQ_API_KEY", "").strip()
    model = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile").strip() or "llama-3.3-70b-versatile"
    url = "https://api.groq.com/openai/v1/chat/completions"

    messages = [{"role": "system", "content": system}]
    for turn in history[-6:]:
        role = "user" if turn.get("role") == "user" else "assistant"
        messages.append({"role": role, "content": turn.get("content", "")})
    messages.append({"role": "user", "content": prompt})

    headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}
    payload = {"model": model, "messages": messages, "temperature": 0.2, "max_tokens": 700}
    resp = httpx.post(url, headers=headers, json=payload, timeout=30.0)
    resp.raise_for_status()
    return resp.json()["choices"][0]["message"]["content"].strip()


def _call_ollama(prompt: str, system: str, history: list[dict]) -> str:
    base_url = os.getenv("OLLAMA_URL", "http://localhost:11434").rstrip("/")
    model = os.getenv("OLLAMA_MODEL", "").strip()
    messages = [{"role": "system", "content": system}]
    for turn in history[-6:]:
        role = "user" if turn.get("role") == "user" else "assistant"
        messages.append({"role": role, "content": turn.get("content", "")})
    messages.append({"role": "user", "content": prompt})

    resp = httpx.post(
        f"{base_url}/api/chat",
        json={"model": model, "messages": messages, "stream": False},
        timeout=45.0,
    )
    resp.raise_for_status()
    return resp.json()["message"]["content"].strip()


def _format_retrieval_fallback(
    schemes: list[dict],
    profile: Optional[dict],
    lang: str,
    note: Optional[str] = None,
) -> str:
    status_labels_hi = {
        "eligible": "पात्र (Eligible)",
        "more_info_required": "और जानकारी चाहिए",
        "not_eligible": "पात्र नहीं",
    }
    status_labels_en = {
        "eligible": "Eligible",
        "more_info_required": "More info needed",
        "not_eligible": "Not eligible",
    }

    lines = []
    if note:
        lines.append(note)
        lines.append("")

    header = (
        "आपके सवाल से जुड़ी प्रमुख सरकारी योजनाएँ:"
        if lang == "hi"
        else "Most relevant government schemes for your question:"
    )
    lines.append(header)

    for s in schemes:
        lines.append(f"\n**{s['name']}**")
        if lang == "hi":
            lines.append(f"• लाभ: {s.get('benefits', '')}")
            if profile:
                ev = check_scheme(s, profile)
                lines.append(f"• आपकी स्थिति: {status_labels_hi[ev['status']]} ({ev['match_percent']}%)")
                if ev["failed_rules"]:
                    lines.append(f"• कारण: {'; '.join(ev['failed_rules'])}")
            lines.append(f"• ज़रूरी दस्तावेज़: {', '.join(s.get('documents', []))}")
            if s.get("apply_steps"):
                lines.append(f"• आवेदन: {' → '.join(s['apply_steps'])}")
            lines.append(f"• आधिकारिक लिंक: {s.get('source_url', '')}")
        else:
            lines.append(f"• Benefits: {s.get('benefits', '')}")
            if profile:
                ev = check_scheme(s, profile)
                lines.append(f"• Your status: {status_labels_en[ev['status']]} ({ev['match_percent']}%)")
                if ev["failed_rules"]:
                    lines.append(f"• Failed rules: {'; '.join(ev['failed_rules'])}")
            lines.append(f"• Documents: {', '.join(s.get('documents', []))}")
            if s.get("apply_steps"):
                lines.append(f"• How to apply: {' -> '.join(s['apply_steps'])}")
            lines.append(f"• Official source: {s.get('source_url', '')}")

    if not note:
        footer = (
            "\n_(नोट: अभी retrieval-only मोड चल रहा है। Conversational AI जवाब के लिए `backend/.env` में `GEMINI_API_KEY` या `GROQ_API_KEY` जोड़ें।)_"
            if lang == "hi"
            else "\n_(Note: Running in retrieval-only mode. Add `GEMINI_API_KEY` or `GROQ_API_KEY` in `backend/.env` for full conversational AI answers.)_"
        )
        lines.append(footer)

    return "\n".join(lines).strip()


def answer_question(
    message: str,
    lang: str = "hi",
    profile: Optional[dict[str, Any]] = None,
    history: Optional[list[dict[str, str]]] = None,
    retriever: Optional[SchemeRetriever] = None,
) -> dict[str, Any]:
    """Retrieve matching schemes and generate a grounded answer."""
    active_retriever = retriever or _retriever
    schemes = active_retriever.retrieve(message, top_k=3)
    context_text, sources = _build_context(schemes, profile)

    if not schemes:
        empty_msg = (
            "अभी कोई योजना डेटा उपलब्ध नहीं है।"
            if lang == "hi"
            else "No scheme data is currently available."
        )
        return {"answer": empty_msg, "provider": "retrieval_only", "sources": []}

    provider = get_active_provider()
    history_list = history or []
    user_prompt = (
        f"VERIFIED SCHEME CONTEXT:\n{context_text}\n\n"
        f"USER QUESTION:\n{message}"
    )
    system = _system_prompt(lang)

    if provider != "retrieval_only":
        try:
            if provider == "gemini":
                answer = _call_gemini(user_prompt, system, history_list)
            elif provider == "groq":
                answer = _call_groq(user_prompt, system, history_list)
            else:
                answer = _call_ollama(user_prompt, system, history_list)
            return {"answer": answer, "provider": provider, "sources": sources}
        except Exception as exc:
            logger.warning("LLM provider %s failed: %s", provider, exc)
            note = (
                f"AI provider ({provider}) से कनेक्ट नहीं हो पाया, इसलिए सत्यापित योजना डेटा से जवाब दिखाया जा रहा है।"
                if lang == "hi"
                else f"Could not reach {provider} API ({type(exc).__name__}), showing verified scheme data instead."
            )
            return {
                "answer": _format_retrieval_fallback(schemes, profile, lang, note=note),
                "provider": "retrieval_only",
                "sources": sources,
            }

    return {
        "answer": _format_retrieval_fallback(schemes, profile, lang),
        "provider": "retrieval_only",
        "sources": sources,
    }
