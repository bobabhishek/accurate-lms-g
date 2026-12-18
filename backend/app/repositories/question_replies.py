from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.question import Question
from app.models.question_reply import QuestionReply
from app.models.question_revision import QuestionRevision
from app.repositories.questions import QuestionsRepository


class QuestionRepliesRepository:
    @staticmethod
    def get_by_id(db: Session, *, reply_id: str) -> QuestionReply | None:
        stmt = select(QuestionReply).where(QuestionReply.id == reply_id)
        return db.execute(stmt).scalar_one_or_none()

    @staticmethod
    def create_reply_and_update_question(
        db: Session,
        *,
        question: Question,
        author_user_id: str,
        author_name: str | None,
        author_role: str,
        is_instructor_answer: bool,
        content: str,
        moderation_status: str,
    ) -> tuple[QuestionReply, Question]:
        now = datetime.now(timezone.utc)
        reply = QuestionReply(
            question_id=question.id,
            author_user_id=author_user_id,
            author_name=author_name,
            author_role=author_role,
            is_instructor_answer=is_instructor_answer,
            content=content,
            moderation_status=moderation_status,
        )
        db.add(reply)

        if is_instructor_answer:
            if question.status == "open":
                question.status = "answered"
            if question.answered_at is None:
                question.answered_at = now
            question.needs_instructor_review = False
            if question.routing_status == "unassigned":
                question.routing_status = "assigned"
                question.assigned_instructor_id = author_user_id
        else:
            if question.status in ("answered", "resolved"):
                question.status = "open"
                question.needs_instructor_review = True

        question.last_reply_at = now
        question.updated_at = now
        db.add(question)

        db.commit()
        db.refresh(reply)
        updated_question = QuestionsRepository.get_by_id(db, question_id=question.id) or question
        return reply, updated_question

    @staticmethod
    def edit_reply(
        db: Session,
        *,
        question: Question,
        reply: QuestionReply,
        actor_user_id: str,
        actor_role: str,
        content: str,
    ) -> Question:
        now = datetime.now(timezone.utc)
        if content != reply.content:
            db.add(
                QuestionRevision(
                    question_id=question.id,
                    reply_id=reply.id,
                    actor_user_id=actor_user_id,
                    actor_role=actor_role,
                    action="reply_edited",
                    previous_content=reply.content,
                    created_at=now,
                )
            )
            reply.content = content
            reply.edited_at = now
            reply.edit_count = (reply.edit_count or 0) + 1
            reply.updated_at = now
            if question.source == "batch_qa" and actor_role == "learner" and reply.moderation_status == "approved":
                reply.moderation_status = "pending_review"
            db.add(reply)

            question.updated_at = now
            db.add(question)
            db.commit()
        return QuestionsRepository.get_by_id(db, question_id=question.id) or question
