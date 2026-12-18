from datetime import datetime, timezone

from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.models.question import Question
from app.models.question_revision import QuestionRevision
from app.schemas.question import AdminCourseQuestionSummary, AdminQuestionsSummaryResponse, TutorInboxStats


def _apply_question_filters(
    filters: list,
    *,
    course_id: str | None = None,
    batch_id: str | None = None,
    source: str | None = None,
    context: str | None = None,
    lesson_id: str | None = None,
    video_language: str | None = None,
    status_filter: str | None = None,
    moderation_status: str | None = None,
    routing_status: str | None = None,
    author_filter: str | None = None,
    instructor_filter: str | None = None,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    search: str | None = None,
) -> list:
    if course_id:
        filters.append(Question.course_id == course_id)
    if batch_id:
        filters.append(Question.batch_id == batch_id)
    if source:
        filters.append(Question.source == source)
    if context == "timestamp_specific":
        filters.append(Question.timestamp_seconds.is_not(None))
    elif context == "general_lesson":
        filters.append(Question.source == "in_video")
        filters.append(Question.timestamp_seconds.is_(None))
    elif context == "general_batch":
        filters.append(Question.source == "batch_qa")
    if lesson_id:
        filters.append(Question.lesson_id == lesson_id)
    if video_language:
        filters.append(Question.video_language == video_language)
    if status_filter:
        filters.append(Question.status == status_filter)
    if moderation_status:
        filters.append(Question.moderation_status == moderation_status)
    if routing_status:
        filters.append(Question.routing_status == routing_status)
    if author_filter:
        pat = f"%{author_filter}%"
        filters.append(or_(Question.author_user_id.ilike(pat), Question.author_name.ilike(pat)))
    if instructor_filter:
        filters.append(Question.assigned_instructor_id == instructor_filter)
    if date_from is not None:
        filters.append(Question.created_at >= date_from)
    if date_to is not None:
        filters.append(Question.created_at <= date_to)
    if search:
        pattern = f"%{search}%"
        filters.append(
            or_(
                Question.content.ilike(pattern),
                Question.title.ilike(pattern),
                Question.author_name.ilike(pattern),
                Question.author_user_id.ilike(pattern),
            )
        )
    return filters


def _order_by_sort(sort_by: str | None):
    if sort_by == "oldest":
        return (Question.created_at.asc(), Question.id.asc())
    if sort_by == "newest":
        return (Question.created_at.desc(), Question.id.desc())
    if sort_by == "recently_updated":
        return (Question.updated_at.desc(), Question.id.desc())
    return (
        case((Question.status == "open", 0), else_=1),
        case((Question.needs_instructor_review.is_(True), 0), else_=1),
        Question.created_at.desc(),
        Question.id.desc(),
    )


