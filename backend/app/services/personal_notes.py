from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.logging import logger
from app.core.security import AuthenticatedUser
from app.models.personal_note import PersonalNote
from app.repositories.personal_notes import PersonalNotesRepository
from app.schemas.personal_note import PersonalNoteCreate, PersonalNoteUpdate


def _verify_lesson_scope(user: AuthenticatedUser, course_id: str, lesson_id: str) -> None:
    if user.scoped_course_id is not None and user.scoped_course_id != course_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Course scope mismatch for this request.",
        )
    if user.scoped_lesson_id is not None and user.scoped_lesson_id != lesson_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Lesson scope mismatch for this request.",
        )
    if user.enrolled_course_ids and course_id not in user.enrolled_course_ids:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not enrolled in this course.",
        )


def _get_owned_note_or_404(db: Session, user: AuthenticatedUser, note_id: str) -> PersonalNote:
    if user.scoped_note_id is not None and user.scoped_note_id != note_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Note scope mismatch for this request.",
        )
    note = PersonalNotesRepository.get_by_id(db, note_id=note_id)
    if note is None or note.owner_user_id != user.user_id:
        # Return 404 for both missing and non-owned notes to avoid leaking existence.
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Personal note not found.",
        )
    # Verify access against the note's stored course/lesson context rather than browser-supplied context.
    _verify_lesson_scope(user, note.course_id, note.lesson_id)
    return note


class PersonalNotesService:
    @staticmethod
    def list_notes(
        db: Session,
        *,
        user: AuthenticatedUser,
        course_id: str,
        lesson_id: str,
        limit: int,
        offset: int,
    ) -> tuple[list[PersonalNote], int]:
        _verify_lesson_scope(user, course_id, lesson_id)
        return PersonalNotesRepository.list_by_owner_and_lesson(
            db,
            owner_user_id=user.user_id,
            course_id=course_id,
            lesson_id=lesson_id,
            limit=limit,
            offset=offset,
        )

    @staticmethod
    def create_note(
        db: Session,
        *,
        user: AuthenticatedUser,
        course_id: str,
        lesson_id: str,
        payload: PersonalNoteCreate,
    ) -> PersonalNote:
        _verify_lesson_scope(user, course_id, lesson_id)
        note = PersonalNotesRepository.create(
            db,
            owner_user_id=user.user_id,
            course_id=course_id,
            lesson_id=lesson_id,
            content=payload.content,
            timestamp_seconds=payload.timestamp_seconds,
            video_language=payload.video_language,
        )
        logger.info(
            "Personal note created id=%s owner=%s course=%s lesson=%s",
            note.id,
            user.user_id,
            course_id,
            lesson_id,
        )
        return note

    @staticmethod
    def update_note(
        db: Session,
        *,
        user: AuthenticatedUser,
        note_id: str,
        payload: PersonalNoteUpdate,
    ) -> PersonalNote:
        note = _get_owned_note_or_404(db, user, note_id)
        updated = PersonalNotesRepository.update(
            db,
            note=note,
            fields_set=set(payload.model_fields_set),
            content=payload.content,
            timestamp_seconds=payload.timestamp_seconds,
            video_language=payload.video_language,
        )
        logger.info(
            "Personal note updated id=%s owner=%s course=%s lesson=%s",
            updated.id,
            user.user_id,
            updated.course_id,
            updated.lesson_id,
        )
        return updated

    @staticmethod
    def delete_note(
        db: Session,
        *,
        user: AuthenticatedUser,
        note_id: str,
    ) -> None:
        note = _get_owned_note_or_404(db, user, note_id)
        course_id = note.course_id
        lesson_id = note.lesson_id
        PersonalNotesRepository.delete(db, note=note)
        logger.info(
            "Personal note deleted id=%s owner=%s course=%s lesson=%s",
            note_id,
            user.user_id,
            course_id,
            lesson_id,
        )
