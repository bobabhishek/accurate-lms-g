from datetime import datetime, timezone
import uuid

from sqlalchemy import DateTime, Index, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


class PersonalNote(Base):
    """
    Private learner study note attached to a specific course and lesson.

    Note on future PostgreSQL / shared LMS schema migration:
    Once canonical `users`, `courses`, and `lessons` tables are migrated from
    the existing Next.js JSON store into PostgreSQL, add foreign-key
    constraints on `owner_user_id`, `course_id`, and `lesson_id`.
    """

    __tablename__ = "personal_notes"

    id: Mapped[str] = mapped_column(
        String(36),
        primary_key=True,
        default=lambda: str(uuid.uuid4()),
    )
    owner_user_id: Mapped[str] = mapped_column(String(128), nullable=False)
    course_id: Mapped[str] = mapped_column(String(128), nullable=False)
    lesson_id: Mapped[str] = mapped_column(String(128), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    timestamp_seconds: Mapped[int | None] = mapped_column(Integer, nullable=True)
    video_language: Mapped[str | None] = mapped_column(String(8), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=_utc_now,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=_utc_now,
        onupdate=_utc_now,
    )

    __table_args__ = (
        Index(
            "ix_personal_notes_owner_course_lesson",
            "owner_user_id",
            "course_id",
            "lesson_id",
        ),
    )
