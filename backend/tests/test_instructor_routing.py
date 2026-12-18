from tests.test_questions import mint_qa_token, qa_client_and_db  # noqa: F401


def test_instructor_routing_dynamic_assignments_and_admin_oversight(qa_client_and_db):
    client, _, _ = qa_client_and_db

    # 1. Unassigned course handling
    learner_unassigned = mint_qa_token(
        user_id="learner-1",
        user_name="Learner One",
        role="learner",
        course_id="course-unassigned",
        lesson_id="01",
        enrolled_course_ids=["course-unassigned", "course-multi"],
        course_assigned_tutor_ids=[],
    )
    res_unassigned = client.post(
        "/api/v1/courses/course-unassigned/lessons/01/questions",
        headers={"Authorization": f"Bearer {learner_unassigned}"},
        json={"content": "Question for a course with no tutor yet"},
    )
    assert res_unassigned.status_code == 201
    q_unassigned = res_unassigned.json()
    assert q_unassigned["routing_status"] == "unassigned"
    assert q_unassigned["assigned_instructor_id"] is None

    # Admin sees the unassigned question and summary
    admin_token = mint_qa_token(user_id="admin-1", role="admin")
    admin_unassigned = client.get(
        "/api/v1/admin/questions/unassigned",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert admin_unassigned.status_code == 200
    assert admin_unassigned.json()["total"] == 1

    admin_summary = client.get(
        "/api/v1/admin/questions/summary",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert admin_summary.status_code == 200
    assert admin_summary.json()["unassigned_questions"] == 1

    # Unrelated tutor cannot access or reply to unassigned course
    unrelated_tutor = mint_qa_token(
        user_id="tutor-other",
        user_name="Other Tutor",
        role="tutor",
        assigned_course_ids=["course-other"],
    )
    assert (
        client.get(
            f"/api/v1/tutor/questions/{q_unassigned['id']}",
            headers={"Authorization": f"Bearer {unrelated_tutor}"},
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/api/v1/tutor/questions/{q_unassigned['id']}/replies",
            headers={"Authorization": f"Bearer {unrelated_tutor}"},
            json={"content": "Unauthorized reply"},
        ).status_code
        == 403
    )

    # 2. Multiple assigned instructors
    learner_multi = mint_qa_token(
        user_id="learner-1",
        user_name="Learner One",
        role="learner",
        course_id="course-multi",
        lesson_id="02",
        enrolled_course_ids=["course-multi"],
        course_assigned_tutor_ids=["tutor-1", "tutor-2"],
    )
    res_multi = client.post(
        "/api/v1/courses/course-multi/lessons/02/questions",
        headers={"Authorization": f"Bearer {learner_multi}"},
        json={"content": "Question for a course with two instructors"},
    )
    assert res_multi.status_code == 201
    q_multi = res_multi.json()
    assert q_multi["routing_status"] == "assigned_group"
    assert q_multi["assigned_instructor_id"] is None

    # Both tutor-1 and tutor-2 see it in their inbox
    tutor1_token = mint_qa_token(
        user_id="tutor-1",
        user_name="Tutor One",
        role="tutor",
        assigned_course_ids=["course-multi"],
    )
    tutor2_token = mint_qa_token(
        user_id="tutor-2",
        user_name="Tutor Two",
        role="tutor",
        assigned_course_ids=["course-multi"],
    )
    inbox1 = client.get("/api/v1/tutor/questions", headers={"Authorization": f"Bearer {tutor1_token}"})
    inbox2 = client.get("/api/v1/tutor/questions", headers={"Authorization": f"Bearer {tutor2_token}"})
    assert inbox1.status_code == 200 and inbox1.json()["total"] == 1
    assert inbox2.status_code == 200 and inbox2.json()["total"] == 1
    assert inbox1.json()["stats"]["open_count"] == 1

    # Tutor 1 replies
    reply_res = client.post(
        f"/api/v1/tutor/questions/{q_multi['id']}/replies",
        headers={"Authorization": f"Bearer {tutor1_token}"},
        json={"content": "Answered by Tutor One."},
    )
    assert reply_res.status_code == 201

    # 3. Dynamic assignment change: Tutor 1 is removed from course-multi, Tutor 3 is added
    tutor1_removed = mint_qa_token(
        user_id="tutor-1",
        user_name="Tutor One",
        role="tutor",
        assigned_course_ids=[],
    )
    tutor3_added = mint_qa_token(
        user_id="tutor-3",
        user_name="Tutor Three",
        role="tutor",
        assigned_course_ids=["course-multi"],
    )
    # Removed tutor loses access immediately
    assert (
        client.get(
            f"/api/v1/tutor/questions/{q_multi['id']}",
            headers={"Authorization": f"Bearer {tutor1_removed}"},
        ).status_code
        == 403
    )
    # Newly assigned tutor gains access immediately and historical authorship (tutor-1) is preserved
    q_for_t3 = client.get(
        f"/api/v1/tutor/questions/{q_multi['id']}",
        headers={"Authorization": f"Bearer {tutor3_added}"},
    )
    assert q_for_t3.status_code == 200
    assert q_for_t3.json()["replies"][0]["author_user_id"] == "tutor-1"

    # 4. Admin sync-routing updates previously unassigned questions when a tutor is assigned
    admin_sync = mint_qa_token(
        user_id="admin-1",
        role="admin",
        course_id="course-unassigned",
        course_assigned_tutor_ids=["tutor-new"],
    )
    sync_res = client.post(
        "/api/v1/admin/courses/course-unassigned/sync-routing",
        headers={"Authorization": f"Bearer {admin_sync}"},
    )
    assert sync_res.status_code == 200
    assert sync_res.json()["routing_status"] == "assigned"
    assert sync_res.json()["assigned_instructor_id"] == "tutor-new"
    assert sync_res.json()["updated_questions"] == 1

    # Unassigned list is now empty
    unassigned_after = client.get(
        "/api/v1/admin/questions/unassigned",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert unassigned_after.status_code == 200
    assert unassigned_after.json()["total"] == 0
