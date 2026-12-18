from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.personal_note import PersonalNote


class PersonalNotesRepository:
    @staticmethod
    def list_by_owner_and_lesson(
        db: Session,
        *,
        owner_user_id: str,
        course_id: str,
        lesson_id: str,
        limit: int,
        offset: int,
    ) -> tuple[list[PersonalNote], int]:
        base_filter = (
            PersonalNote.owner_user_id == owner_user_id,
            PersonalNote.course_id == course_id,
            PersonalNote.lesson_id == lesson_id,
        )
        total_stmt = select(func.count(PersonalNote.id)).where(*base_filter)
        total = int(db.execute(total_stmt).scalar_one())

        items_stmt = (
            select(PersonalNote)
            .where(*base_filter)
            .order_by(PersonalNote.created_at.desc(), PersonalNote.id.desc())
            .limit(limit)
            .offset(offset)
        )
        items = list(db.execute(items_stmt).scalars().all())
        return items, total

    @staticmethod
    def get_by_id(db: Session, *, note_id: str) -> PersonalNote | None:
        stmt = select(PersonalNote).where(PersonalNote.id == note_id)
        return db.execute(stmt).scalar_one_or_none()

    @staticmethod
    def create(
        db: Session,
        *,
        owner_user_id: str,
        course_id: str,
        lesson_id: str,
        content: str,
        timestamp_seconds: int | None,
        video_language: str | None,
    ) -> PersonalNote:
        note = PersonalNote(
            owner_user_id=owner_user_id,
            course_id=course_id,
            lesson_id=lesson_id,
            content=content,
            timestamp_seconds=timestamp_seconds,
            video_language=video_language,
        )
        db.add(note)
        db.commit()
        db.refresh(note)
        return note

    @staticmethod
    def update(
        db: Session,
        *,
        note: PersonalNote,
        fields_set: set[str],
        content: str | None,
        timestamp_seconds: int | None,
        video_language: str | None,
    ) -> PersonalNote:
        if "content" in fields_set and content is not None:
            note.content = content
        if "timestamp_seconds" in fields_set:
            note.timestamp_seconds = timestamp_seconds
            if timestamp_seconds is None and "video_language" not in fields_set:
                note.video_language = None
        if "video_language" in fields_set:
            note.video_language = video_language
        note.updated_at = datetime.now(timezone.utc)
        db.add(note)
        db.commit()
        db.refresh(note)
        return note

    @staticmethod
    def delete(db: Session, *, note: PersonalNote) -> None:
        db.delete(note)
        db.commit()
