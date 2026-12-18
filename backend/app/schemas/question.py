from datetime import datetime, timezone
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.schemas.question_reply import ModerationStatusType, QuestionReplyRead

VideoLanguageType = Literal["en", "kn", "mr"]
QuestionSourceType = Literal["in_video", "batch_qa"]
QuestionVisibilityType = Literal["private_instructor", "batch_private"]
QuestionStatusType = Literal["open", "answered", "resolved"]
RoutingStatusType = Literal["assigned", "assigned_group", "unassigned"]


def _ensure_utc_datetime(value: Any) -> Any:
    if isinstance(value, datetime):
        if value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value.astimezone(timezone.utc)
    return value


def _validate_question_content(value: str) -> str:
    cleaned = value.strip()
    if not cleaned:
        raise ValueError("Question content cannot be empty or whitespace only.")
    if len(cleaned) > 4000:
        raise ValueError("Question content cannot exceed 4000 characters.")
    return cleaned


def _validate_optional_title(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    if len(cleaned) > 200:
        raise ValueError("Question title cannot exceed 200 characters.")
    return cleaned


def _validate_timestamp_seconds(value: Any) -> int | None:
    if value is None:
        return None
    if isinstance(value, bool) or isinstance(value, float) or not isinstance(value, int):
        raise ValueError("Timestamp must be an integer number of seconds.")
    if value < 0 or value > 86400:
        raise ValueError("Timestamp must be between 0 and 86400 seconds.")
    return value


class QuestionCreateInVideo(BaseModel):
    title: str | None = Field(default=None, max_length=200)
    content: str = Field(..., min_length=1, max_length=4000)
    timestamp_seconds: int | None = Field(default=None, ge=0, le=86400)
    video_language: VideoLanguageType | None = Field(default=None)
    video_asset_id: str | None = Field(default=None, max_length=256)

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str | None) -> str | None:
        return _validate_optional_title(value)

    @field_validator("content")
    @classmethod
    def validate_content(cls, value: str) -> str:
        return _validate_question_content(value)

    @field_validator("timestamp_seconds", mode="before")
    @classmethod
    def validate_timestamp(cls, value: Any) -> int | None:
        return _validate_timestamp_seconds(value)


class QuestionCreateBatch(BaseModel):
    title: str | None = Field(default=None, max_length=200)
    content: str = Field(..., min_length=1, max_length=4000)
    lesson_id: str | None = Field(default=None, max_length=128)

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str | None) -> str | None:
        return _validate_optional_title(value)

    @field_validator("content")
    @classmethod
    def validate_content(cls, value: str) -> str:
        return _validate_question_content(value)


class QuestionUpdate(BaseModel):
    title: str | None = Field(default=None, max_length=200)
    content: str | None = Field(default=None, min_length=1, max_length=4000)
    timestamp_seconds: int | None = Field(default=None, ge=0, le=86400)

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str | None) -> str | None:
        return _validate_optional_title(value)

    @field_validator("content")
    @classmethod
    def validate_content(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _validate_question_content(value)

    @field_validator("timestamp_seconds", mode="before")
    @classmethod
    def validate_timestamp(cls, value: Any) -> int | None:
        return _validate_timestamp_seconds(value)

    @model_validator(mode="after")
    def validate_any_field_present(self) -> "QuestionUpdate":
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided for update.")
        return self


class QuestionRevisionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    question_id: str
    reply_id: str | None
    actor_user_id: str
    actor_role: str
    action: str
    previous_title: str | None
    previous_content: str | None
    previous_timestamp_seconds: int | None
    previous_status: str | None
    created_at: datetime

    @field_validator("created_at", mode="before")
    @classmethod
    def normalize_utc(cls, value: Any) -> Any:
        return _ensure_utc_datetime(value)


class QuestionStatusUpdate(BaseModel):
    status: Literal["open", "answered", "resolved"]


class QuestionModerationUpdate(BaseModel):
    moderation_status: Literal["approved", "flagged", "rejected", "pending_review"]


class QuestionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    author_user_id: str
    author_name: str | None
    course_id: str
    lesson_id: str | None
    video_asset_id: str | None
    video_language: str | None
    timestamp_seconds: int | None
    batch_id: str | None
    title: str | None
    content: str
    source: QuestionSourceType
    visibility: QuestionVisibilityType
    status: QuestionStatusType
    moderation_status: ModerationStatusType
    routing_status: RoutingStatusType
    assigned_instructor_id: str | None
    created_at: datetime
    updated_at: datetime
    answered_at: datetime | None
    edited_at: datetime | None = None
    edit_count: int = 0
    needs_instructor_review: bool = False
    last_reply_at: datetime | None = None
    replies: list[QuestionReplyRead] = Field(default_factory=list)
    revisions: list[QuestionRevisionRead] = Field(default_factory=list)

    @field_validator("created_at", "updated_at", "answered_at", "edited_at", "last_reply_at", mode="before")
    @classmethod
    def normalize_utc(cls, value: Any) -> Any:
        return _ensure_utc_datetime(value)


class QuestionListResponse(BaseModel):
    items: list[QuestionRead]
    total: int
    limit: int
    offset: int


class TutorInboxStats(BaseModel):
    total: int
    open_count: int
    answered_count: int
    resolved_count: int
    in_video_count: int
    batch_qa_count: int
    pending_moderation_count: int


class RecurringQuestionGroup(BaseModel):
    group_key: str
    representative_title: str
    course_id: str
    lesson_id: str | None = None
    question_count: int
    distinct_learner_count: int
    batches: list[str] = Field(default_factory=list)
    question_ids: list[str] = Field(default_factory=list)


class TutorInboxResponse(BaseModel):
    items: list[QuestionRead]
    total: int
    limit: int
    offset: int
    stats: TutorInboxStats
    recurring_groups: list[RecurringQuestionGroup] = Field(default_factory=list)


class TutorBulkReplyCreate(BaseModel):
    question_ids: list[str] = Field(..., min_length=1, max_length=50)
    content: str = Field(..., min_length=1, max_length=4000)

    @field_validator("question_ids")
    @classmethod
    def validate_question_ids(cls, value: list[str]) -> list[str]:
        cleaned: list[str] = []
        seen: set[str] = set()
        for item in value:
            qid = item.strip()
            if qid and qid not in seen:
                seen.add(qid)
                cleaned.append(qid)
        if not cleaned:
            raise ValueError("At least one valid question ID must be selected.")
        return cleaned

    @field_validator("content")
    @classmethod
    def validate_content(cls, value: str) -> str:
        return _validate_question_content(value)


class TutorBulkReplyItemResult(BaseModel):
    question_id: str
    status: Literal["succeeded", "failed"]
    reply_id: str | None = None
    question_status: QuestionStatusType | None = None
    error: str | None = None


class TutorBulkReplyResponse(BaseModel):
    total_requested: int
    succeeded_count: int
    failed_count: int
    results: list[TutorBulkReplyItemResult]
    updated_questions: list[QuestionRead] = Field(default_factory=list)


class AdminCourseQuestionSummary(BaseModel):
    course_id: str
    total: int
    open_count: int
    answered_count: int
    resolved_count: int
    unassigned_count: int
    pending_moderation_count: int


class AdminQuestionsSummaryResponse(BaseModel):
    total_questions: int
    unassigned_questions: int
    open_questions: int
    answered_questions: int
    resolved_questions: int
    pending_moderation_questions: int
    by_course: list[AdminCourseQuestionSummary]
