from datetime import date, datetime, time, timezone
from typing import Literal

from fastapi import APIRouter, Depends, Path, Query
from sqlalchemy.orm import Session

from app.api.dependencies import require_admin
from app.core.config import get_settings
from app.core.security import AuthenticatedUser
from app.db.session import get_db
from app.schemas.question import AdminQuestionsSummaryResponse, QuestionListResponse, QuestionRead
from app.services.questions import QuestionsService

router = APIRouter(prefix="/admin", tags=["admin-qa"])


@router.get(
    "/questions/summary",
    response_model=AdminQuestionsSummaryResponse,
)
def get_admin_questions_summary(
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_admin),
) -> AdminQuestionsSummaryResponse:
    return QuestionsService.get_admin_summary(db, user=user)


@router.get(
    "/questions/unassigned",
    response_model=QuestionListResponse,
)
def list_admin_unassigned_questions(
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_admin),
) -> QuestionListResponse:
    settings = get_settings()
    bounded_limit = min(limit, settings.questions_max_limit)
    items, total = QuestionsService.list_admin_unassigned(
        db,
        user=user,
        limit=bounded_limit,
        offset=offset,
    )
    return QuestionListResponse(
        items=items,
        total=total,
        limit=bounded_limit,
        offset=offset,
    )


@router.get(
    "/questions",
    response_model=QuestionListResponse,
)
def list_admin_questions(
    course_id: str | None = Query(default=None, max_length=128),
    batch_id: str | None = Query(default=None, max_length=128),
    source: Literal["in_video", "batch_qa"] | None = Query(default=None),
    context: Literal["timestamp_specific", "general_lesson", "general_batch"] | None = Query(default=None),
    lesson_id: str | None = Query(default=None, max_length=128),
    video_language: Literal["en", "kn", "mr"] | None = Query(default=None),
    status_filter: Literal["open", "answered", "resolved"] | None = Query(default=None, alias="status"),
    moderation_status: Literal["unscreened", "pending_review", "approved", "flagged", "rejected"] | None = Query(default=None),
    routing_status: Literal["assigned", "assigned_group", "unassigned"] | None = Query(default=None),
    author: str | None = Query(default=None, max_length=120),
    instructor_id: str | None = Query(default=None, max_length=128),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    search: str | None = Query(default=None, max_length=120),
    sort_by: Literal["newest", "oldest", "recently_updated", "awaiting_response"] | None = Query(default="newest"),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_admin),
) -> QuestionListResponse:
    settings = get_settings()
    bounded_limit = min(limit, settings.questions_max_limit)
    dt_from = datetime.combine(date_from, time.min, tzinfo=timezone.utc) if date_from else None
    dt_to = datetime.combine(date_to, time.max, tzinfo=timezone.utc) if date_to else None
    items, total = QuestionsService.list_admin_questions(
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
        author_filter=author.strip() if author and author.strip() else None,
        instructor_filter=instructor_id.strip() if instructor_id and instructor_id.strip() else None,
        date_from=dt_from,
        date_to=dt_to,
        search=search.strip() if search and search.strip() else None,
        sort_by=sort_by,
        limit=bounded_limit,
        offset=offset,
    )
    return QuestionListResponse(
        items=items,
        total=total,
        limit=bounded_limit,
        offset=offset,
    )


@router.get(
    "/questions/{question_id}",
    response_model=QuestionRead,
)
def get_admin_question_detail(
    question_id: str = Path(..., min_length=1, max_length=64),
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_admin),
) -> QuestionRead:
    return QuestionsService.get_admin_question_detail(
        db,
        user=user,
        question_id=question_id.strip(),
    )


@router.post("/courses/{course_id}/sync-routing")
def sync_course_routing(
    course_id: str = Path(..., min_length=1, max_length=128),
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_admin),
) -> dict[str, object]:
    return QuestionsService.sync_course_routing(
        db,
        user=user,
        course_id=course_id.strip(),
    )
