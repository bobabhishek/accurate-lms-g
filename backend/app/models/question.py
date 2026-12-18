from datetime import datetime, timezone
from typing import TYPE_CHECKING
import uuid

from sqlalchemy import Boolean, DateTime, Index, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.question_reply import QuestionReply
    from app.models.question_revision import QuestionRevision


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Question(Base):
    """
    Shared Q&A question entity supporting:
    - F-13 In-Video Questions (`source='in_video'`, `visibility='private_instructor'`)
    - F-14 Private Batch-Wise Q&A (`source='batch_qa'`, `visibility='batch_private'`)

    Prepared for future Area 5 (moderation & topic clustering) and Area 6
    (consolidated instructor replies & analytics) without modifying existing
    PersonalNote records.
    """

    __tablename__ = "questions"

    id: Mapped[str] = mapped_column(
        String(36),
        primary_key=True,
        default=lambda: str(uuid.uuid4()),
    )
    author_user_id: Mapped[str] = mapped_column(String(128), nullable=False)
    author_name: Mapped[str | None] = mapped_column(String(128), nullable=True)

    course_id: Mapped[str] = mapped_column(String(128), nullable=False)
    lesson_id: Mapped[str | None] = mapped_column(String(128), nullable=True)
    video_asset_id: Mapped[str | None] = mapped_column(String(256), nullable=True)
    video_language: Mapped[str | None] = mapped_column(String(8), nullable=True)
    timestamp_seconds: Mapped[int | None] = mapped_column(Integer, nullable=True)

    batch_id: Mapped[str | None] = mapped_column(String(128), nullable=True)

    title: Mapped[str | None] = mapped_column(String(200), nullable=True)
    content: Mapped[str] = mapped_column(Text, nullable=False)

    source: Mapped[str] = mapped_column(String(32), nullable=False)
    visibility: Mapped[str] = mapped_column(String(32), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="open")
    moderation_status: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        default="unscreened",
    )

    routing_status: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        default="unassigned",
    )
    assigned_instructor_id: Mapped[str | None] = mapped_column(String(128), nullable=True)
    routed_instructor_ids_json: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Future F-16 / F-17 hooks
    topic_cluster_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    consolidated_reply_id: Mapped[str | None] = mapped_column(String(36), nullable=True)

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
    answered_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
    edited_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
    edit_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    needs_instructor_review: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    last_reply_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    replies: Mapped[list["QuestionReply"]] = relationship(
        "QuestionReply",
        back_populates="question",
        cascade="all, delete-orphan",
        order_by="QuestionReply.created_at.asc(), QuestionReply.id.asc()",
    )
    revisions: Mapped[list["QuestionRevision"]] = relationship(
        "QuestionRevision",
        back_populates="question",
        cascade="all, delete-orphan",
        order_by="QuestionRevision.created_at.desc(), QuestionRevision.id.desc()",
    )

    __table_args__ = (
        Index("ix_questions_author_course", "author_user_id", "course_id"),
        Index("ix_questions_course_lesson", "course_id", "lesson_id"),
        Index("ix_questions_course_batch", "course_id", "batch_id"),
        Index("ix_questions_status", "status"),
        Index("ix_questions_routing", "routing_status", "assigned_instructor_id"),
        Index("ix_questions_created_at", "created_at"),
    )
