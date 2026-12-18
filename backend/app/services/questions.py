from datetime import datetime

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.logging import logger
from app.core.security import AuthenticatedUser
from app.models.question import Question
from app.models.question_reply import QuestionReply
from app.repositories.question_replies import QuestionRepliesRepository
from app.repositories.questions import QuestionsRepository
from app.schemas.question import (
    AdminQuestionsSummaryResponse,
    QuestionCreateBatch,
    QuestionCreateInVideo,
    QuestionModerationUpdate,
    QuestionRead,
    QuestionStatusUpdate,
    QuestionUpdate,
    RecurringQuestionGroup,
    TutorBulkReplyCreate,
    TutorBulkReplyItemResult,
    TutorBulkReplyResponse,
    TutorInboxStats,
)
from app.schemas.question_reply import QuestionReplyCreate, QuestionReplyRead, QuestionReplyUpdate
from app.services.batch_access import BatchAccessService
from app.services.instructor_routing import InstructorRoutingService
from app.services.recurring_questions import RecurringQuestionsService


def _verify_lesson_scope(user: AuthenticatedUser, course_id: str, lesson_id: str) -> None:
    if user.scoped_course_id is not None and user.scoped_course_id != course_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Course scope mismatch for this request.",
        )
    if user.scoped_lesson_id is not None and user.scoped_lesson_id != lesson_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Lesson scope mismatch for this request.",
        )
    if course_id not in user.enrolled_course_ids:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not enrolled in this course.",
        )


def _filter_visible_replies(
    question: Question,
    *,
    viewer_user_id: str,
    include_unapproved: bool,
) -> QuestionRead:
    data = QuestionRead.model_validate(question)
    if include_unapproved or question.source == "in_video":
        return data
    visible_replies = [
        r
        for r in data.replies
        if r.moderation_status == "approved" or r.author_user_id == viewer_user_id
    ]
    return data.model_copy(update={"replies": visible_replies})


