from unittest.mock import patch

from fastapi.testclient import TestClient

import main
import rag
from rag import SchemeRetriever, answer_question


def test_lexical_retriever_matches_hindi_and_english_queries():
    retriever = SchemeRetriever(use_embeddings=False)

    farmer_hits = retriever.retrieve("किसान के लिए कौन सी योजना है?", top_k=2)
    assert any(s["id"] in {"pm-kisan", "pm-kmy"} for s in farmer_hits)

    women_hits = retriever.retrieve("Ladli Behna Madhya Pradesh mahila", top_k=2)
    assert women_hits[0]["id"] == "ladli-behna"

    insurance_hits = retriever.retrieve("PMJJBY life insurance premium", top_k=2)
    assert insurance_hits[0]["id"] == "pmjjby"


def test_answer_question_retrieval_fallback_includes_deterministic_status(monkeypatch):
    monkeypatch.setattr(rag, "load_dotenv", lambda *args, **kwargs: False)
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("GROQ_API_KEY", "")
    monkeypatch.setenv("OLLAMA_MODEL", "")

    retriever = SchemeRetriever(use_embeddings=False)
    profile = {"occupation": "farmer", "pays_income_tax": False, "has_bank_account": True}

    result = answer_question(
        message="PM-KISAN ke fayde aur documents batao",
        lang="hi",
        profile=profile,
        retriever=retriever,
    )

    assert result["provider"] == "retrieval_only"
    assert "PM-KISAN" in result["answer"]
    assert "पात्र (Eligible)" in result["answer"]
    assert result["sources"][0]["id"] == "pm-kisan"
    assert result["sources"][0]["status"] == "eligible"


