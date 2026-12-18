from fastapi import HTTPException, status

from app.core.logging import logger
from app.core.security import AuthenticatedUser


class BatchAccessService:
    @staticmethod
    def verify_learner_batch_access(
        user: AuthenticatedUser,
        *,
        course_id: str,
        batch_id: str,
    ) -> None:
        if user.scoped_course_id is not None and user.scoped_course_id != course_id:
            logger.warning(
                "Batch access denied: course scope mismatch user=%s expected=%s got=%s",
                user.user_id,
                user.scoped_course_id,
                course_id,
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Course scope mismatch for this request.",
            )
        if user.scoped_batch_id is not None and user.scoped_batch_id != batch_id:
            logger.warning(
                "Batch access denied: batch scope mismatch user=%s expected=%s got=%s",
                user.user_id,
                user.scoped_batch_id,
                batch_id,
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Batch scope mismatch for this request.",
            )
        if course_id not in user.enrolled_course_ids:
            logger.warning(
                "Batch access denied: user=%s not enrolled in course=%s",
                user.user_id,
                course_id,
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You are not enrolled in this course.",
            )
        if not user.batch_entitled or batch_id not in user.eligible_batch_ids:
            logger.warning(
                "Batch access denied: user=%s not entitled/member for course=%s batch=%s",
                user.user_id,
                course_id,
                batch_id,
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Private Batch Q&A is restricted to eligible enrolled batch members.",
            )
