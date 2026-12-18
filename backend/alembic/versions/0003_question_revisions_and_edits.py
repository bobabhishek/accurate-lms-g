"""add question edits, revision history, and review flags

Revision ID: 0003_question_revisions_edits
Revises: 0002_questions_and_replies
Create Date: 2026-12-18 10:00:00.000000+00:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0003_question_revisions_edits"
down_revision: Union[str, Sequence[str], None] = "0002_questions_and_replies"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("questions", sa.Column("edited_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("questions", sa.Column("edit_count", sa.Integer(), nullable=False, server_default="0"))
    op.add_column(
        "questions",
        sa.Column("needs_instructor_review", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.add_column("questions", sa.Column("last_reply_at", sa.DateTime(timezone=True), nullable=True))
    op.create_index(
        "ix_questions_course_source_status_created",
        "questions",
        ["course_id", "source", "status", "created_at"],
        unique=False,
    )

    op.add_column("question_replies", sa.Column("edited_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("question_replies", sa.Column("edit_count", sa.Integer(), nullable=False, server_default="0"))

    op.create_table(
        "question_revisions",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("question_id", sa.String(length=36), nullable=False),
        sa.Column("reply_id", sa.String(length=36), nullable=True),
        sa.Column("actor_user_id", sa.String(length=128), nullable=False),
        sa.Column("actor_role", sa.String(length=32), nullable=False),
        sa.Column("action", sa.String(length=48), nullable=False),
        sa.Column("previous_title", sa.String(length=200), nullable=True),
        sa.Column("previous_content", sa.Text(), nullable=True),
        sa.Column("previous_timestamp_seconds", sa.Integer(), nullable=True),
        sa.Column("previous_status", sa.String(length=32), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["question_id"], ["questions.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["reply_id"], ["question_replies.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_question_revisions_question_created",
        "question_revisions",
        ["question_id", "created_at"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_question_revisions_question_created", table_name="question_revisions")
    op.drop_table("question_revisions")

    op.drop_column("question_replies", "edit_count")
    op.drop_column("question_replies", "edited_at")

    op.drop_index("ix_questions_course_source_status_created", table_name="questions")
    op.drop_column("questions", "last_reply_at")
    op.drop_column("questions", "needs_instructor_review")
    op.drop_column("questions", "edit_count")
    op.drop_column("questions", "edited_at")