def test_answer_question_uses_gemini_when_key_configured(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    monkeypatch.setenv("LLM_PROVIDER", "gemini")

    retriever = SchemeRetriever(use_embeddings=False)

    with patch("rag._call_gemini", return_value="PM-KISAN provides Rs 6000/year.") as mock_gemini:
        result = answer_question(
            message="What is PM-KISAN?",
            lang="en",
            profile={"occupation": "farmer", "pays_income_tax": True},
            history=[{"role": "user", "content": "Hi"}],
            retriever=retriever,
        )

    assert result["provider"] == "gemini"
    assert result["answer"] == "PM-KISAN provides Rs 6000/year."
    assert mock_gemini.called
    called_prompt = mock_gemini.call_args[0][0]
    assert "not_eligible" in called_prompt


def test_answer_question_falls_back_when_llm_fails(monkeypatch):
    monkeypatch.setattr(rag, "load_dotenv", lambda *args, **kwargs: False)
    monkeypatch.setenv("GROQ_API_KEY", "bad-key")
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("LLM_PROVIDER", "groq")

    retriever = SchemeRetriever(use_embeddings=False)

    with patch("rag._call_groq", side_effect=RuntimeError("API down")):
        result = answer_question(
            message="Atal Pension Yojana eligibility",
            lang="en",
            retriever=retriever,
        )

    assert result["provider"] == "retrieval_only"
    assert "Atal Pension Yojana" in result["answer"]


def test_chat_endpoints_via_fastapi_client(tmp_path, monkeypatch):
    from sqlalchemy.orm import sessionmaker
    import database

    db_file = tmp_path / "test_rag.db"
    test_engine = database.build_engine(f"sqlite:///{db_file.as_posix()}")
    TestSession = sessionmaker(bind=test_engine, autoflush=False, autocommit=False)
    database.init_db(target_engine=test_engine, session_factory=TestSession)

    def override_get_db():
        db = TestSession()
        try:
            yield db
        finally:
            db.close()

    monkeypatch.setattr(main, "init_db", lambda: database.init_db(test_engine, TestSession))
    monkeypatch.setattr(rag, "load_dotenv", lambda *args, **kwargs: False)
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("GROQ_API_KEY", "")
    monkeypatch.setenv("OLLAMA_MODEL", "")
    monkeypatch.setattr(rag, "_retriever", SchemeRetriever(use_embeddings=False))
    main.app.dependency_overrides[database.get_db] = override_get_db

    with TestClient(main.app) as client:
        status_resp = client.get("/chat/status")
        assert status_resp.status_code == 200
        assert status_resp.json()["total_schemes"] >= 7

        chat_resp = client.post(
            "/chat",
            json={
                "message": "Tell me about PMSBY accidental insurance",
                "lang": "en",
                "profile": {"age": 25, "has_bank_account": True},
            },
        )
        assert chat_resp.status_code == 200
        body = chat_resp.json()
        assert body["sources"][0]["id"] == "pmsby"
        assert body["sources"][0]["status"] == "eligible"

        empty_resp = client.post("/chat", json={"message": "   ", "lang": "en"})
        assert empty_resp.status_code == 422

        ext_resp = client.post(
            "/profile/extract",
            json={
                "text": "Mera naam Ramesh hai, umar 35 saal, MP ka kisan hu, 1.5 hectare zameen hai, bank account hai aur tax nahi bharta"
            },
        )
        assert ext_resp.status_code == 200
        ext = ext_resp.json()["profile"]
        assert ext["name"] == "Ramesh"
        assert ext["age"] == 35
        assert ext["state"] == "Madhya Pradesh"
        assert ext["occupation"] == "farmer"
        assert ext["land_hectares"] == 1.5
        assert ext["has_bank_account"] is True
        assert ext["pays_income_tax"] is False

        blank_ext = client.post("/profile/extract", json={"text": "   "})
        assert blank_ext.status_code == 422

    main.app.dependency_overrides.clear()
    test_engine.dispose()


def test_extract_profile_hindi_and_mocked_llm_sanitization(monkeypatch):
    monkeypatch.setattr(rag, "load_dotenv", lambda *args, **kwargs: False)
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("GROQ_API_KEY", "")
    monkeypatch.setenv("OLLAMA_MODEL", "")

    hi_res = rag.extract_profile_from_text(
        "मैं मध्य प्रदेश की 28 साल की महिला हूँ, सालाना आय 1.5 लाख है, BPL परिवार से हूँ"
    )
    assert hi_res["provider"] == "heuristic"
    assert hi_res["profile"]["state"] == "Madhya Pradesh"
    assert hi_res["profile"]["gender"] == "female"
    assert hi_res["profile"]["age"] == 28
    assert hi_res["profile"]["annual_income"] == 150000
    assert hi_res["profile"]["is_bpl"] is True

    monkeypatch.setenv("GEMINI_API_KEY", "fake-key")
    monkeypatch.setenv("LLM_PROVIDER", "gemini")
    with patch(
        "rag._call_gemini",
        return_value='```json\n{"age": 22, "occupation": "student", "category": "sc", "gender": "invalid_val"}\n```',
    ):
        llm_res = rag.extract_profile_from_text("I am a 22 year old SC student in MP")
    assert llm_res["provider"] == "gemini"
    assert llm_res["profile"]["age"] == 22
    assert llm_res["profile"]["occupation"] == "student"
    assert llm_res["profile"]["category"] == "sc"
    assert "gender" not in llm_res["profile"]


def test_rag_context_includes_verified_eligible_alternatives(monkeypatch):
    monkeypatch.setattr(rag, "load_dotenv", lambda *args, **kwargs: False)
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    monkeypatch.setenv("LLM_PROVIDER", "gemini")
    retriever = SchemeRetriever(use_embeddings=False)

    with patch("rag._call_gemini", return_value="Check PM-KISAN instead.") as mock_gem:
        answer_question(
            message="Why am I not eligible for Ladli Behna?",
            lang="en",
            profile={
                "gender": "male",
                "occupation": "farmer",
                "pays_income_tax": False,
                "has_bank_account": True,
            },
            retriever=retriever,
        )

    prompt_sent = mock_gem.call_args[0][0]
    assert "USER'S VERIFIED ELIGIBLE ALTERNATIVE SCHEMES" in prompt_sent
    assert "pm-kisan" in prompt_sent
