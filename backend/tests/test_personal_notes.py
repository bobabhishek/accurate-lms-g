from datetime import datetime, timedelta, timezone
from pathlib import Path
import time
import uuid

from fastapi.testclient import TestClient
import jwt
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.config import get_settings
from app.db.base import Base
from app.db.session import get_db
from app.main import create_app


TEST_SECRET = "test-internal-auth-secret-with-at-least-32-bytes-1234"
TEST_ISSUER = "accurate-lms-nextjs"
TEST_AUDIENCE = "accurate-lms-python-api"


def _mint_token(
    *,
    user_id: str,
    role: str = "learner",
    course_id: str | None = None,
    lesson_id: str | None = None,
    note_id: str | None = None,
    enrolled_course_ids: list[str] | None = None,
    issuer: str = TEST_ISSUER,
    audience: str = TEST_AUDIENCE,
    secret: str = TEST_SECRET,
    exp_delta_seconds: int = 60,
) -> str:
    now = datetime.now(timezone.utc)
    payload: dict[str, object] = {
        "sub": user_id,
        "role": role,
        "iss": issuer,
        "aud": audience,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(seconds=exp_delta_seconds)).timestamp()),
        "jti": str(uuid.uuid4()),
    }
    if course_id is not None:
        payload["course_id"] = course_id
    if lesson_id is not None:
        payload["lesson_id"] = lesson_id
    if note_id is not None:
        payload["note_id"] = note_id
    if enrolled_course_ids is not None:
        payload["enrolled_course_ids"] = enrolled_course_ids
    return jwt.encode(payload, secret, algorithm="HS256")


