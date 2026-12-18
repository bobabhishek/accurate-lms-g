from datetime import datetime, timezone
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


VideoLanguageType = Literal["en", "kn", "mr"]


def _validate_note_content(value: str) -> str:
    cleaned = value.strip()
    if not cleaned:
        raise ValueError("Note content cannot be empty or whitespace only.")
    if len(cleaned) > 4000:
        raise ValueError("Note content cannot exceed 4000 characters.")
    return cleaned


def _validate_timestamp_seconds(value: Any) -> int | None:
    if value is None:
        return None
    if isinstance(value, bool):
        raise ValueError("Timestamp must be an integer number of seconds.")
    if isinstance(value, float):
        raise ValueError("Timestamp must be a whole number of seconds.")
    if not isinstance(value, int):
        raise ValueError("Timestamp must be an integer number of seconds.")
    if value < 0 or value > 86400:
        raise ValueError("Timestamp must be between 0 and 86400 seconds.")
    return value


def _ensure_utc_datetime(value: Any) -> Any:
    if isinstance(value, datetime):
        if value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value.astimezone(timezone.utc)
    return value


class PersonalNoteCreate(BaseModel):
    content: str = Field(..., min_length=1, max_length=4000)
    timestamp_seconds: int | None = Field(default=None, ge=0, le=86400)
    video_language: VideoLanguageType | None = Field(default=None)

    @field_validator("content")
    @classmethod
    def validate_content(cls, value: str) -> str:
        return _validate_note_content(value)

    @field_validator("timestamp_seconds", mode="before")
    @classmethod
    def validate_timestamp(cls, value: Any) -> int | None:
        return _validate_timestamp_seconds(value)


class PersonalNoteUpdate(BaseModel):
    content: str | None = Field(default=None, min_length=1, max_length=4000)
    timestamp_seconds: int | None = Field(default=None, ge=0, le=86400)
    video_language: VideoLanguageType | None = Field(default=None)

    @field_validator("content")
    @classmethod
    def validate_content(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _validate_note_content(value)

    @field_validator("timestamp_seconds", mode="before")
    @classmethod
    def validate_timestamp(cls, value: Any) -> int | None:
        return _validate_timestamp_seconds(value)

    @model_validator(mode="after")
    def validate_any_field_present(self) -> "PersonalNoteUpdate":
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided for update.")
        return self


class PersonalNoteRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    owner_user_id: str
    course_id: str
    lesson_id: str
    content: str
    timestamp_seconds: int | None
    video_language: str | None
    created_at: datetime
    updated_at: datetime

    @field_validator("created_at", "updated_at", mode="before")
    @classmethod
    def normalize_utc(cls, value: Any) -> Any:
        return _ensure_utc_datetime(value)


class PersonalNoteListResponse(BaseModel):
    items: list[PersonalNoteRead]
    total: int
    limit: int
    offset: int
