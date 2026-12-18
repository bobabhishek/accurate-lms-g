from dataclasses import dataclass
import json

from fastapi import HTTPException, status

from app.core.logging import logger
from app.core.security import AuthenticatedUser


@dataclass(frozen=True)
class RoutingDecision:
    routing_status: str
    assigned_instructor_id: str | None
    routed_instructor_ids_json: str | None


class InstructorRoutingService:
    @staticmethod
    def resolve_routing(assigned_tutor_ids: tuple[str, ...]) -> RoutingDecision:
        unique_ids = tuple(dict.fromkeys(tid.strip() for tid in assigned_tutor_ids if tid and tid.strip()))
        if len(unique_ids) == 0:
            return RoutingDecision(
                routing_status="unassigned",
                assigned_instructor_id=None,
                routed_instructor_ids_json=json.dumps([]),
            )
        if len(unique_ids) == 1:
            return RoutingDecision(
                routing_status="assigned",
                assigned_instructor_id=unique_ids[0],
                routed_instructor_ids_json=json.dumps(list(unique_ids)),
            )
        return RoutingDecision(
            routing_status="assigned_group",
            assigned_instructor_id=None,
            routed_instructor_ids_json=json.dumps(list(unique_ids)),
        )

    @staticmethod
    def verify_tutor_course_access(user: AuthenticatedUser, course_id: str) -> None:
        if user.role != "tutor":
            logger.warning(
                "Authorization denied: non-tutor role=%s user=%s attempted tutor course access course=%s",
                user.role,
                user.user_id,
                course_id,
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Tutor privileges are required.",
            )
        if course_id not in user.assigned_course_ids:
            logger.warning(
                "Authorization denied: tutor=%s is not assigned to course=%s",
                user.user_id,
                course_id,
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You are not assigned to this course.",
            )
