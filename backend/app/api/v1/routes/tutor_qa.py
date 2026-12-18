from datetime import date, datetime, time, timezone
from typing import Literal

from fastapi import APIRouter, Depends, Path, Query, status
from sqlalchemy.orm import Session

from app.api.dependencies import require_tutor
from app.core.config import get_settings
from app.core.security import AuthenticatedUser
from app.db.session import get_db
from app.schemas.question import (
    QuestionRead,
    TutorBulkReplyCreate,
    TutorBulkReplyResponse,
    TutorInboxResponse,
)
from app.schemas.question_reply import QuestionReplyCreate
from app.services.questions import QuestionsService

router = APIRouter(prefix="/tutor", tags=["tutor-qa"])


@router.get(
    "/questions",
    response_model=TutorInboxResponse,
)
def list_tutor_questions(
    course_id: str | None = Query(default=None, max_length=128),
    batch_id: str | None = Query(default=None, max_length=128),
    source: Literal["in_video", "batch_qa"] | None = Query(default=None),
    context: Literal["timestamp_specific", "general_lesson", "general_batch"] | None = Query(default=None),
    lesson_id: str | None = Query(default=None, max_length=128),
    video_language: Literal["en", "kn", "mr"] | None = Query(default=None),
    status_filter: Literal["open", "answered", "resolved"] | None = Query(default=None, alias="status"),
    moderation_status: Literal["unscreened", "pending_review", "approved", "flagged", "rejected"] | None = Query(default=None),
    routing_status: Literal["assigned", "assigned_group", "unassigned"] | None = Query(default=None),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    search: str | None = Query(default=None, max_length=120),
    sort_by: Literal["newest", "oldest", "recently_updated", "awaiting_response"] | None = Query(
        default="awaiting_response"
    ),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_tutor),
) -> TutorInboxResponse:
    settings = get_settings()
    bounded_limit = min(limit, settings.questions_max_limit)
    dt_from = datetime.combine(date_from, time.min, tzinfo=timezone.utc) if date_from else None
    dt_to = datetime.combine(date_to, time.max, tzinfo=timezone.utc) if date_to else None

    items, total, stats, recurring_groups = QuestionsService.list_tutor_inbox(
        db,
        user=user,
        course_id=course_id.strip() if course_id and course_id.strip() else None,
        batch_id=batch_id.strip() if batch_id and batch_id.strip() else None,
        source=source,
        context=context,
        lesson_id=lesson_id.strip() if lesson_id and lesson_id.strip() else None,
        video_language=video_language,
        status_filter=status_filter,
        moderation_status=moderation_status,
        routing_status=routing_status,
        date_from=dt_from,
        date_to=dt_to,
        search=search.strip() if search and search.strip() else None,
        sort_by=sort_by,
        limit=bounded_limit,
        offset=offset,
    )
    return TutorInboxResponse(
        items=items,
        total=total,
        limit=bounded_limit,
        offset=offset,
        stats=stats,
        recurring_groups=recurring_groups,
    )


@router.post(
    "/questions/bulk-replies",
    response_model=TutorBulkReplyResponse,
    status_code=status.HTTP_201_CREATED,
)
def bulk_reply_tutor_questions(
    payload: TutorBulkReplyCreate,
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_tutor),
) -> TutorBulkReplyResponse:
    return QuestionsService.bulk_reply_as_tutor(db, user=user, payload=payload)


@router.get(
    "/questions/{question_id}",
    response_model=QuestionRead,
)
def get_tutor_question(
    question_id: str = Path(..., min_length=1, max_length=64),
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_tutor),
) -> QuestionRead:
    return QuestionsService.get_tutor_question(
        db,
        user=user,
        question_id=question_id.strip(),
    )


@router.post(
    "/questions/{question_id}/replies",
    response_model=QuestionRead,
    status_code=status.HTTP_201_CREATED,
)
def add_tutor_reply(
    payload: QuestionReplyCreate,
    question_id: str = Path(..., min_length=1, max_length=64),
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_tutor),
) -> QuestionRead:
    return QuestionsService.add_tutor_reply(
        db,
        user=user,
        question_id=question_id.strip(),
        payload=payload,
    )
