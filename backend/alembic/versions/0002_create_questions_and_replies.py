"""create questions and question_replies tables

Revision ID: 0002_questions_and_replies
Revises: 0001_personal_notes
Create Date: 2026-12-18 08:35:00.000000+00:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0002_questions_and_replies"
down_revision: Union[str, Sequence[str], None] = "0001_personal_notes"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "questions",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("author_user_id", sa.String(length=128), nullable=False),
        sa.Column("author_name", sa.String(length=128), nullable=True),
        sa.Column("course_id", sa.String(length=128), nullable=False),
        sa.Column("lesson_id", sa.String(length=128), nullable=True),
        sa.Column("video_asset_id", sa.String(length=256), nullable=True),
        sa.Column("video_language", sa.String(length=8), nullable=True),
        sa.Column("timestamp_seconds", sa.Integer(), nullable=True),
        sa.Column("batch_id", sa.String(length=128), nullable=True),
        sa.Column("title", sa.String(length=200), nullable=True),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("source", sa.String(length=32), nullable=False),
        sa.Column("visibility", sa.String(length=32), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False),
        sa.Column("moderation_status", sa.String(length=32), nullable=False),
        sa.Column("routing_status", sa.String(length=32), nullable=False),
        sa.Column("assigned_instructor_id", sa.String(length=128), nullable=True),
        sa.Column("routed_instructor_ids_json", sa.Text(), nullable=True),
        sa.Column("topic_cluster_id", sa.String(length=64), nullable=True),
        sa.Column("consolidated_reply_id", sa.String(length=36), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("answered_at", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_questions_author_course", "questions", ["author_user_id", "course_id"], unique=False)
    op.create_index("ix_questions_course_lesson", "questions", ["course_id", "lesson_id"], unique=False)
    op.create_index("ix_questions_course_batch", "questions", ["course_id", "batch_id"], unique=False)
    op.create_index("ix_questions_status", "questions", ["status"], unique=False)
    op.create_index("ix_questions_routing", "questions", ["routing_status", "assigned_instructor_id"], unique=False)
    op.create_index("ix_questions_created_at", "questions", ["created_at"], unique=False)

    op.create_table(
        "question_replies",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("question_id", sa.String(length=36), nullable=False),
        sa.Column("author_user_id", sa.String(length=128), nullable=False),
        sa.Column("author_name", sa.String(length=128), nullable=True),
        sa.Column("author_role", sa.String(length=32), nullable=False),
        sa.Column("is_instructor_answer", sa.Boolean(), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("moderation_status", sa.String(length=32), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["question_id"], ["questions.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_question_replies_question_created", "question_replies", ["question_id", "created_at"], unique=False)
    op.create_index("ix_question_replies_author", "question_replies", ["author_user_id"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_question_replies_author", table_name="question_replies")
    op.drop_index("ix_question_replies_question_created", table_name="question_replies")
    op.drop_table("question_replies")

    op.drop_index("ix_questions_created_at", table_name="questions")
    op.drop_index("ix_questions_routing", table_name="questions")
    op.drop_index("ix_questions_status", table_name="questions")
    op.drop_index("ix_questions_course_batch", table_name="questions")
    op.drop_index("ix_questions_course_lesson", table_name="questions")
    op.drop_index("ix_questions_author_course", table_name="questions")
    op.drop_table("questions")
