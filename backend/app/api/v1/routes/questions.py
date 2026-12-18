from fastapi import APIRouter, Depends, Path, Query, status
from sqlalchemy.orm import Session

from app.api.dependencies import get_authenticated_user, require_qa_learner, require_tutor_or_admin
from app.core.config import get_settings
from app.core.security import AuthenticatedUser
from app.db.session import get_db
from app.schemas.question import (
    QuestionCreateInVideo,
    QuestionListResponse,
    QuestionModerationUpdate,
    QuestionRead,
    QuestionStatusUpdate,
    QuestionUpdate,
)
from app.schemas.question_reply import QuestionReplyCreate, QuestionReplyUpdate
from app.services.questions import QuestionsService

router = APIRouter(tags=["questions"])


@router.get(
    "/courses/{course_id}/lessons/{lesson_id}/questions",
    response_model=QuestionListResponse,
)
def list_in_video_questions(
    course_id: str = Path(..., min_length=1, max_length=128),
    lesson_id: str = Path(..., min_length=1, max_length=128),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_qa_learner),
) -> QuestionListResponse:
    settings = get_settings()
    bounded_limit = min(limit, settings.questions_max_limit)
    items, total = QuestionsService.list_in_video_questions(
        db,
        user=user,
        course_id=course_id.strip(),
        lesson_id=lesson_id.strip(),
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
    "/courses/{course_id}/lessons/{lesson_id}/questions",
    response_model=QuestionRead,
    status_code=status.HTTP_201_CREATED,
)
def create_in_video_question(
    payload: QuestionCreateInVideo,
    course_id: str = Path(..., min_length=1, max_length=128),
    lesson_id: str = Path(..., min_length=1, max_length=128),
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_qa_learner),
) -> QuestionRead:
    return QuestionsService.create_in_video_question(
        db,
        user=user,
        course_id=course_id.strip(),
        lesson_id=lesson_id.strip(),
        payload=payload,
    )


@router.get(
    "/questions/{question_id}",
    response_model=QuestionRead,
)
def get_question(
    question_id: str = Path(..., min_length=1, max_length=64),
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(get_authenticated_user),
) -> QuestionRead:
    return QuestionsService.get_question(
        db,
        user=user,
        question_id=question_id.strip(),
    )


@router.patch(
    "/questions/{question_id}",
    response_model=QuestionRead,
)
def edit_question(
    payload: QuestionUpdate,
    question_id: str = Path(..., min_length=1, max_length=64),
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_qa_learner),
) -> QuestionRead:
    return QuestionsService.edit_question(
        db,
        user=user,
        question_id=question_id.strip(),
        payload=payload,
    )


@router.post(
    "/questions/{question_id}/replies",
    response_model=QuestionRead,
    status_code=status.HTTP_201_CREATED,
)
def add_learner_reply(
    payload: QuestionReplyCreate,
    question_id: str = Path(..., min_length=1, max_length=64),
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_qa_learner),
) -> QuestionRead:
    return QuestionsService.add_learner_reply(
        db,
        user=user,
        question_id=question_id.strip(),
        payload=payload,
    )


@router.patch(
    "/questions/{question_id}/replies/{reply_id}",
    response_model=QuestionRead,
)
def edit_reply(
    payload: QuestionReplyUpdate,
    question_id: str = Path(..., min_length=1, max_length=64),
    reply_id: str = Path(..., min_length=1, max_length=64),
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(get_authenticated_user),
) -> QuestionRead:
    return QuestionsService.edit_reply(
        db,
        user=user,
        question_id=question_id.strip(),
        reply_id=reply_id.strip(),
        payload=payload,
    )


@router.patch(
    "/questions/{question_id}/status",
    response_model=QuestionRead,
)
def update_question_status(
    payload: QuestionStatusUpdate,
    question_id: str = Path(..., min_length=1, max_length=64),
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(get_authenticated_user),
) -> QuestionRead:
    return QuestionsService.update_question_status(
        db,
        user=user,
        question_id=question_id.strip(),
        payload=payload,
    )


@router.patch(
    "/questions/{question_id}/moderation",
    response_model=QuestionRead,
)
def update_question_moderation(
    payload: QuestionModerationUpdate,
    question_id: str = Path(..., min_length=1, max_length=64),
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_tutor_or_admin),
) -> QuestionRead:
    return QuestionsService.update_moderation_status(
        db,
        user=user,
        question_id=question_id.strip(),
        payload=payload,
    )