@pytest.fixture()
def client_and_db_path(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    db_path = tmp_path / "test_personal_notes.db"
    monkeypatch.setenv("INTERNAL_AUTH_SECRET", TEST_SECRET)
    monkeypatch.setenv("INTERNAL_AUTH_ISSUER", TEST_ISSUER)
    monkeypatch.setenv("INTERNAL_AUTH_AUDIENCE", TEST_AUDIENCE)
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_path.as_posix()}")
    get_settings.cache_clear()

    engine = create_engine(
        f"sqlite:///{db_path.as_posix()}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    app = create_app()

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as client:
        yield client, db_path, TestingSessionLocal

    app.dependency_overrides.clear()
    engine.dispose()
    get_settings.cache_clear()


def test_health_and_readiness(client_and_db_path):
    client, _, _ = client_and_db_path
    res = client.get("/api/v1/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"

    ready = client.get("/api/v1/health/ready")
    assert ready.status_code == 200
    assert ready.json()["status"] == "ready"


def test_auth_matrix_and_role_enforcement(client_and_db_path):
    client, _, _ = client_and_db_path
    lesson_url = "/api/v1/courses/course-a/lessons/lesson-1/notes"
    note_url = "/api/v1/notes/00000000-0000-0000-0000-000000000001"

    # Unauthenticated -> 401 on all methods
    assert client.get(lesson_url).status_code == 401
    assert client.post(lesson_url, json={"content": "hello"}).status_code == 401
    assert client.patch(note_url, json={"content": "hello"}).status_code == 401
    assert client.delete(note_url).status_code == 401

    # Expired, wrong secret, wrong issuer, wrong audience -> 401
    expired = _mint_token(user_id="test-student-1", exp_delta_seconds=-120)
    assert client.get(lesson_url, headers={"Authorization": f"Bearer {expired}"}).status_code == 401

    bad_sig = _mint_token(user_id="test-student-1", secret="wrong-secret-012345678901234567890123")
    assert client.get(lesson_url, headers={"Authorization": f"Bearer {bad_sig}"}).status_code == 401

    bad_iss = _mint_token(user_id="test-student-1", issuer="wrong-issuer")
    assert client.get(lesson_url, headers={"Authorization": f"Bearer {bad_iss}"}).status_code == 401

    bad_aud = _mint_token(user_id="test-student-1", audience="wrong-audience")
    assert client.get(lesson_url, headers={"Authorization": f"Bearer {bad_aud}"}).status_code == 401

    # Tutor -> 403 on all methods
    tutor_tok = _mint_token(user_id="test-tutor-1", role="tutor")
    assert client.get(lesson_url, headers={"Authorization": f"Bearer {tutor_tok}"}).status_code == 403
    assert client.post(lesson_url, json={"content": "peek"}, headers={"Authorization": f"Bearer {tutor_tok}"}).status_code == 403
    assert client.patch(note_url, json={"content": "peek"}, headers={"Authorization": f"Bearer {tutor_tok}"}).status_code == 403
    assert client.delete(note_url, headers={"Authorization": f"Bearer {tutor_tok}"}).status_code == 403

    # Admin -> 403 on all methods
    admin_tok = _mint_token(user_id="test-admin-1", role="admin")
    assert client.get(lesson_url, headers={"Authorization": f"Bearer {admin_tok}"}).status_code == 403
    assert client.post(lesson_url, json={"content": "peek"}, headers={"Authorization": f"Bearer {admin_tok}"}).status_code == 403
    assert client.patch(note_url, json={"content": "peek"}, headers={"Authorization": f"Bearer {admin_tok}"}).status_code == 403
    assert client.delete(note_url, headers={"Authorization": f"Bearer {admin_tok}"}).status_code == 403

    # Unenrolled course & scope mismatch -> 403
    unenrolled_tok = _mint_token(
        user_id="test-student-1",
        role="learner",
        enrolled_course_ids=["other-course"],
    )
    assert client.get(lesson_url, headers={"Authorization": f"Bearer {unenrolled_tok}"}).status_code == 403

    wrong_scope_tok = _mint_token(
        user_id="test-student-1",
        role="learner",
        course_id="course-a",
        lesson_id="lesson-2",
        enrolled_course_ids=["course-a"],
    )
    assert client.get(lesson_url, headers={"Authorization": f"Bearer {wrong_scope_tok}"}).status_code == 403


def test_timestamp_editing_utc_serialization_and_restart_persistence(client_and_db_path):
    client, db_path, _ = client_and_db_path
    tok_l1 = _mint_token(
        user_id="test-student-1",
        role="learner",
        course_id="course-a",
        lesson_id="lesson-1",
        enrolled_course_ids=["course-a"],
    )
    tok_l2 = _mint_token(
        user_id="test-student-1",
        role="learner",
        course_id="course-a",
        lesson_id="lesson-2",
        enrolled_course_ids=["course-a"],
    )

    # Validation errors -> 422
    for bad_payload in [
        {"content": "   "},
        {"content": "Valid", "timestamp_seconds": -1},
        {"content": "Valid", "timestamp_seconds": 86401},
        {"content": "Valid", "timestamp_seconds": 12.5},
        {"content": "Valid", "timestamp_seconds": True},
    ]:
        assert (
            client.post(
                "/api/v1/courses/course-a/lessons/lesson-1/notes",
                json=bad_payload,
                headers={"Authorization": f"Bearer {tok_l1}"},
            ).status_code
            == 422
        )

    # Create note WITHOUT timestamp
    created = client.post(
        "/api/v1/courses/course-a/lessons/lesson-1/notes",
        json={"content": "Initial note without timestamp"},
        headers={"Authorization": f"Bearer {tok_l1}"},
    )
    assert created.status_code == 201
    note = created.json()
    note_id = note["id"]
    assert note["timestamp_seconds"] is None
    assert note["video_language"] is None
    # Unambiguous UTC ISO 8601 output
    assert note["created_at"].endswith("Z") or note["created_at"].endswith("+00:00")
    assert note["updated_at"].endswith("Z") or note["updated_at"].endswith("+00:00")
    orig_created_at = note["created_at"]

    # Lesson isolation
    l2_list = client.get(
        "/api/v1/courses/course-a/lessons/lesson-2/notes",
        headers={"Authorization": f"Bearer {tok_l2}"},
    )
    assert l2_list.status_code == 200
    assert l2_list.json()["items"] == []

    # Simulate true backend restart: dispose old engine, open brand-new engine & app on same SQLite file
    fresh_engine = create_engine(
        f"sqlite:///{db_path.as_posix()}",
        connect_args={"check_same_thread": False},
    )
    FreshSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=fresh_engine)
    fresh_app = create_app()

    def override_fresh_db():
        db = FreshSessionLocal()
        try:
            yield db
        finally:
            db.close()

    fresh_app.dependency_overrides[get_db] = override_fresh_db
    with TestClient(fresh_app) as fresh_client:
        listed = fresh_client.get(
            "/api/v1/courses/course-a/lessons/lesson-1/notes",
            headers={"Authorization": f"Bearer {tok_l1}"},
        )
        assert listed.status_code == 200
        assert listed.json()["total"] == 1
        item = listed.json()["items"][0]
        assert item["id"] == note_id
        assert item["created_at"] == orig_created_at

        tok_note = _mint_token(
            user_id="test-student-1",
            role="learner",
            note_id=note_id,
            enrolled_course_ids=["course-a"],
        )

        # Scenario C: Add timestamp to existing note without one
        time.sleep(0.02)
        added_ts = fresh_client.patch(
            f"/api/v1/notes/{note_id}",
            json={"timestamp_seconds": 562, "video_language": "en"},
            headers={"Authorization": f"Bearer {tok_note}"},
        )
        assert added_ts.status_code == 200
        assert added_ts.json()["timestamp_seconds"] == 562
        assert added_ts.json()["video_language"] == "en"
        assert added_ts.json()["created_at"] == orig_created_at
        assert added_ts.json()["updated_at"] != orig_created_at

        # Omit timestamp_seconds in PATCH -> preserve existing timestamp & language
        preserved_ts = fresh_client.patch(
            f"/api/v1/notes/{note_id}",
            json={"content": "Updated content only"},
            headers={"Authorization": f"Bearer {tok_note}"},
        )
        assert preserved_ts.status_code == 200
        assert preserved_ts.json()["content"] == "Updated content only"
        assert preserved_ts.json()["timestamp_seconds"] == 562
        assert preserved_ts.json()["video_language"] == "en"

        # Scenario A: Replace timestamp
        replaced_ts = fresh_client.patch(
            f"/api/v1/notes/{note_id}",
            json={"timestamp_seconds": 120, "video_language": "kn"},
            headers={"Authorization": f"Bearer {tok_note}"},
        )
        assert replaced_ts.status_code == 200
        assert replaced_ts.json()["timestamp_seconds"] == 120
        assert replaced_ts.json()["video_language"] == "kn"

        # Scenario B: Remove timestamp (explicit null) -> clears timestamp and video_language
        removed_ts = fresh_client.patch(
            f"/api/v1/notes/{note_id}",
            json={"timestamp_seconds": None},
            headers={"Authorization": f"Bearer {tok_note}"},
        )
        assert removed_ts.status_code == 200
        assert removed_ts.json()["timestamp_seconds"] is None
        assert removed_ts.json()["video_language"] is None

        # Cross-student isolation: Student B cannot read, update, or delete Student A's note
        student_b_list_tok = _mint_token(
            user_id="test-student-2",
            role="learner",
            course_id="course-a",
            lesson_id="lesson-1",
            enrolled_course_ids=["course-a"],
        )
        assert (
            fresh_client.get(
                "/api/v1/courses/course-a/lessons/lesson-1/notes",
                headers={"Authorization": f"Bearer {student_b_list_tok}"},
            ).json()["items"]
            == []
        )
        student_b_note_tok = _mint_token(
            user_id="test-student-2",
            role="learner",
            note_id=note_id,
            enrolled_course_ids=["course-a"],
        )
        assert (
            fresh_client.patch(
                f"/api/v1/notes/{note_id}",
                json={"content": "Hacked"},
                headers={"Authorization": f"Bearer {student_b_note_tok}"},
            ).status_code
            == 404
        )
        assert (
            fresh_client.delete(
                f"/api/v1/notes/{note_id}",
                headers={"Authorization": f"Bearer {student_b_note_tok}"},
            ).status_code
            == 404
        )

        # Owner deletes note and verifies persistence
        deleted = fresh_client.delete(
            f"/api/v1/notes/{note_id}",
            headers={"Authorization": f"Bearer {tok_note}"},
        )
        assert deleted.status_code == 204
        assert (
            fresh_client.get(
                "/api/v1/courses/course-a/lessons/lesson-1/notes",
                headers={"Authorization": f"Bearer {tok_l1}"},
            ).json()["items"]
            == []
        )

    fresh_app.dependency_overrides.clear()
    fresh_engine.dispose()
