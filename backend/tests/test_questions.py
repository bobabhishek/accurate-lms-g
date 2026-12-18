from datetime import datetime, timedelta, timezone
from pathlib import Path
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


TEST_SECRET = "test-qa-internal-auth-secret-at-least-32-bytes-5678"
TEST_ISSUER = "accurate-lms-nextjs"
TEST_AUDIENCE = "accurate-lms-python-api"


def mint_qa_token(
    *,
    user_id: str,
    role: str = "learner",
    user_name: str | None = None,
    course_id: str | None = None,
    lesson_id: str | None = None,
    batch_id: str | None = None,
    question_id: str | None = None,
    enrolled_course_ids: list[str] | None = None,
    assigned_course_ids: list[str] | None = None,
    course_assigned_tutor_ids: list[str] | None = None,
    eligible_batch_ids: list[str] | None = None,
    batch_entitled: bool = False,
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
        "batch_entitled": batch_entitled,
    }
    if user_name is not None:
        payload["name"] = user_name
    if course_id is not None:
        payload["course_id"] = course_id
    if lesson_id is not None:
        payload["lesson_id"] = lesson_id
    if batch_id is not None:
        payload["batch_id"] = batch_id
    if question_id is not None:
        payload["question_id"] = question_id
    if enrolled_course_ids is not None:
        payload["enrolled_course_ids"] = enrolled_course_ids
    if assigned_course_ids is not None:
        payload["assigned_course_ids"] = assigned_course_ids
    if course_assigned_tutor_ids is not None:
        payload["course_assigned_tutor_ids"] = course_assigned_tutor_ids
    if eligible_batch_ids is not None:
        payload["eligible_batch_ids"] = eligible_batch_ids
    return jwt.encode(payload, secret, algorithm="HS256")


