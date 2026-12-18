from typing import Literal

from fastapi import APIRouter, Depends, Path, Query, status
from sqlalchemy.orm import Session

from app.api.dependencies import get_authenticated_user, require_qa_learner
from app.core.config import get_settings
from app.core.security import AuthenticatedUser
from app.db.session import get_db
from app.schemas.question import QuestionCreateBatch, QuestionListResponse, QuestionRead
from app.services.questions import QuestionsService

router = APIRouter(tags=["batch-qa"])


@router.get(
    "/courses/{course_id}/batches/{batch_id}/questions",
    response_model=QuestionListResponse,
)
def list_batch_questions(
    course_id: str = Path(..., min_length=1, max_length=128),
    batch_id: str = Path(..., min_length=1, max_length=128),
    status_filter: Literal["open", "answered", "resolved"] | None = Query(default=None, alias="status"),
    search: str | None = Query(default=None, max_length=120),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(get_authenticated_user),
) -> QuestionListResponse:
    settings = get_settings()
    bounded_limit = min(limit, settings.questions_max_limit)
    items, total = QuestionsService.list_batch_questions(
        db,
        user=user,
        course_id=course_id.strip(),
        batch_id=batch_id.strip(),
        status_filter=status_filter,
        search=search.strip() if search and search.strip() else None,
        limit=bounded_limit,
        offset=offset,
    )
    return QuestionListResponse(
        items=items,
        total=total,
        limit=bounded_limit,
        offset=offset,
    )


@router.post(
    "/courses/{course_id}/batches/{batch_id}/questions",
    response_model=QuestionRead,
    status_code=status.HTTP_201_CREATED,
)
def create_batch_question(
    payload: QuestionCreateBatch,
    course_id: str = Path(..., min_length=1, max_length=128),
    batch_id: str = Path(..., min_length=1, max_length=128),
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_qa_learner),
) -> QuestionRead:
    return QuestionsService.create_batch_question(
        db,
        user=user,
        course_id=course_id.strip(),
        batch_id=batch_id.strip(),
        payload=payload,
    )
