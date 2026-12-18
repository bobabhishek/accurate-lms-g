from dataclasses import dataclass
from typing import Any

import jwt
from fastapi import HTTPException, status

from app.core.config import get_settings
from app.core.logging import logger


@dataclass(frozen=True)
class AuthenticatedUser:
    user_id: str
    role: str
    auth_method: str
    user_name: str | None = None
    scoped_course_id: str | None = None
    scoped_lesson_id: str | None = None
    scoped_note_id: str | None = None
    scoped_batch_id: str | None = None
    scoped_question_id: str | None = None
    enrolled_course_ids: tuple[str, ...] = ()
    assigned_course_ids: tuple[str, ...] = ()
    course_assigned_tutor_ids: tuple[str, ...] = ()
    eligible_batch_ids: tuple[str, ...] = ()
    batch_entitled: bool = False


def verify_internal_assertion(token: str) -> AuthenticatedUser:
    settings = get_settings()
    secret = settings.internal_auth_secret
    if not secret or len(secret) < 32:
        logger.error("INTERNAL_AUTH_SECRET is missing or shorter than 32 characters.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Authentication service is not configured.",
        )

    try:
        payload: dict[str, Any] = jwt.decode(
            token,
            secret,
            algorithms=["HS256"],
            issuer=settings.internal_auth_issuer,
            audience=settings.internal_auth_audience,
            leeway=settings.internal_auth_clock_skew_seconds,
            options={
                "require": ["sub", "role", "iss", "aud", "exp", "iat", "jti"],
            },
        )
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication assertion has expired.",
        ) from None
    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication assertion.",
        ) from None

    user_id = payload.get("sub")
    role = payload.get("role")
    if not isinstance(user_id, str) or not user_id.strip():
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid user identity in assertion.",
        )
    if not isinstance(role, str) or role not in {"learner", "tutor", "admin"}:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid role in assertion.",
        )

    raw_enrolled = payload.get("enrolled_course_ids") or []
    enrolled_course_ids: tuple[str, ...] = (
        tuple(str(c) for c in raw_enrolled if isinstance(c, str))
        if isinstance(raw_enrolled, list)
        else ()
    )

    raw_assigned_courses = payload.get("assigned_course_ids") or []
    assigned_course_ids: tuple[str, ...] = (
        tuple(str(c) for c in raw_assigned_courses if isinstance(c, str))
        if isinstance(raw_assigned_courses, list)
        else ()
    )

    raw_course_tutors = payload.get("course_assigned_tutor_ids") or []
    course_assigned_tutor_ids: tuple[str, ...] = (
        tuple(str(t) for t in raw_course_tutors if isinstance(t, str))
        if isinstance(raw_course_tutors, list)
        else ()
    )

    raw_eligible_batches = payload.get("eligible_batch_ids") or []
    eligible_batch_ids: tuple[str, ...] = (
        tuple(str(b) for b in raw_eligible_batches if isinstance(b, str))
        if isinstance(raw_eligible_batches, list)
        else ()
    )

    return AuthenticatedUser(
        user_id=user_id.strip(),
        role=role,
        auth_method="internal_jwt",
        user_name=payload.get("name").strip() if isinstance(payload.get("name"), str) and payload.get("name").strip() else None,
        scoped_course_id=payload.get("course_id") if isinstance(payload.get("course_id"), str) else None,
        scoped_lesson_id=payload.get("lesson_id") if isinstance(payload.get("lesson_id"), str) else None,
        scoped_note_id=payload.get("note_id") if isinstance(payload.get("note_id"), str) else None,
        scoped_batch_id=payload.get("batch_id") if isinstance(payload.get("batch_id"), str) else None,
        scoped_question_id=payload.get("question_id") if isinstance(payload.get("question_id"), str) else None,
        enrolled_course_ids=enrolled_course_ids,
        assigned_course_ids=assigned_course_ids,
        course_assigned_tutor_ids=course_assigned_tutor_ids,
        eligible_batch_ids=eligible_batch_ids,
        batch_entitled=bool(payload.get("batch_entitled") is True),
    )
