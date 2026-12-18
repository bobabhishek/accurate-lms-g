from tests.test_questions import mint_qa_token, qa_client_and_db  # noqa: F401


def test_batch_qa_isolation_entitlement_completion_and_moderation(qa_client_and_db):
    client, _, _ = qa_client_and_db

    batch_a_learner_1 = mint_qa_token(
        user_id="learner-a1",
        user_name="Learner A1",
        role="learner",
        course_id="course-alpha",
        batch_id="BATCH-A",
        enrolled_course_ids=["course-alpha"],
        eligible_batch_ids=["BATCH-A"],
        course_assigned_tutor_ids=["tutor-1"],
        batch_entitled=True,
    )
    batch_a_learner_2 = mint_qa_token(
        user_id="learner-a2",
        user_name="Learner A2",
        role="learner",
        course_id="course-alpha",
        batch_id="BATCH-A",
        enrolled_course_ids=["course-alpha"],
        eligible_batch_ids=["BATCH-A"],
        course_assigned_tutor_ids=["tutor-1"],
        batch_entitled=True,
    )
    batch_b_learner = mint_qa_token(
        user_id="learner-b1",
        user_name="Learner B1",
        role="learner",
        course_id="course-alpha",
        batch_id="BATCH-B",
        enrolled_course_ids=["course-alpha"],
        eligible_batch_ids=["BATCH-B"],
        batch_entitled=True,
    )
    free_learner = mint_qa_token(
        user_id="learner-free",
        user_name="Free Learner",
        role="learner",
        course_id="course-alpha",
        batch_id="BATCH-A",
        enrolled_course_ids=["course-alpha"],
        eligible_batch_ids=[],
        batch_entitled=False,
    )
    tutor_token = mint_qa_token(
        user_id="tutor-1",
        user_name="Tutor One",
        role="tutor",
        assigned_course_ids=["course-alpha"],
    )

    # Free learner cannot access or post to Batch A
    assert (
        client.get(
            "/api/v1/courses/course-alpha/batches/BATCH-A/questions",
            headers={"Authorization": f"Bearer {free_learner}"},
        ).status_code
        == 403
    )
    assert (
        client.post(
            "/api/v1/courses/course-alpha/batches/BATCH-A/questions",
            headers={"Authorization": f"Bearer {free_learner}"},
            json={"content": "Free user trying to post"},
        ).status_code
        == 403
    )

    # Batch B learner cannot access Batch A
    assert (
        client.get(
            "/api/v1/courses/course-alpha/batches/BATCH-A/questions",
            headers={"Authorization": f"Bearer {batch_b_learner}"},
        ).status_code
        == 403
    )

    # Manipulated batch_id in URL vs token is rejected
    assert (
        client.get(
            "/api/v1/courses/course-alpha/batches/BATCH-B/questions",
            headers={"Authorization": f"Bearer {batch_a_learner_1}"},
        ).status_code
        == 403
    )

    # Batch A Learner 1 creates a batch question (defaults to pending_review)
    create_res = client.post(
        "/api/v1/courses/course-alpha/batches/BATCH-A/questions",
        headers={"Authorization": f"Bearer {batch_a_learner_1}"},
        json={
            "title": "MMC bonus tolerance",
            "content": "How is bonus tolerance calculated at MMC?",
        },
    )
    assert create_res.status_code == 201
    q = create_res.json()
    assert q["source"] == "batch_qa"
    assert q["visibility"] == "batch_private"
    assert q["moderation_status"] == "pending_review"
    q_id = q["id"]

    # Author sees their own pending_review question
    list_a1 = client.get(
        "/api/v1/courses/course-alpha/batches/BATCH-A/questions",
        headers={"Authorization": f"Bearer {batch_a_learner_1}"},
    )
    assert list_a1.status_code == 200
    assert list_a1.json()["total"] == 1

    # Peer in Batch A does NOT see unapproved content yet
    list_a2_before = client.get(
        "/api/v1/courses/course-alpha/batches/BATCH-A/questions",
        headers={"Authorization": f"Bearer {batch_a_learner_2}"},
    )
    assert list_a2_before.status_code == 200
    assert list_a2_before.json()["total"] == 0

    # Assigned tutor approves the question and replies
    mod_res = client.patch(
        f"/api/v1/questions/{q_id}/moderation",
        headers={"Authorization": f"Bearer {tutor_token}"},
        json={"moderation_status": "approved"},
    )
    assert mod_res.status_code == 200
    assert mod_res.json()["moderation_status"] == "approved"

    reply_res = client.post(
        f"/api/v1/tutor/questions/{q_id}/replies",
        headers={"Authorization": f"Bearer {tutor_token}"},
        json={"content": "Bonus tolerance = |Actual Size - MMC|."},
    )
    assert reply_res.status_code == 201
    assert reply_res.json()["status"] == "answered"

    # Now Peer in Batch A sees the approved question and instructor answer
    list_a2_after = client.get(
        "/api/v1/courses/course-alpha/batches/BATCH-A/questions",
        headers={"Authorization": f"Bearer {batch_a_learner_2}"},
    )
    assert list_a2_after.status_code == 200
    assert list_a2_after.json()["total"] == 1
    assert len(list_a2_after.json()["items"][0]["replies"]) == 1

    # Batch B learner STILL cannot see Batch A question by ID
    assert (
        client.get(
            f"/api/v1/questions/{q_id}",
            headers={"Authorization": f"Bearer {batch_b_learner}"},
        ).status_code
        == 403
    )

    # Revoked membership denies access even if previously eligible
    revoked_a1 = mint_qa_token(
        user_id="learner-a1",
        role="learner",
        course_id="course-alpha",
        batch_id="BATCH-A",
        enrolled_course_ids=["course-alpha"],
        eligible_batch_ids=[],
        batch_entitled=False,
    )
    assert (
        client.get(
            "/api/v1/courses/course-alpha/batches/BATCH-A/questions",
            headers={"Authorization": f"Bearer {revoked_a1}"},
        ).status_code
        == 403
    )
