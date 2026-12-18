from fastapi import APIRouter, Depends, Path, Query, Response, status
from sqlalchemy.orm import Session

from app.api.dependencies import require_learner
from app.core.config import get_settings
from app.core.security import AuthenticatedUser
from app.db.session import get_db
from app.schemas.personal_note import (
    PersonalNoteCreate,
    PersonalNoteListResponse,
    PersonalNoteRead,
    PersonalNoteUpdate,
)
from app.services.personal_notes import PersonalNotesService

router = APIRouter(tags=["personal-notes"])


@router.get(
    "/courses/{course_id}/lessons/{lesson_id}/notes",
    response_model=PersonalNoteListResponse,
)
def list_lesson_personal_notes(
    course_id: str = Path(..., min_length=1, max_length=128),
    lesson_id: str = Path(..., min_length=1, max_length=128),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_learner),
) -> PersonalNoteListResponse:
    settings = get_settings()
    bounded_limit = min(limit, settings.personal_notes_max_limit)
    items, total = PersonalNotesService.list_notes(
        db,
        user=user,
        course_id=course_id.strip(),
        lesson_id=lesson_id.strip(),
        limit=bounded_limit,
        offset=offset,
    )
    return PersonalNoteListResponse(
        items=[PersonalNoteRead.model_validate(item) for item in items],
        total=total,
        limit=bounded_limit,
        offset=offset,
    )


@router.post(
    "/courses/{course_id}/lessons/{lesson_id}/notes",
    response_model=PersonalNoteRead,
    status_code=status.HTTP_201_CREATED,
)
def create_lesson_personal_note(
    payload: PersonalNoteCreate,
    course_id: str = Path(..., min_length=1, max_length=128),
    lesson_id: str = Path(..., min_length=1, max_length=128),
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_learner),
) -> PersonalNoteRead:
    note = PersonalNotesService.create_note(
        db,
        user=user,
        course_id=course_id.strip(),
        lesson_id=lesson_id.strip(),
        payload=payload,
    )
    return PersonalNoteRead.model_validate(note)


@router.patch(
    "/notes/{note_id}",
    response_model=PersonalNoteRead,
)
def update_personal_note(
    payload: PersonalNoteUpdate,
    note_id: str = Path(..., min_length=1, max_length=64),
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_learner),
) -> PersonalNoteRead:
    note = PersonalNotesService.update_note(
        db,
        user=user,
        note_id=note_id.strip(),
        payload=payload,
    )
    return PersonalNoteRead.model_validate(note)


@router.delete(
    "/notes/{note_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_personal_note(
    note_id: str = Path(..., min_length=1, max_length=64),
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_learner),
) -> Response:
    PersonalNotesService.delete_note(
        db,
        user=user,
        note_id=note_id.strip(),
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)