class QuestionsService:
    @staticmethod
    def create_in_video_question(
        db: Session,
        *,
        user: AuthenticatedUser,
        course_id: str,
        lesson_id: str,
        payload: QuestionCreateInVideo,
    ) -> QuestionRead:
        _verify_lesson_scope(user, course_id, lesson_id)
        routing = InstructorRoutingService.resolve_routing(user.course_assigned_tutor_ids)
        batch_id = user.eligible_batch_ids[0] if user.eligible_batch_ids else None

        question = QuestionsRepository.create(
            db,
            author_user_id=user.user_id,
            author_name=user.user_name,
            course_id=course_id,
            lesson_id=lesson_id,
            video_asset_id=payload.video_asset_id,
            video_language=payload.video_language,
            timestamp_seconds=payload.timestamp_seconds,
            batch_id=batch_id,
            title=payload.title,
            content=payload.content,
            source="in_video",
            visibility="private_instructor",
            status="open",
            moderation_status="unscreened",
            routing_status=routing.routing_status,
            assigned_instructor_id=routing.assigned_instructor_id,
            routed_instructor_ids_json=routing.routed_instructor_ids_json,
        )

        logger.info(
            "Question created id=%s source=in_video author=%s course=%s lesson=%s routing=%s",
            question.id,
            user.user_id,
            course_id,
            lesson_id,
            routing.routing_status,
        )
        if routing.routing_status == "unassigned":
            logger.warning(
                "Instructor assignment missing for question=%s course=%s",
                question.id,
                course_id,
            )
        else:
            logger.info(
                "Instructor routing resolved question=%s course=%s routing=%s instructor=%s",
                question.id,
                course_id,
                routing.routing_status,
                routing.assigned_instructor_id or "group",
            )

        return QuestionRead.model_validate(question)

    @staticmethod
    def list_in_video_questions(
        db: Session,
        *,
        user: AuthenticatedUser,
        course_id: str,
        lesson_id: str,
        limit: int,
        offset: int,
    ) -> tuple[list[QuestionRead], int]:
        _verify_lesson_scope(user, course_id, lesson_id)
        items, total = QuestionsRepository.list_in_video_for_learner(
            db,
            author_user_id=user.user_id,
            course_id=course_id,
            lesson_id=lesson_id,
            limit=limit,
            offset=offset,
        )
        return [QuestionRead.model_validate(q) for q in items], total

    @staticmethod
    def create_batch_question(
        db: Session,
        *,
        user: AuthenticatedUser,
        course_id: str,
        batch_id: str,
        payload: QuestionCreateBatch,
    ) -> QuestionRead:
        BatchAccessService.verify_learner_batch_access(
            user,
            course_id=course_id,
            batch_id=batch_id,
        )
        routing = InstructorRoutingService.resolve_routing(user.course_assigned_tutor_ids)

        question = QuestionsRepository.create(
            db,
            author_user_id=user.user_id,
            author_name=user.user_name,
            course_id=course_id,
            lesson_id=payload.lesson_id,
            video_asset_id=None,
            video_language=None,
            timestamp_seconds=None,
            batch_id=batch_id,
            title=payload.title,
            content=payload.content,
            source="batch_qa",
            visibility="batch_private",
            status="open",
            moderation_status="pending_review",
            routing_status=routing.routing_status,
            assigned_instructor_id=routing.assigned_instructor_id,
            routed_instructor_ids_json=routing.routed_instructor_ids_json,
        )

        logger.info(
            "Question created id=%s source=batch_qa author=%s course=%s batch=%s routing=%s moderation=pending_review",
            question.id,
            user.user_id,
            course_id,
            batch_id,
            routing.routing_status,
        )
        if routing.routing_status == "unassigned":
            logger.warning(
                "Instructor assignment missing for batch question=%s course=%s batch=%s",
                question.id,
                course_id,
                batch_id,
            )

        return QuestionRead.model_validate(question)

    @staticmethod
    def list_batch_questions(
        db: Session,
        *,
        user: AuthenticatedUser,
        course_id: str,
        batch_id: str,
        status_filter: str | None,
        search: str | None,
        limit: int,
        offset: int,
    ) -> tuple[list[QuestionRead], int]:
        include_unapproved = False
        if user.role == "tutor":
            InstructorRoutingService.verify_tutor_course_access(user, course_id)
            include_unapproved = True
        elif user.role == "admin":
            include_unapproved = True
        else:
            BatchAccessService.verify_learner_batch_access(
                user,
                course_id=course_id,
                batch_id=batch_id,
            )

        items, total = QuestionsRepository.list_batch_questions(
            db,
            course_id=course_id,
            batch_id=batch_id,
            viewer_user_id=user.user_id,
            include_unapproved=include_unapproved,
            status_filter=status_filter,
            search=search,
            limit=limit,
            offset=offset,
        )
        return [
            _filter_visible_replies(
                q,
                viewer_user_id=user.user_id,
                include_unapproved=include_unapproved,
            )
            for q in items
        ], total

    @staticmethod
    def _authorize_question_for_user(
        db: Session,
        *,
        user: AuthenticatedUser,
        question_id: str,
    ) -> tuple[Question, bool]:
        if user.scoped_question_id is not None and user.scoped_question_id != question_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Question scope mismatch for this request.",
            )
        question = QuestionsRepository.get_by_id(db, question_id=question_id)
        if question is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Question not found.",
            )

        if user.role == "tutor":
            InstructorRoutingService.verify_tutor_course_access(user, question.course_id)
            return question, True

        if user.role == "admin":
            return question, True

        # Learner authorization
        if question.source == "in_video":
            if question.author_user_id != user.user_id:
                logger.warning(
                    "Authorization denied: learner=%s attempted to access private question=%s",
                    user.user_id,
                    question_id,
                )
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Question not found.",
                )
            if question.course_id not in user.enrolled_course_ids:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="You are not enrolled in this course.",
                )
            return question, False

        # batch_qa learner authorization
        if not question.batch_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Question not found.",
            )
        BatchAccessService.verify_learner_batch_access(
            user,
            course_id=question.course_id,
            batch_id=question.batch_id,
        )
        if question.moderation_status != "approved" and question.author_user_id != user.user_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Question not found.",
            )
        return question, False

    @staticmethod
    def get_question(
        db: Session,
        *,
        user: AuthenticatedUser,
        question_id: str,
    ) -> QuestionRead:
        question, include_unapproved = QuestionsService._authorize_question_for_user(
            db,
            user=user,
            question_id=question_id,
        )
        return _filter_visible_replies(
            question,
            viewer_user_id=user.user_id,
            include_unapproved=include_unapproved,
        )

    @staticmethod
    def add_learner_reply(
        db: Session,
        *,
        user: AuthenticatedUser,
        question_id: str,
        payload: QuestionReplyCreate,
    ) -> QuestionRead:
        if user.role != "learner":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Use the tutor reply endpoint for instructor responses.",
            )
        question, _ = QuestionsService._authorize_question_for_user(
            db,
            user=user,
            question_id=question_id,
        )
        if question.source == "in_video" and question.author_user_id != user.user_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the question author can reply to a private in-video question.",
            )

        moderation_status = "pending_review" if question.source == "batch_qa" else "unscreened"
        reply, updated_question = QuestionRepliesRepository.create_reply_and_update_question(
            db,
            question=question,
            author_user_id=user.user_id,
            author_name=user.user_name,
            author_role="learner",
            is_instructor_answer=False,
            content=payload.content,
            moderation_status=moderation_status,
        )
        logger.info(
            "Reply created id=%s question=%s author=%s role=learner instructor_answer=false",
            reply.id,
            question.id,
            user.user_id,
        )
        return _filter_visible_replies(
            updated_question,
            viewer_user_id=user.user_id,
            include_unapproved=False,
        )

    @staticmethod
    def edit_question(
        db: Session,
        *,
        user: AuthenticatedUser,
        question_id: str,
        payload: QuestionUpdate,
    ) -> QuestionRead:
        if user.role != "learner":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the learner who asked the question can edit it.",
            )
        question, _ = QuestionsService._authorize_question_for_user(
            db,
            user=user,
            question_id=question_id,
        )
        if question.author_user_id != user.user_id:
            logger.warning(
                "Authorization denied: learner=%s attempted to edit question=%s owned by=%s",
                user.user_id,
                question_id,
                question.author_user_id,
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only edit your own questions.",
            )
        updated = QuestionsRepository.edit_question(
            db,
            question=question,
            actor_user_id=user.user_id,
            actor_role=user.role,
            fields_set=set(payload.model_fields_set),
            title=payload.title,
            content=payload.content,
            timestamp_seconds=payload.timestamp_seconds,
        )
        logger.info(
            "Question edited id=%s author=%s edit_count=%s status=%s needs_review=%s",
            updated.id,
            user.user_id,
            updated.edit_count,
            updated.status,
            updated.needs_instructor_review,
        )
        return _filter_visible_replies(
            updated,
            viewer_user_id=user.user_id,
            include_unapproved=False,
        )

    @staticmethod
    def edit_reply(
        db: Session,
        *,
        user: AuthenticatedUser,
        question_id: str,
        reply_id: str,
        payload: QuestionReplyUpdate,
    ) -> QuestionRead:
        if user.role not in {"learner", "tutor"}:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the reply author can edit a reply.",
            )
        question, include_unapproved = QuestionsService._authorize_question_for_user(
            db,
            user=user,
            question_id=question_id,
        )
        reply = QuestionRepliesRepository.get_by_id(db, reply_id=reply_id)
        if reply is None or reply.question_id != question.id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Reply not found.",
            )
        if reply.author_user_id != user.user_id:
            logger.warning(
                "Authorization denied: user=%s role=%s attempted to edit reply=%s owned by=%s",
                user.user_id,
                user.role,
                reply_id,
                reply.author_user_id,
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only edit your own replies.",
            )
        if user.role == "learner" and reply.is_instructor_answer:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Learners cannot edit instructor answers.",
            )
        if user.role == "tutor" and not reply.is_instructor_answer:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Tutors cannot edit learner messages.",
            )

        updated = QuestionRepliesRepository.edit_reply(
            db,
            question=question,
            reply=reply,
            actor_user_id=user.user_id,
            actor_role=user.role,
            content=payload.content,
        )
        logger.info(
            "Reply edited id=%s question=%s author=%s role=%s edit_count=%s",
            reply.id,
            question.id,
            user.user_id,
            user.role,
            reply.edit_count,
        )
        return _filter_visible_replies(
            updated,
            viewer_user_id=user.user_id,
            include_unapproved=include_unapproved,
        )

    @staticmethod
    def update_question_status(
        db: Session,
        *,
        user: AuthenticatedUser,
        question_id: str,
        payload: QuestionStatusUpdate,
    ) -> QuestionRead:
        question, include_unapproved = QuestionsService._authorize_question_for_user(
            db,
            user=user,
            question_id=question_id,
        )
        if user.role == "learner":
            if question.author_user_id != user.user_id:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Only the question author can update its status.",
                )
            if payload.status not in {"resolved", "open"}:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Learners can only mark their own questions as resolved or reopen them.",
                )
        elif user.role == "tutor":
            InstructorRoutingService.verify_tutor_course_access(user, question.course_id)
        else:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Admins cannot modify question answer status.",
            )

        updated = QuestionsRepository.update_status(
            db,
            question=question,
            actor_user_id=user.user_id,
            actor_role=user.role,
            status_value=payload.status,
        )
        logger.info(
            "Question status updated id=%s status=%s actor=%s role=%s",
            updated.id,
            updated.status,
            user.user_id,
            user.role,
        )
        return _filter_visible_replies(
            updated,
            viewer_user_id=user.user_id,
            include_unapproved=include_unapproved,
        )

    @staticmethod
    def list_tutor_inbox(
        db: Session,
        *,
        user: AuthenticatedUser,
        course_id: str | None,
        batch_id: str | None,
        source: str | None,
        context: str | None,
        lesson_id: str | None,
        video_language: str | None,
        status_filter: str | None,
        moderation_status: str | None,
        routing_status: str | None,
        date_from: datetime | None,
        date_to: datetime | None,
        search: str | None,
        sort_by: str | None,
        limit: int,
        offset: int,
    ) -> tuple[list[QuestionRead], int, TutorInboxStats, list[RecurringQuestionGroup]]:
        if user.role != "tutor":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Tutor privileges are required.",
            )
        if course_id is not None and course_id not in user.assigned_course_ids:
            logger.warning(
                "Authorization denied: tutor=%s filtered inbox by unassigned course=%s",
                user.user_id,
                course_id,
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You are not assigned to this course.",
            )
        items, total, stats = QuestionsRepository.list_for_tutor_inbox(
            db,
            assigned_course_ids=user.assigned_course_ids,
            course_id=course_id,
            batch_id=batch_id,
            source=source,
            context=context,
            lesson_id=lesson_id,
            video_language=video_language,
            status_filter=status_filter,
            moderation_status=moderation_status,
            routing_status=routing_status,
            date_from=date_from,
            date_to=date_to,
            search=search,
            sort_by=sort_by,
            limit=limit,
            offset=offset,
        )
        recurring_pool = QuestionsRepository.list_for_recurring_grouping(
            db,
            assigned_course_ids=user.assigned_course_ids,
        )
        recurring_groups = RecurringQuestionsService.compute_groups(recurring_pool)
        logger.info(
            "Tutor inbox queried tutor=%s total=%s course=%s batch=%s status=%s",
            user.user_id,
            total,
            course_id or "all",
            batch_id or "all",
            status_filter or "all",
        )
        return [QuestionRead.model_validate(q) for q in items], total, stats, recurring_groups

    @staticmethod
    def bulk_reply_as_tutor(
        db: Session,
        *,
        user: AuthenticatedUser,
        payload: TutorBulkReplyCreate,
    ) -> TutorBulkReplyResponse:
        if user.role != "tutor":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Tutor privileges are required.",
            )

        logger.info(
            "Bulk reply initiated tutor=%s requested=%s",
            user.user_id,
            len(payload.question_ids),
        )
        questions_map = QuestionsRepository.get_many_by_ids(db, question_ids=payload.question_ids)

        results: list[TutorBulkReplyItemResult] = []
        updated_questions: list[QuestionRead] = []
        succeeded_count = 0
        failed_count = 0

        for qid in payload.question_ids:
            question = questions_map.get(qid)
            if question is None:
                failed_count += 1
                results.append(
                    TutorBulkReplyItemResult(
                        question_id=qid,
                        status="failed",
                        error="Question not found.",
                    )
                )
                continue

            if question.course_id not in user.assigned_course_ids:
                failed_count += 1
                logger.warning(
                    "Authorization denied: tutor=%s attempted bulk reply to unassigned question=%s course=%s",
                    user.user_id,
                    qid,
                    question.course_id,
                )
                results.append(
                    TutorBulkReplyItemResult(
                        question_id=qid,
                        status="failed",
                        error="You are not assigned to this course.",
                    )
                )
                continue

            moderation_status = "approved" if question.source == "batch_qa" else "unscreened"
            reply, updated_q = QuestionRepliesRepository.create_reply_and_update_question(
                db,
                question=question,
                author_user_id=user.user_id,
                author_name=user.user_name,
                author_role="tutor",
                is_instructor_answer=True,
                content=payload.content,
                moderation_status=moderation_status,
            )
            succeeded_count += 1
            results.append(
                TutorBulkReplyItemResult(
                    question_id=qid,
                    status="succeeded",
                    reply_id=reply.id,
                    question_status=updated_q.status,
                )
            )
            updated_questions.append(QuestionRead.model_validate(updated_q))

        logger.info(
            "Bulk reply completed tutor=%s succeeded=%s failed=%s",
            user.user_id,
            succeeded_count,
            failed_count,
        )
        return TutorBulkReplyResponse(
            total_requested=len(payload.question_ids),
            succeeded_count=succeeded_count,
            failed_count=failed_count,
            results=results,
            updated_questions=updated_questions,
        )

    @staticmethod
    def get_tutor_question(
        db: Session,
        *,
        user: AuthenticatedUser,
        question_id: str,
    ) -> QuestionRead:
        question = QuestionsRepository.get_by_id(db, question_id=question_id)
        if question is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Question not found.",
            )
        InstructorRoutingService.verify_tutor_course_access(user, question.course_id)
        return QuestionRead.model_validate(question)

    @staticmethod
    def add_tutor_reply(
        db: Session,
        *,
        user: AuthenticatedUser,
        question_id: str,
        payload: QuestionReplyCreate,
    ) -> QuestionRead:
        if user.scoped_question_id is not None and user.scoped_question_id != question_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Question scope mismatch for this request.",
            )
        question = QuestionsRepository.get_by_id(db, question_id=question_id)
        if question is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Question not found.",
            )
        InstructorRoutingService.verify_tutor_course_access(user, question.course_id)

        moderation_status = "approved" if question.source == "batch_qa" else "unscreened"
        reply, updated_question = QuestionRepliesRepository.create_reply_and_update_question(
            db,
            question=question,
            author_user_id=user.user_id,
            author_name=user.user_name,
            author_role="tutor",
            is_instructor_answer=True,
            content=payload.content,
            moderation_status=moderation_status,
        )
        logger.info(
            "Reply created id=%s question=%s author=%s role=tutor instructor_answer=true",
            reply.id,
            question.id,
            user.user_id,
        )
        logger.info(
            "Question status updated id=%s status=%s actor=%s",
            updated_question.id,
            updated_question.status,
            user.user_id,
        )
        return QuestionRead.model_validate(updated_question)

    @staticmethod
    def update_moderation_status(
        db: Session,
        *,
        user: AuthenticatedUser,
        question_id: str,
        payload: QuestionModerationUpdate,
    ) -> QuestionRead:
        question = QuestionsRepository.get_by_id(db, question_id=question_id)
        if question is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Question not found.",
            )
        if user.role == "tutor":
            InstructorRoutingService.verify_tutor_course_access(user, question.course_id)
        elif user.role != "admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only assigned tutors or administrators can update moderation status.",
            )

        updated = QuestionsRepository.update_moderation_status(
            db,
            question=question,
            actor_user_id=user.user_id,
            actor_role=user.role,
            moderation_status=payload.moderation_status,
        )
        logger.info(
            "Question moderation updated id=%s moderation=%s actor=%s role=%s",
            updated.id,
            updated.moderation_status,
            user.user_id,
            user.role,
        )
        return QuestionRead.model_validate(updated)

    @staticmethod
    def get_admin_summary(
        db: Session,
        *,
        user: AuthenticatedUser,
    ) -> AdminQuestionsSummaryResponse:
        if user.role != "admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Administrator privileges are required.",
            )
        return QuestionsRepository.get_admin_summary(db)

    @staticmethod
    def list_admin_questions(
        db: Session,
        *,
        user: AuthenticatedUser,
        course_id: str | None,
        batch_id: str | None,
        source: str | None,
        context: str | None,
        lesson_id: str | None,
        video_language: str | None,
        status_filter: str | None,
        moderation_status: str | None,
        routing_status: str | None,
        author_filter: str | None,
        instructor_filter: str | None,
        date_from: datetime | None,
        date_to: datetime | None,
        search: str | None,
        sort_by: str | None,
        limit: int,
        offset: int,
    ) -> tuple[list[QuestionRead], int]:
        if user.role != "admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Administrator privileges are required.",
            )
        items, total = QuestionsRepository.list_for_admin_oversight(
            db,
            course_id=course_id,
            batch_id=batch_id,
            source=source,
            context=context,
            lesson_id=lesson_id,
            video_language=video_language,
            status_filter=status_filter,
            moderation_status=moderation_status,
            routing_status=routing_status,
            author_filter=author_filter,
            instructor_filter=instructor_filter,
            date_from=date_from,
            date_to=date_to,
            search=search,
            sort_by=sort_by,
            limit=limit,
            offset=offset,
        )
        logger.info(
            "Admin oversight queried admin=%s total=%s course=%s status=%s",
            user.user_id,
            total,
            course_id or "all",
            status_filter or "all",
        )
        return [QuestionRead.model_validate(q) for q in items], total

    @staticmethod
    def get_admin_question_detail(
        db: Session,
        *,
        user: AuthenticatedUser,
        question_id: str,
    ) -> QuestionRead:
        if user.role != "admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Administrator privileges are required.",
            )
        question = QuestionsRepository.get_by_id(db, question_id=question_id)
        if question is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Question not found.",
            )
        logger.info(
            "Authorized Admin oversight access question=%s admin=%s",
            question_id,
            user.user_id,
        )
        return QuestionRead.model_validate(question)

    @staticmethod
    def sync_course_routing(
        db: Session,
        *,
        user: AuthenticatedUser,
        course_id: str,
    ) -> dict[str, object]:
        if user.role != "admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Administrator privileges are required.",
            )
        routing = InstructorRoutingService.resolve_routing(user.course_assigned_tutor_ids)
        updated_count = QuestionsRepository.sync_course_routing(
            db,
            course_id=course_id,
            routing_status=routing.routing_status,
            assigned_instructor_id=routing.assigned_instructor_id,
            routed_instructor_ids_json=routing.routed_instructor_ids_json,
            actor_user_id=user.user_id,
        )
        logger.info(
            "Instructor assignment routing synced course=%s routing=%s assigned=%s updated_questions=%s admin=%s",
            course_id,
            routing.routing_status,
            routing.assigned_instructor_id or ("group" if routing.routing_status == "assigned_group" else "none"),
            updated_count,
            user.user_id,
        )
        return {
            "course_id": course_id,
            "routing_status": routing.routing_status,
            "assigned_instructor_id": routing.assigned_instructor_id,
            "updated_questions": updated_count,
        }

    @staticmethod
    def list_admin_unassigned(
        db: Session,
        *,
        user: AuthenticatedUser,
        limit: int,
        offset: int,
    ) -> tuple[list[QuestionRead], int]:
        if user.role != "admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Administrator privileges are required.",
            )
        items, total = QuestionsRepository.list_unassigned(
            db,
            limit=limit,
            offset=offset,
        )
        return [QuestionRead.model_validate(q) for q in items], total
