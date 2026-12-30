import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker

import database
import main
import rag
from rag import SchemeRetriever


@pytest.fixture()
def isolated_client(tmp_path, monkeypatch):
    db_file = tmp_path / "test_schemesetu.db"
    test_engine = database.build_engine(f"sqlite:///{db_file.as_posix()}")
    TestSession = sessionmaker(bind=test_engine, autoflush=False, autocommit=False)
    database.init_db(target_engine=test_engine, session_factory=TestSession)

    def override_get_db():
        db = TestSession()
        try:
            yield db
        finally:
            db.close()

    monkeypatch.setattr(database, "engine", test_engine)
    monkeypatch.setattr(database, "SessionLocal", TestSession)
    monkeypatch.setattr(main, "init_db", lambda: database.init_db(test_engine, TestSession))
    monkeypatch.setattr(rag, "load_dotenv", lambda *args, **kwargs: False)
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("GROQ_API_KEY", "")
    monkeypatch.setenv("OLLAMA_MODEL", "")
    monkeypatch.setattr(rag, "_retriever", SchemeRetriever(use_embeddings=False))

    main.app.dependency_overrides[database.get_db] = override_get_db
    with TestClient(main.app) as client:
        yield client, TestSession
    main.app.dependency_overrides.clear()
    test_engine.dispose()


def test_schemes_seeded_in_sqlite(isolated_client):
    _client, TestSession = isolated_client
    with TestSession() as db:
        count = db.query(database.SchemeRecord).count()
    assert count >= 7


def test_register_login_and_me_flow(isolated_client):
    client, _ = isolated_client

    reg = client.post(
        "/register",
        json={"name": "Asha Verma", "email": "asha@example.com", "password": "secret123"},
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    assert reg.json()["user"]["email"] == "asha@example.com"

    dup = client.post(
        "/register",
        json={"name": "Asha", "email": "asha@example.com", "password": "secret123"},
    )
    assert dup.status_code == 409

    bad_login = client.post(
        "/login",
        json={"email": "asha@example.com", "password": "wrongpassword"},
    )
    assert bad_login.status_code == 401

    login = client.post(
        "/login",
        json={"email": "ASHA@example.com", "password": "secret123"},
    )
    assert login.status_code == 200
    assert login.json()["user"]["name"] == "Asha Verma"

    me = client.get("/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["user"]["email"] == "asha@example.com"


def test_profile_and_chat_logs_persist_for_logged_in_user(isolated_client):
    client, _ = isolated_client
    reg = client.post(
        "/register",
        json={"name": "Ramesh", "email": "ramesh@example.com", "password": "password1"},
    )
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

    elig = client.post(
        "/check-eligibility",
        headers=headers,
        json={"name": "Ramesh", "age": 35, "occupation": "farmer", "pays_income_tax": False},
    )
    assert elig.status_code == 200

    me = client.get("/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["user"]["profile"]["occupation"] == "farmer"
    assert me.json()["user"]["profile"]["age"] == 35

    chat_resp = client.post(
        "/chat",
        headers=headers,
        json={"message": "PM-KISAN ke documents?", "lang": "hi"},
    )
    assert chat_resp.status_code == 200

    hist = client.get("/chat/history", headers=headers)
    assert hist.status_code == 200
    items = hist.json()
    assert len(items) == 1
    assert items[0]["question"] == "PM-KISAN ke documents?"
    assert items[0]["sources"][0]["id"] == "pm-kisan"


def test_feedback_submission_and_filtering(isolated_client):
    client, _ = isolated_client

    r1 = client.post(
        "/feedback",
        json={"scheme_id": "pm-kisan", "rating": 5, "comment": "Bahut helpful"},
    )
    assert r1.status_code == 201

    r2 = client.post(
        "/feedback",
        json={"scheme_id": "ladli-behna", "rating": 3, "comment": "Clear info"},
    )
    assert r2.status_code == 201

    filtered = client.get("/feedback?scheme_id=pm-kisan")
    assert filtered.status_code == 200
    assert filtered.json()["count"] == 1
    assert filtered.json()["average_rating"] == 5.0


def test_delete_my_account_removes_user_chats_and_feedback(isolated_client):
    client, _ = isolated_client
    reg = client.post(
        "/register",
        json={"name": "Delete Me", "email": "deleteme@example.com", "password": "password1"},
    )
    assert reg.status_code == 201
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

    client.post("/chat", headers=headers, json={"message": "PM-KISAN?", "lang": "en"})
    client.post("/feedback", headers=headers, json={"scheme_id": "pm-kisan", "rating": 4, "comment": "Good"})

    deleted = client.delete("/me", headers=headers)
    assert deleted.status_code == 200
    assert deleted.json()["deleted"] is True

    assert client.get("/me", headers=headers).status_code == 401
    assert client.get("/feedback?scheme_id=pm-kisan").json()["count"] == 0
