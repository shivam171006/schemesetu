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

    main.app.dependency_overrides.clear()
    test_engine.dispose()
