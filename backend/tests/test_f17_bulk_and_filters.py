from tests.test_questions import mint_qa_token, qa_client_and_db  # noqa: F401


def test_f17_recurring_grouping_bulk_reply_and_independent_edits(qa_client_and_db):
    client, _, _ = qa_client_and_db

    l1 = mint_qa_token(
        user_id="learner-1",
        user_name="Arjun Mehta",
        role="learner",
        course_id="course-alpha",
        lesson_id="01",
        batch_id="BATCH-Q4",
        enrolled_course_ids=["course-alpha"],
        eligible_batch_ids=["BATCH-Q4"],
        course_assigned_tutor_ids=["tutor-1"],
        batch_entitled=True,
    )
    l2 = mint_qa_token(
        user_id="learner-2",
        user_name="Devika Rao",
        role="learner",
        course_id="course-alpha",
        batch_id="BATCH-Q3",
        enrolled_course_ids=["course-alpha"],
        eligible_batch_ids=["BATCH-Q3"],
        course_assigned_tutor_ids=["tutor-1"],
        batch_entitled=True,
    )
    l3 = mint_qa_token(
        user_id="learner-3",
        user_name="Manish Deshpande",
        role="learner",
        course_id="course-alpha",
        lesson_id="01",
        batch_id="BATCH-Q3",
        enrolled_course_ids=["course-alpha"],
        eligible_batch_ids=["BATCH-Q3"],
        course_assigned_tutor_ids=["tutor-1"],
        batch_entitled=True,
    )
    l_unassigned = mint_qa_token(
        user_id="learner-4",
        user_name="Other Course Learner",
        role="learner",
        course_id="course-beta",
        lesson_id="01",
        enrolled_course_ids=["course-beta"],
        course_assigned_tutor_ids=["tutor-other"],
    )
    tutor_1 = mint_qa_token(
        user_id="tutor-1",
        user_name="Course Tutor",
        role="tutor",
        assigned_course_ids=["course-alpha"],
    )

    # Create 3 recurring questions on Geometric tolerance across In-Video & Batch Q&A
    q1 = client.post(
        "/api/v1/courses/course-alpha/lessons/01/questions",
        headers={"Authorization": f"Bearer {l1}"},
        json={
            "title": "Geometric tolerance",
            "content": "What is geometric tolerance in GD&T?",
            "timestamp_seconds": 45,
            "video_language": "en",
        },
    ).json()
    q2 = client.post(
        "/api/v1/courses/course-alpha/batches/BATCH-Q3/questions",
        headers={"Authorization": f"Bearer {l2}"},
        json={
            "title": "Geometric tolerance",
            "content": "Can you explain geometric tolerance?",
        },
    ).json()
    q3 = client.post(
        "/api/v1/courses/course-alpha/lessons/01/questions",
        headers={"Authorization": f"Bearer {l3}"},
        json={
            "title": "Geometric tolerance",
            "content": "How does geometric tolerance work?",
            "video_language": "kn",
        },
    ).json()
    # Unrelated question in course-alpha + unauthorized question in course-beta
    q4 = client.post(
        "/api/v1/courses/course-alpha/lessons/01/questions",
        headers={"Authorization": f"Bearer {l1}"},
        json={
            "title": "Maximum material condition",
            "content": "What is maximum material condition?",
            "video_language": "mr",
        },
    ).json()
    q_beta = client.post(
        "/api/v1/courses/course-beta/lessons/01/questions",
        headers={"Authorization": f"Bearer {l_unassigned}"},
        json={"content": "Unauthorized course question"},
    ).json()

    # 1. Recurring groups detected in Tutor Inbox
    inbox = client.get(
        "/api/v1/tutor/questions",
        headers={"Authorization": f"Bearer {tutor_1}"},
    )
    assert inbox.status_code == 200
    body = inbox.json()
    assert body["total"] == 4
    assert len(body["recurring_groups"]) == 1
    grp = body["recurring_groups"][0]
    assert grp["question_count"] == 3
    assert grp["distinct_learner_count"] == 3
    assert set(grp["question_ids"]) == {q1["id"], q2["id"], q3["id"]}

    # 2. Validation: empty selection & empty reply rejected (422)
    assert (
        client.post(
            "/api/v1/tutor/questions/bulk-replies",
            headers={"Authorization": f"Bearer {tutor_1}"},
            json={"question_ids": [], "content": "Answer"},
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/v1/tutor/questions/bulk-replies",
            headers={"Authorization": f"Bearer {tutor_1}"},
            json={"question_ids": [q1["id"]], "content": "   "},
        ).status_code
        == 422
    )

    # 3. Bulk reply with mixed authorized + duplicate + unauthorized question IDs
    bulk_res = client.post(
        "/api/v1/tutor/questions/bulk-replies",
        headers={"Authorization": f"Bearer {tutor_1}"},
        json={
            "question_ids": [q1["id"], q2["id"], q3["id"], q1["id"], q_beta["id"]],
            "content": "Geometric tolerance controls form, orientation, location, and runout.",
        },
    )
    assert bulk_res.status_code == 201
    bulk_data = bulk_res.json()
    assert bulk_data["total_requested"] == 4  # q1 deduplicated
    assert bulk_data["succeeded_count"] == 3
    assert bulk_data["failed_count"] == 1

    # Each learner receives their own reply in their own conversation
    r_q1 = client.get(f"/api/v1/questions/{q1['id']}", headers={"Authorization": f"Bearer {l1}"}).json()
    r_q2 = client.get(f"/api/v1/questions/{q2['id']}", headers={"Authorization": f"Bearer {l2}"}).json()
    assert len(r_q1["replies"]) == 1
    assert len(r_q2["replies"]) == 1
    assert r_q1["replies"][0]["id"] != r_q2["replies"][0]["id"]
    assert r_q1["status"] == "answered"

    # 4. Editing one bulk-created reply does NOT affect the other learners' replies
    edit_r1 = client.patch(
        f"/api/v1/questions/{q1['id']}/replies/{r_q1['replies'][0]['id']}",
        headers={"Authorization": f"Bearer {tutor_1}"},
        json={"content": "Tailored explanation for Arjun."},
    )
    assert edit_r1.status_code == 200
    r_q2_after = client.get(f"/api/v1/questions/{q2['id']}", headers={"Authorization": f"Bearer {l2}"}).json()
    assert r_q2_after["replies"][0]["content"] == "Geometric tolerance controls form, orientation, location, and runout."

    # 5. Filter matrix on Tutor & Admin
    assert (
        client.get(
            "/api/v1/tutor/questions?source=batch_qa&batch_id=BATCH-Q3",
            headers={"Authorization": f"Bearer {tutor_1}"},
        ).json()["total"]
        == 1
    )
    assert (
        client.get(
            "/api/v1/tutor/questions?video_language=mr&context=general_lesson",
            headers={"Authorization": f"Bearer {tutor_1}"},
        ).json()["total"]
        == 1
    )
    assert (
        client.get(
            "/api/v1/tutor/questions?status=open",
            headers={"Authorization": f"Bearer {tutor_1}"},
        ).json()["total"]
        == 1  # only q4 remains open
    )
    assert (
        client.get(
            f"/api/v1/tutor/questions?sort_by=recently_updated",
            headers={"Authorization": f"Bearer {tutor_1}"},
        ).json()["items"][0]["id"]
        == q1["id"]
    )
