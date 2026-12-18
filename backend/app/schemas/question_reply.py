from datetime import datetime, timezone
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


AuthorRoleType = Literal["learner", "tutor", "admin"]
ModerationStatusType = Literal["unscreened", "pending_review", "approved", "flagged", "rejected"]


def _ensure_utc_datetime(value: Any) -> Any:
    if isinstance(value, datetime):
        if value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value.astimezone(timezone.utc)
    return value


def _validate_reply_content(value: str) -> str:
    cleaned = value.strip()
    if not cleaned:
        raise ValueError("Reply content cannot be empty or whitespace only.")
    if len(cleaned) > 4000:
        raise ValueError("Reply content cannot exceed 4000 characters.")
    return cleaned


class QuestionReplyCreate(BaseModel):
    content: str = Field(..., min_length=1, max_length=4000)

    @field_validator("content")
    @classmethod
    def validate_content(cls, value: str) -> str:
        return _validate_reply_content(value)


class QuestionReplyUpdate(BaseModel):
    content: str = Field(..., min_length=1, max_length=4000)

    @field_validator("content")
    @classmethod
    def validate_content(cls, value: str) -> str:
        return _validate_reply_content(value)


class QuestionReplyRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    question_id: str
    author_user_id: str
    author_name: str | None
    author_role: AuthorRoleType
    is_instructor_answer: bool
    content: str
    moderation_status: ModerationStatusType
    created_at: datetime
    updated_at: datetime
    edited_at: datetime | None = None
    edit_count: int = 0

    @field_validator("created_at", "updated_at", "edited_at", mode="before")
    @classmethod
    def normalize_utc(cls, value: Any) -> Any:
        return _ensure_utc_datetime(value)