class QuestionsRepository:
    @staticmethod
    def get_by_id(db: Session, *, question_id: str) -> Question | None:
        stmt = (
            select(Question)
            .options(selectinload(Question.replies), selectinload(Question.revisions))
            .where(Question.id == question_id)
        )
        return db.execute(stmt).scalar_one_or_none()

    @staticmethod
    def get_many_by_ids(db: Session, *, question_ids: list[str]) -> dict[str, Question]:
        if not question_ids:
            return {}
        stmt = (
            select(Question)
            .options(selectinload(Question.replies), selectinload(Question.revisions))
            .where(Question.id.in_(question_ids))
        )
        rows = db.execute(stmt).scalars().all()
        return {q.id: q for q in rows}

    @staticmethod
    def list_for_recurring_grouping(
        db: Session,
        *,
        assigned_course_ids: tuple[str, ...],
        limit: int = 200,
    ) -> list[Question]:
        if not assigned_course_ids:
            return []
        stmt = (
            select(Question)
            .where(Question.course_id.in_(assigned_course_ids))
            .order_by(Question.created_at.desc(), Question.id.desc())
            .limit(limit)
        )
        return list(db.execute(stmt).scalars().all())

    @staticmethod
    def create(
        db: Session,
        *,
        author_user_id: str,
        author_name: str | None,
        course_id: str,
        lesson_id: str | None,
        video_asset_id: str | None,
        video_language: str | None,
        timestamp_seconds: int | None,
        batch_id: str | None,
        title: str | None,
        content: str,
        source: str,
        visibility: str,
        status: str,
        moderation_status: str,
        routing_status: str,
        assigned_instructor_id: str | None,
        routed_instructor_ids_json: str | None,
    ) -> Question:
        question = Question(
            author_user_id=author_user_id,
            author_name=author_name,
            course_id=course_id,
            lesson_id=lesson_id,
            video_asset_id=video_asset_id,
            video_language=video_language,
            timestamp_seconds=timestamp_seconds,
            batch_id=batch_id,
            title=title,
            content=content,
            source=source,
            visibility=visibility,
            status=status,
            moderation_status=moderation_status,
            routing_status=routing_status,
            assigned_instructor_id=assigned_instructor_id,
            routed_instructor_ids_json=routed_instructor_ids_json,
        )
        db.add(question)
        db.commit()
        db.refresh(question)
        return QuestionsRepository.get_by_id(db, question_id=question.id) or question

    @staticmethod
    def list_in_video_for_learner(
        db: Session,
        *,
        author_user_id: str,
        course_id: str,
        lesson_id: str,
        limit: int,
        offset: int,
    ) -> tuple[list[Question], int]:
        filters = (
            Question.author_user_id == author_user_id,
            Question.course_id == course_id,
            Question.lesson_id == lesson_id,
            Question.source == "in_video",
        )
        total = int(db.execute(select(func.count(Question.id)).where(*filters)).scalar_one())
        stmt = (
            select(Question)
            .options(selectinload(Question.replies), selectinload(Question.revisions))
            .where(*filters)
            .order_by(Question.created_at.desc(), Question.id.desc())
            .limit(limit)
            .offset(offset)
        )
        items = list(db.execute(stmt).scalars().all())
        return items, total

    @staticmethod
    def list_batch_questions(
        db: Session,
        *,
        course_id: str,
        batch_id: str,
        viewer_user_id: str,
        include_unapproved: bool,
        status_filter: str | None,
        search: str | None,
        limit: int,
        offset: int,
    ) -> tuple[list[Question], int]:
        filters: list = [
            Question.course_id == course_id,
            Question.batch_id == batch_id,
            Question.source == "batch_qa",
            Question.visibility == "batch_private",
        ]
        if not include_unapproved:
            filters.append(
                or_(
                    Question.moderation_status == "approved",
                    Question.author_user_id == viewer_user_id,
                )
            )
        _apply_question_filters(filters, status_filter=status_filter, search=search)

        total = int(db.execute(select(func.count(Question.id)).where(*filters)).scalar_one())
        stmt = (
            select(Question)
            .options(selectinload(Question.replies), selectinload(Question.revisions))
            .where(*filters)
            .order_by(Question.created_at.desc(), Question.id.desc())
            .limit(limit)
            .offset(offset)
        )
        items = list(db.execute(stmt).scalars().all())
        return items, total

    @staticmethod
    def list_for_tutor_inbox(
        db: Session,
        *,
        assigned_course_ids: tuple[str, ...],
        course_id: str | None = None,
        batch_id: str | None = None,
        source: str | None = None,
        context: str | None = None,
        lesson_id: str | None = None,
        video_language: str | None = None,
        status_filter: str | None = None,
        moderation_status: str | None = None,
        routing_status: str | None = None,
        date_from: datetime | None = None,
        date_to: datetime | None = None,
        search: str | None = None,
        sort_by: str | None = None,
        limit: int = 20,
        offset: int = 0,
    ) -> tuple[list[Question], int, TutorInboxStats]:
        if not assigned_course_ids:
            empty_stats = TutorInboxStats(
                total=0,
                open_count=0,
                answered_count=0,
                resolved_count=0,
                in_video_count=0,
                batch_qa_count=0,
                pending_moderation_count=0,
            )
            return [], 0, empty_stats

        base_scope = [Question.course_id.in_(assigned_course_ids)]
        stats_stmt = select(
            func.count(Question.id),
            func.coalesce(func.sum(case((Question.status == "open", 1), else_=0)), 0),
            func.coalesce(func.sum(case((Question.status == "answered", 1), else_=0)), 0),
            func.coalesce(func.sum(case((Question.status == "resolved", 1), else_=0)), 0),
            func.coalesce(func.sum(case((Question.source == "in_video", 1), else_=0)), 0),
            func.coalesce(func.sum(case((Question.source == "batch_qa", 1), else_=0)), 0),
            func.coalesce(func.sum(case((Question.moderation_status == "pending_review", 1), else_=0)), 0),
        ).where(*base_scope)
        row = db.execute(stats_stmt).one()
        stats = TutorInboxStats(
            total=int(row[0] or 0),
            open_count=int(row[1] or 0),
            answered_count=int(row[2] or 0),
            resolved_count=int(row[3] or 0),
            in_video_count=int(row[4] or 0),
            batch_qa_count=int(row[5] or 0),
            pending_moderation_count=int(row[6] or 0),
        )

        filters: list = list(base_scope)
        _apply_question_filters(
            filters,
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
        )

        filtered_total = int(db.execute(select(func.count(Question.id)).where(*filters)).scalar_one())
        stmt = (
            select(Question)
            .options(selectinload(Question.replies), selectinload(Question.revisions))
            .where(*filters)
            .order_by(*_order_by_sort(sort_by))
            .limit(limit)
            .offset(offset)
        )
        items = list(db.execute(stmt).scalars().all())
        return items, filtered_total, stats

    @staticmethod
    def list_for_admin_oversight(
        db: Session,
        *,
        course_id: str | None = None,
        batch_id: str | None = None,
        source: str | None = None,
        context: str | None = None,
        lesson_id: str | None = None,
        video_language: str | None = None,
        status_filter: str | None = None,
        moderation_status: str | None = None,
        routing_status: str | None = None,
        author_filter: str | None = None,
        instructor_filter: str | None = None,
        date_from: datetime | None = None,
        date_to: datetime | None = None,
        search: str | None = None,
        sort_by: str | None = None,
        limit: int = 20,
        offset: int = 0,
    ) -> tuple[list[Question], int]:
        filters: list = []
        _apply_question_filters(
            filters,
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
        )
        total = int(db.execute(select(func.count(Question.id)).where(*filters)).scalar_one())
        stmt = (
            select(Question)
            .options(selectinload(Question.replies), selectinload(Question.revisions))
            .where(*filters)
            .order_by(*_order_by_sort(sort_by))
            .limit(limit)
            .offset(offset)
        )
        items = list(db.execute(stmt).scalars().all())
        return items, total

    @staticmethod
    def list_unassigned(
        db: Session,
        *,
        limit: int,
        offset: int,
    ) -> tuple[list[Question], int]:
        filters = (Question.routing_status == "unassigned",)
        total = int(db.execute(select(func.count(Question.id)).where(*filters)).scalar_one())
        stmt = (
            select(Question)
            .options(selectinload(Question.replies), selectinload(Question.revisions))
            .where(*filters)
            .order_by(Question.created_at.desc(), Question.id.desc())
            .limit(limit)
            .offset(offset)
        )
        items = list(db.execute(stmt).scalars().all())
        return items, total

    @staticmethod
    def get_admin_summary(db: Session) -> AdminQuestionsSummaryResponse:
        stmt = select(
            Question.course_id,
            func.count(Question.id),
            func.coalesce(func.sum(case((Question.status == "open", 1), else_=0)), 0),
            func.coalesce(func.sum(case((Question.status == "answered", 1), else_=0)), 0),
            func.coalesce(func.sum(case((Question.status == "resolved", 1), else_=0)), 0),
            func.coalesce(func.sum(case((Question.routing_status == "unassigned", 1), else_=0)), 0),
            func.coalesce(func.sum(case((Question.moderation_status == "pending_review", 1), else_=0)), 0),
        ).group_by(Question.course_id)
        rows = db.execute(stmt).all()

        by_course: list[AdminCourseQuestionSummary] = []
        total_q = unassigned_q = open_q = answered_q = resolved_q = pending_mod_q = 0
        for r in rows:
            c_total = int(r[1] or 0)
            c_open = int(r[2] or 0)
            c_ans = int(r[3] or 0)
            c_res = int(r[4] or 0)
            c_unassigned = int(r[5] or 0)
            c_pending_mod = int(r[6] or 0)
            by_course.append(
                AdminCourseQuestionSummary(
                    course_id=r[0],
                    total=c_total,
                    open_count=c_open,
                    answered_count=c_ans,
                    resolved_count=c_res,
                    unassigned_count=c_unassigned,
                    pending_moderation_count=c_pending_mod,
                )
            )
            total_q += c_total
            open_q += c_open
            answered_q += c_ans
            resolved_q += c_res
            unassigned_q += c_unassigned
            pending_mod_q += c_pending_mod

        return AdminQuestionsSummaryResponse(
            total_questions=total_q,
            unassigned_questions=unassigned_q,
            open_questions=open_q,
            answered_questions=answered_q,
            resolved_questions=resolved_q,
            pending_moderation_questions=pending_mod_q,
            by_course=by_course,
        )

    @staticmethod
    def edit_question(
        db: Session,
        *,
        question: Question,
        actor_user_id: str,
        actor_role: str,
        fields_set: set[str],
        title: str | None,
        content: str | None,
        timestamp_seconds: int | None,
    ) -> Question:
        now = datetime.now(timezone.utc)
        revision = QuestionRevision(
            question_id=question.id,
            reply_id=None,
            actor_user_id=actor_user_id,
            actor_role=actor_role,
            action="question_edited",
            previous_title=question.title,
            previous_content=question.content,
            previous_timestamp_seconds=question.timestamp_seconds,
            previous_status=question.status,
            created_at=now,
        )
        db.add(revision)

        substantive_change = False
        if "title" in fields_set and title != question.title:
            question.title = title
            substantive_change = True
        if "content" in fields_set and content is not None and content != question.content:
            question.content = content
            substantive_change = True
        if "timestamp_seconds" in fields_set and question.source == "in_video":
            question.timestamp_seconds = timestamp_seconds

        if substantive_change and question.status in ("answered", "resolved"):
            question.status = "open"
            question.needs_instructor_review = True
        if substantive_change and question.source == "batch_qa" and question.moderation_status == "approved":
            question.moderation_status = "pending_review"

        question.edited_at = now
        question.edit_count = (question.edit_count or 0) + 1
        question.updated_at = now
        db.add(question)
        db.commit()
        return QuestionsRepository.get_by_id(db, question_id=question.id) or question

    @staticmethod
    def update_status(
        db: Session,
        *,
        question: Question,
        actor_user_id: str,
        actor_role: str,
        status_value: str,
    ) -> Question:
        now = datetime.now(timezone.utc)
        if question.status != status_value:
            db.add(
                QuestionRevision(
                    question_id=question.id,
                    reply_id=None,
                    actor_user_id=actor_user_id,
                    actor_role=actor_role,
                    action="status_changed",
                    previous_status=question.status,
                    created_at=now,
                )
            )
        question.status = status_value
        if status_value == "resolved":
            question.needs_instructor_review = False
        elif status_value == "open":
            question.needs_instructor_review = True
        question.updated_at = now
        db.add(question)
        db.commit()
        return QuestionsRepository.get_by_id(db, question_id=question.id) or question

    @staticmethod
    def update_moderation_status(
        db: Session,
        *,
        question: Question,
        actor_user_id: str,
        actor_role: str,
        moderation_status: str,
    ) -> Question:
        now = datetime.now(timezone.utc)
        if question.moderation_status != moderation_status:
            db.add(
                QuestionRevision(
                    question_id=question.id,
                    reply_id=None,
                    actor_user_id=actor_user_id,
                    actor_role=actor_role,
                    action="moderation_changed",
                    previous_status=question.moderation_status,
                    created_at=now,
                )
            )
        question.moderation_status = moderation_status
        question.updated_at = now
        db.add(question)
        db.commit()
        return QuestionsRepository.get_by_id(db, question_id=question.id) or question

    @staticmethod
    def sync_course_routing(
        db: Session,
        *,
        course_id: str,
        routing_status: str,
        assigned_instructor_id: str | None,
        routed_instructor_ids_json: str | None,
        actor_user_id: str,
    ) -> int:
        now = datetime.now(timezone.utc)
        stmt = select(Question).where(Question.course_id == course_id)
        questions = list(db.execute(stmt).scalars().all())
        updated_count = 0
        for q in questions:
            if (
                q.routing_status != routing_status
                or q.assigned_instructor_id != assigned_instructor_id
                or q.routed_instructor_ids_json != routed_instructor_ids_json
            ):
                db.add(
                    QuestionRevision(
                        question_id=q.id,
                        reply_id=None,
                        actor_user_id=actor_user_id,
                        actor_role="admin",
                        action="routing_changed",
                        previous_status=q.routing_status,
                        created_at=now,
                    )
                )
                q.routing_status = routing_status
                q.assigned_instructor_id = assigned_instructor_id
                q.routed_instructor_ids_json = routed_instructor_ids_json
                q.updated_at = now
                db.add(q)
                updated_count += 1
        if updated_count > 0:
            db.commit()
        return updated_count
