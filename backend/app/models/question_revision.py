from datetime import datetime, timezone
from typing import TYPE_CHECKING
import uuid

from sqlalchemy import DateTime, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.question import Question


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


class QuestionRevision(Base):
    """Audit/revision history for edits, status changes, and moderation updates."""

    __tablename__ = "question_revisions"

    id: Mapped[str] = mapped_column(
        String(36),
        primary_key=True,
        default=lambda: str(uuid.uuid4()),
    )
    question_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("questions.id", ondelete="CASCADE"),
        nullable=False,
    )
    reply_id: Mapped[str | None] = mapped_column(
        String(36),
        ForeignKey("question_replies.id", ondelete="CASCADE"),
        nullable=True,
    )
    actor_user_id: Mapped[str] = mapped_column(String(128), nullable=False)
    actor_role: Mapped[str] = mapped_column(String(32), nullable=False)
    action: Mapped[str] = mapped_column(String(48), nullable=False)
    previous_title: Mapped[str | None] = mapped_column(String(200), nullable=True)
    previous_content: Mapped[str | None] = mapped_column(Text, nullable=True)
    previous_timestamp_seconds: Mapped[int | None] = mapped_column(Integer, nullable=True)
    previous_status: Mapped[str | None] = mapped_column(String(32), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=_utc_now,
    )

    question: Mapped["Question"] = relationship("Question", back_populates="revisions")

    __table_args__ = (
        Index("ix_question_revisions_question_created", "question_id", "created_at"),
    )
