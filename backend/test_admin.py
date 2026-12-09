import shutil

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker

import database
import eligibility
import main


@pytest.fixture()
def admin_client(tmp_path, monkeypatch):
    temp_schemes = tmp_path / "schemes.json"
    shutil.copy(eligibility.DATA_FILE, temp_schemes)
    monkeypatch.setattr(eligibility, "DATA_FILE", temp_schemes)
    monkeypatch.setattr(database, "load_schemes", eligibility.load_schemes)

    db_file = tmp_path / "test_admin.db"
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

    main.app.dependency_overrides[database.get_db] = override_get_db
    with TestClient(main.app) as client:
        yield client
    main.app.dependency_overrides.clear()
    test_engine.dispose()


def _admin_headers(client: TestClient) -> dict:
    resp = client.post(
        "/login",
        json={"email": "admin@schemesetu.in", "password": "admin123"},
    )
    assert resp.status_code == 200
    assert resp.json()["user"]["role"] == "admin"
    return {"Authorization": f"Bearer {resp.json()['access_token']}"}


def test_admin_endpoints_require_admin_role(admin_client: TestClient):
    assert admin_client.get("/admin/stats").status_code == 401

    reg = admin_client.post(
        "/register",
        json={"name": "Citizen", "email": "citizen@example.com", "password": "password123"},
    )
    user_headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}
    assert admin_client.get("/admin/stats", headers=user_headers).status_code == 403


def test_admin_stats_and_scheme_crud(admin_client: TestClient):
    headers = _admin_headers(admin_client)

    stats = admin_client.get("/admin/stats", headers=headers)
    assert stats.status_code == 200
    assert stats.json()["total_schemes"] == 30
    assert stats.json()["total_users"] >= 1
    assert len(stats.json()["users"]) >= 1
    assert stats.json()["users"][0]["email"] == "admin@schemesetu.in"
    assert "password_hash" not in stats.json()["users"][0]

    new_scheme = {
        "id": "demo-test-scheme",
        "name": "Demo Test Scheme",
        "category": "student",
        "benefits": "Rs 10,000 demo scholarship",
        "rules": [
            {"field": "occupation", "op": "==", "value": "student", "label": "Student only"}
        ],
        "documents": ["Aadhaar", "Marksheet"],
        "apply_steps": ["Portal kholo", "Apply karo"],
        "source_url": "https://scholarships.gov.in/",
        "last_updated": "2026-12-09",
    }

    created = admin_client.post("/admin/schemes", headers=headers, json=new_scheme)
    assert created.status_code == 201
    assert created.json()["id"] == "demo-test-scheme"

    updated_payload = {**new_scheme, "name": "Demo Test Scheme Updated"}
    updated = admin_client.put(
        "/admin/schemes/demo-test-scheme", headers=headers, json=updated_payload
    )
    assert updated.status_code == 200
    assert updated.json()["name"] == "Demo Test Scheme Updated"

    fetched = admin_client.get("/schemes/demo-test-scheme")
    assert fetched.status_code == 200
    assert fetched.json()["name"] == "Demo Test Scheme Updated"

    deleted = admin_client.delete("/admin/schemes/demo-test-scheme", headers=headers)
    assert deleted.status_code == 200
    assert admin_client.get("/schemes/demo-test-scheme").status_code == 404