@pytest.fixture()
def qa_client_and_db(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    db_path = tmp_path / "test_qa.db"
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


def test_in_video_question_lifecycle_privacy_and_persistence(qa_client_and_db):
    client, db_path, _ = qa_client_and_db

    learner_a_token = mint_qa_token(
        user_id="test-learner-a",
        user_name="Test Learner A",
        role="learner",
        course_id="course-alpha",
        lesson_id="01",
        enrolled_course_ids=["course-alpha"],
        course_assigned_tutor_ids=["test-tutor-1"],
        eligible_batch_ids=["BATCH-1"],
        batch_entitled=True,
    )
    learner_b_token = mint_qa_token(
        user_id="test-learner-b",
        user_name="Test Learner B",
        role="learner",
        course_id="course-alpha",
        lesson_id="01",
        enrolled_course_ids=["course-alpha"],
        course_assigned_tutor_ids=["test-tutor-1"],
        eligible_batch_ids=["BATCH-1"],
        batch_entitled=True,
    )
    tutor_token = mint_qa_token(
        user_id="test-tutor-1",
        user_name="Test Tutor 1",
        role="tutor",
        assigned_course_ids=["course-alpha"],
    )

    # Unauthenticated access rejected
    assert client.get("/api/v1/courses/course-alpha/lessons/01/questions").status_code == 401

    # Learner A creates an in-video question
    create_res = client.post(
        "/api/v1/courses/course-alpha/lessons/01/questions",
        headers={"Authorization": f"Bearer {learner_a_token}"},
        json={
            "title": "Datum priority",
            "content": "Why is primary datum A constrained to 3 points?",
            "timestamp_seconds": 142,
            "video_language": "kn",
            "video_asset_id": "unit1-ch1-kn.mp4",
        },
    )
    assert create_res.status_code == 201
    q = create_res.json()
    assert q["author_user_id"] == "test-learner-a"
    assert q["course_id"] == "course-alpha"
    assert q["lesson_id"] == "01"
    assert q["timestamp_seconds"] == 142
    assert q["video_language"] == "kn"
    assert q["source"] == "in_video"
    assert q["visibility"] == "private_instructor"
    assert q["status"] == "open"
    assert q["routing_status"] == "assigned"
    assert q["assigned_instructor_id"] == "test-tutor-1"
    assert q["created_at"].endswith("Z") or q["created_at"].endswith("+00:00")

    q_id = q["id"]

    # Learner A lists own questions
    list_a = client.get(
        "/api/v1/courses/course-alpha/lessons/01/questions",
        headers={"Authorization": f"Bearer {learner_a_token}"},
    )
    assert list_a.status_code == 200
    assert list_a.json()["total"] == 1

    # Learner B cannot see Learner A's private in-video question
    list_b = client.get(
        "/api/v1/courses/course-alpha/lessons/01/questions",
        headers={"Authorization": f"Bearer {learner_b_token}"},
    )
    assert list_b.status_code == 200
    assert list_b.json()["total"] == 0

    detail_b = client.get(
        f"/api/v1/questions/{q_id}",
        headers={"Authorization": f"Bearer {learner_b_token}"},
    )
    assert detail_b.status_code == 404

    # Assigned tutor receives and replies
    reply_res = client.post(
        f"/api/v1/tutor/questions/{q_id}/replies",
        headers={"Authorization": f"Bearer {tutor_token}"},
        json={"content": "Three non-collinear points define a primary datum plane."},
    )
    assert reply_res.status_code == 201
    replied_q = reply_res.json()
    assert replied_q["status"] == "answered"
    assert replied_q["answered_at"] is not None
    assert len(replied_q["replies"]) == 1
    assert replied_q["replies"][0]["is_instructor_answer"] is True
    assert replied_q["replies"][0]["author_user_id"] == "test-tutor-1"

    # Learner A sees the instructor reply and posts a follow-up
    follow_up = client.post(
        f"/api/v1/questions/{q_id}/replies",
        headers={"Authorization": f"Bearer {learner_a_token}"},
        json={"content": "Got it, thank you!"},
    )
    assert follow_up.status_code == 201
    assert len(follow_up.json()["replies"]) == 2
    assert follow_up.json()["replies"][1]["is_instructor_answer"] is False

    # Learner A marks resolved
    resolve_res = client.patch(
        f"/api/v1/questions/{q_id}/status",
        headers={"Authorization": f"Bearer {learner_a_token}"},
        json={"status": "resolved"},
    )
    assert resolve_res.status_code == 200
    assert resolve_res.json()["status"] == "resolved"

    # Simulate backend restart with a fresh app instance pointing to the same SQLite DB
    engine2 = create_engine(
        f"sqlite:///{db_path.as_posix()}",
        connect_args={"check_same_thread": False},
    )
    Session2 = sessionmaker(autocommit=False, autoflush=False, bind=engine2)
    app2 = create_app()

    def override_db2():
        db = Session2()
        try:
            yield db
        finally:
            db.close()

    app2.dependency_overrides[get_db] = override_db2
    with TestClient(app2) as client2:
        persisted = client2.get(
            f"/api/v1/questions/{q_id}",
            headers={"Authorization": f"Bearer {learner_a_token}"},
        )
        assert persisted.status_code == 200
        assert persisted.json()["status"] == "resolved"
        assert len(persisted.json()["replies"]) == 2
    app2.dependency_overrides.clear()
    engine2.dispose()


def test_security_assertions_and_scope_validation(qa_client_and_db):
    client, _, _ = qa_client_and_db

    # Expired token rejected
    expired = mint_qa_token(
        user_id="test-learner-a",
        role="learner",
        course_id="course-alpha",
        lesson_id="01",
        enrolled_course_ids=["course-alpha"],
        exp_delta_seconds=-60,
    )
    assert (
        client.get(
            "/api/v1/courses/course-alpha/lessons/01/questions",
            headers={"Authorization": f"Bearer {expired}"},
        ).status_code
        == 401
    )

    # Wrong secret rejected
    bad_sig = mint_qa_token(
        user_id="test-learner-a",
        role="learner",
        secret="wrong-secret-key-that-is-also-at-least-32-chars",
    )
    assert (
        client.get(
            "/api/v1/courses/course-alpha/lessons/01/questions",
            headers={"Authorization": f"Bearer {bad_sig}"},
        ).status_code
        == 401
    )

    # Course scope mismatch rejected
    wrong_scope = mint_qa_token(
        user_id="test-learner-a",
        role="learner",
        course_id="course-alpha",
        lesson_id="01",
        enrolled_course_ids=["course-alpha", "course-beta"],
    )
    assert (
        client.get(
            "/api/v1/courses/course-beta/lessons/01/questions",
            headers={"Authorization": f"Bearer {wrong_scope}"},
        ).status_code
        == 403
    )

    # Wrong issuer or audience rejected
    bad_iss = mint_qa_token(user_id="test-learner-a", role="learner", issuer="evil-issuer")
    bad_aud = mint_qa_token(user_id="test-learner-a", role="learner", audience="evil-audience")
    assert (
        client.get(
            "/api/v1/courses/course-alpha/lessons/01/questions",
            headers={"Authorization": f"Bearer {bad_iss}"},
        ).status_code
        == 401
    )
    assert (
        client.get(
            "/api/v1/courses/course-alpha/lessons/01/questions",
            headers={"Authorization": f"Bearer {bad_aud}"},
        ).status_code
        == 401
    )


def test_validation_injection_chapter_isolation_and_role_boundaries(qa_client_and_db):
    client, _, _ = qa_client_and_db

    learner_ch1 = mint_qa_token(
        user_id="test-learner-a",
        user_name="Test Learner A",
        role="learner",
        course_id="course-alpha",
        lesson_id="01",
        enrolled_course_ids=["course-alpha"],
        course_assigned_tutor_ids=["test-tutor-1"],
    )
    learner_ch2 = mint_qa_token(
        user_id="test-learner-a",
        user_name="Test Learner A",
        role="learner",
        course_id="course-alpha",
        lesson_id="02",
        enrolled_course_ids=["course-alpha"],
        course_assigned_tutor_ids=["test-tutor-1"],
    )
    tutor_token = mint_qa_token(
        user_id="test-tutor-1",
        role="tutor",
        assigned_course_ids=["course-alpha"],
    )
    admin_token = mint_qa_token(user_id="admin-1", role="admin")

    # Whitespace-only & oversized payloads rejected (422)
    assert (
        client.post(
            "/api/v1/courses/course-alpha/lessons/01/questions",
            headers={"Authorization": f"Bearer {learner_ch1}"},
            json={"content": "   \n\t  "},
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/v1/courses/course-alpha/lessons/01/questions",
            headers={"Authorization": f"Bearer {learner_ch1}"},
            json={"content": "x" * 4001},
        ).status_code
        == 422
    )

    # Script-like & SQL-like payloads stored safely as literal text without error
    xss_sql_payload = "<script>alert('xss')</script> '; DROP TABLE questions; --"
    res = client.post(
        "/api/v1/courses/course-alpha/lessons/01/questions",
        headers={"Authorization": f"Bearer {learner_ch1}"},
        json={"title": "<b>Test</b>", "content": xss_sql_payload},
    )
    assert res.status_code == 201
    assert res.json()["content"] == xss_sql_payload

    # Chapter 01 vs Chapter 02 isolation
    ch1_list = client.get(
        "/api/v1/courses/course-alpha/lessons/01/questions",
        headers={"Authorization": f"Bearer {learner_ch1}"},
    )
    ch2_list = client.get(
        "/api/v1/courses/course-alpha/lessons/02/questions",
        headers={"Authorization": f"Bearer {learner_ch2}"},
    )
    assert ch1_list.json()["total"] == 1
    assert ch2_list.json()["total"] == 0

    # Role boundary: learner cannot call tutor reply or admin summary
    q_id = res.json()["id"]
    assert (
        client.post(
            f"/api/v1/tutor/questions/{q_id}/replies",
            headers={"Authorization": f"Bearer {learner_ch1}"},
            json={"content": "Impersonating tutor"},
        ).status_code
        == 403
    )
    assert (
        client.get(
            "/api/v1/admin/questions/summary",
            headers={"Authorization": f"Bearer {learner_ch1}"},
        ).status_code
        == 403
    )

    # Role boundary: Tutor & Admin cannot access Personal Notes
    assert (
        client.get(
            "/api/v1/courses/course-alpha/lessons/01/notes",
            headers={"Authorization": f"Bearer {tutor_token}"},
        ).status_code
        == 403
    )
    assert (
        client.get(
            "/api/v1/courses/course-alpha/lessons/01/notes",
            headers={"Authorization": f"Bearer {admin_token}"},
        ).status_code
        == 403
    )

    # Nonexistent question ID returns 404
    assert (
        client.get(
            "/api/v1/questions/00000000-0000-0000-0000-000000000000",
            headers={"Authorization": f"Bearer {learner_ch1}"},
        ).status_code
        == 404
    )


def test_edits_revisions_lifecycle_tutor_filters_and_admin_oversight(qa_client_and_db):
    client, _, _ = qa_client_and_db

    learner_a = mint_qa_token(
        user_id="learner-edit-a",
        user_name="Learner Edit A",
        role="learner",
        course_id="course-alpha",
        lesson_id="01",
        enrolled_course_ids=["course-alpha"],
        course_assigned_tutor_ids=["tutor-1", "tutor-2"],
    )
    tutor_1 = mint_qa_token(
        user_id="tutor-1",
        user_name="Tutor One",
        role="tutor",
        assigned_course_ids=["course-alpha"],
    )
    tutor_2 = mint_qa_token(
        user_id="tutor-2",
        user_name="Tutor Two",
        role="tutor",
        assigned_course_ids=["course-alpha"],
    )
    admin = mint_qa_token(user_id="admin-1", role="admin")

    # 1. Create a timestamp-specific question and a general lesson question
    q_res = client.post(
        "/api/v1/courses/course-alpha/lessons/01/questions",
        headers={"Authorization": f"Bearer {learner_a}"},
        json={
            "title": "Initial topic",
            "content": "Initial question body",
            "timestamp_seconds": 95,
            "video_language": "en",
        },
    )
    assert q_res.status_code == 201
    q_id = q_res.json()["id"]

    q_gen = client.post(
        "/api/v1/courses/course-alpha/lessons/01/questions",
        headers={"Authorization": f"Bearer {learner_a}"},
        json={"content": "General chapter question", "video_language": "kn"},
    )
    assert q_gen.status_code == 201

    # 2. Tutor 1 answers q_id -> status='answered'
    t_reply = client.post(
        f"/api/v1/tutor/questions/{q_id}/replies",
        headers={"Authorization": f"Bearer {tutor_1}"},
        json={"content": "Initial instructor answer"},
    )
    assert t_reply.status_code == 201
    assert t_reply.json()["status"] == "answered"
    tutor_reply_id = t_reply.json()["replies"][0]["id"]

    # 3. Tutor 1 edits own answer -> succeeds, edit_count=1
    t_edit = client.patch(
        f"/api/v1/questions/{q_id}/replies/{tutor_reply_id}",
        headers={"Authorization": f"Bearer {tutor_1}"},
        json={"content": "Refined instructor answer"},
    )
    assert t_edit.status_code == 200
    assert t_edit.json()["replies"][0]["content"] == "Refined instructor answer"
    assert t_edit.json()["replies"][0]["edit_count"] == 1

    # Tutor 2 cannot edit Tutor 1's reply (403)
    assert (
        client.patch(
            f"/api/v1/questions/{q_id}/replies/{tutor_reply_id}",
            headers={"Authorization": f"Bearer {tutor_2}"},
            json={"content": "Hijack"},
        ).status_code
        == 403
    )

    # Learner cannot edit Tutor 1's reply (403)
    assert (
        client.patch(
            f"/api/v1/questions/{q_id}/replies/{tutor_reply_id}",
            headers={"Authorization": f"Bearer {learner_a}"},
            json={"content": "Student editing tutor reply"},
        ).status_code
        == 403
    )

    # 4. Learner edits original question -> returns status to 'open', needs_instructor_review=True, preserves reply
    q_edit = client.patch(
        f"/api/v1/questions/{q_id}",
        headers={"Authorization": f"Bearer {learner_a}"},
        json={"title": "Updated topic", "content": "Updated question body", "timestamp_seconds": 120},
    )
    assert q_edit.status_code == 200
    assert q_edit.json()["status"] == "open"
    assert q_edit.json()["needs_instructor_review"] is True
    assert q_edit.json()["edit_count"] == 1
    assert len(q_edit.json()["replies"]) == 1

    # 5. Learner posts follow-up and edits own follow-up
    f_res = client.post(
        f"/api/v1/questions/{q_id}/replies",
        headers={"Authorization": f"Bearer {learner_a}"},
        json={"content": "Follow up draft"},
    )
    assert f_res.status_code == 201
    follow_id = f_res.json()["replies"][1]["id"]
    f_edit = client.patch(
        f"/api/v1/questions/{q_id}/replies/{follow_id}",
        headers={"Authorization": f"Bearer {learner_a}"},
        json={"content": "Follow up edited"},
    )
    assert f_edit.status_code == 200
    assert f_edit.json()["replies"][1]["content"] == "Follow up edited"

    # Tutor cannot edit learner's follow-up (403)
    assert (
        client.patch(
            f"/api/v1/questions/{q_id}/replies/{follow_id}",
            headers={"Authorization": f"Bearer {tutor_1}"},
            json={"content": "Tutor editing student follow-up"},
        ).status_code
        == 403
    )

    # 6. Tutor inbox filters: context=timestamp_specific + video_language=en + search=Updated
    filtered = client.get(
        "/api/v1/tutor/questions?context=timestamp_specific&video_language=en&search=Updated",
        headers={"Authorization": f"Bearer {tutor_1}"},
    )
    assert filtered.status_code == 200
    assert filtered.json()["total"] == 1
    assert filtered.json()["items"][0]["id"] == q_id

    # 7. Admin oversight list & detail with revisions (and learner/tutor rejected)
    assert (
        client.get("/api/v1/admin/questions", headers={"Authorization": f"Bearer {learner_a}"}).status_code
        == 403
    )
    assert (
        client.get("/api/v1/admin/questions", headers={"Authorization": f"Bearer {tutor_1}"}).status_code
        == 403
    )
    admin_list = client.get(
        "/api/v1/admin/questions?course_id=course-alpha&sort_by=newest",
        headers={"Authorization": f"Bearer {admin}"},
    )
    assert admin_list.status_code == 200
    assert admin_list.json()["total"] == 2

    admin_detail = client.get(
        f"/api/v1/admin/questions/{q_id}",
        headers={"Authorization": f"Bearer {admin}"},
    )
    assert admin_detail.status_code == 200
    assert len(admin_detail.json()["revisions"]) >= 3
