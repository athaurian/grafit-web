"""End-to-end contract tests for the FastAPI layer."""

import json

from fastapi.testclient import TestClient

from grafit_engine import discover_courses
from grafit_server.app import app

client = TestClient(app)
COURSE = discover_courses()["ddp1"]
FIRST = COURSE.topics[0].id


def test_list_courses():
    response = client.get("/api/courses")
    assert response.status_code == 200
    body = response.json()
    assert set(body) == {"courses"}
    entry = next(item for item in body["courses"] if item["id"] == "ddp1")
    assert set(entry) == {
        "id",
        "code",
        "name",
        "term",
        "topic_count",
        "topic_ids",
        "topic_labels",
        "audit_status",
    }
    assert entry["topic_count"] == len(COURSE.topics)
    assert entry["topic_ids"] == [topic.id for topic in COURSE.topics]
    assert entry["topic_labels"] == {topic.id: topic.title for topic in COURSE.topics}
    for item in body["courses"]:
        assert isinstance(item["topic_labels"], dict)
        assert set(item["topic_labels"]) == set(item["topic_ids"])


def test_get_course_returns_status_free_detail():
    response = client.get("/api/courses/ddp1")
    assert response.status_code == 200
    body = response.json()
    assert body["id"] == "ddp1"
    assert body["reviewed_on"] == COURSE.reviewed_on
    assert body["source_scope_label"] == COURSE.source_scope_label
    assert body["audit_status"] == COURSE.audit_status
    assert len(body["topics"]) == len(COURSE.topics)
    assert len(body["edges"]) == len(COURSE.edges)
    assert set(body["edges"][0]) == {"source", "target", "basis", "audit_status"}
    assert body["unassigned_materials"] == [
        {
            "key": material.key,
            "title": material.title,
            "kind": material.kind,
        }
        for material in COURSE.unassigned_materials
    ]
    assert "status" not in body["topics"][0]


def test_get_unknown_course_is_404():
    response = client.get("/api/courses/not-a-course")
    assert response.status_code == 404
    assert "not-a-course" in response.json()["detail"]


def test_view_returns_full_payload_with_normalized_statuses():
    response = client.post(
        "/api/courses/ddp1/view",
        json={"statuses": {FIRST: "Covered"}, "selected_topic": "ddp1-w06-functions"},
    )
    assert response.status_code == 200
    body = response.json()
    assert set(body) == {
        "labels",
        "prerequisites",
        "dependents",
        "chain",
        "statuses",
        "recommendation",
        "errors",
        "counts",
    }
    assert body["statuses"][FIRST] == "Covered"
    assert len(body["statuses"]) == len(COURSE.topics)
    assert body["chain"] == {
        "ddp1-w02-variables": 1,
        "ddp1-w03-control": 1,
        "ddp1-w01-introduction": 2,
    }
    assert body["counts"] == {
        "topics": len(COURSE.topics),
        "edges": len(COURSE.edges),
        "covered": 1,
        "partial": 0,
        "missing": len(COURSE.topics) - 1,
    }
    assert set(body["recommendation"]) == {
        "eligible",
        "next_topic",
        "blocking",
        "warnings",
    }
    assert body["errors"] == []


def test_view_unknown_course_is_404():
    response = client.post(
        "/api/courses/not-a-course/view",
        json={"statuses": {}, "selected_topic": None},
    )
    assert response.status_code == 404


def test_view_invalid_status_is_422():
    response = client.post(
        "/api/courses/ddp1/view",
        json={"statuses": {FIRST: "Done"}, "selected_topic": None},
    )
    assert response.status_code == 422


def test_export_all_progress():
    response = client.post(
        "/api/progress/export",
        json={
            "courses": {
                course_id: {
                    "statuses": {FIRST: "Partial"} if course_id == "ddp1" else {}
                }
                for course_id in discover_courses()
            }
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["schema_version"] == "2.0"
    assert set(body["courses"]) == set(discover_courses())
    assert body["courses"]["ddp1"]["statuses"][FIRST] == "Partial"
    assert len(body["courses"]["ddp1"]["statuses"]) == len(COURSE.topics)
    assert set(body["courses"]["ddp1"]["statuses"].values()) == {"Partial", "Missing"}


def test_export_missing_course_is_422():
    response = client.post(
        "/api/progress/export",
        json={"courses": {"ddp1": {"statuses": {}}}},
    )
    assert response.status_code == 422
    assert "missing course ids" in response.json()["detail"]


def test_export_unknown_course_is_422():
    response = client.post(
        "/api/progress/export",
        json={
            "courses": {
                course_id: {"statuses": {}}
                for course_id in [*discover_courses(), "not-a-course"]
            }
        },
    )
    assert response.status_code == 422
    assert "unknown course ids: not-a-course" in response.json()["detail"]


def test_export_unknown_topic_is_422():
    response = client.post(
        "/api/progress/export",
        json={
            "courses": {
                course_id: {
                    "statuses": {"not-a-topic": "Partial"}
                    if course_id == "ddp1"
                    else {}
                }
                for course_id in discover_courses()
            }
        },
    )
    assert response.status_code == 422
    assert "not-a-topic" in response.json()["detail"]


def test_import_all_progress_from_object():
    document = {
        "schema_version": "2.0",
        "courses": {"ddp1": {"statuses": {FIRST: "Covered"}}},
    }
    response = client.post(
        "/api/progress/import",
        json={"document": document},
    )
    assert response.status_code == 200
    body = response.json()
    assert set(body) == {"courses"}
    assert set(body["courses"]) == {"ddp1"}
    assert body["courses"]["ddp1"]["statuses"][FIRST] == "Covered"
    assert len(body["courses"]["ddp1"]["statuses"]) == len(COURSE.topics)


def test_import_all_progress_from_json_string():
    document = {
        "schema_version": "2.0",
        "courses": {"ddp1": {"statuses": {FIRST: "Covered"}}},
    }
    response = client.post(
        "/api/progress/import",
        json={"document": json.dumps(document)},
    )
    assert response.status_code == 200
    assert response.json()["courses"]["ddp1"]["statuses"][FIRST] == "Covered"


def test_import_legacy_document_is_422():
    document = {
        "schema_version": "1.0",
        "course_id": "ddp1",
        "statuses": {FIRST: "Covered"},
    }
    response = client.post(
        "/api/progress/import",
        json={"document": document},
    )
    assert response.status_code == 422
    assert "no longer supported" in response.json()["detail"]


def test_import_unknown_course_is_422():
    response = client.post(
        "/api/progress/import",
        json={
            "document": {
                "schema_version": "2.0",
                "courses": {"not-a-course": {"statuses": {}}},
            }
        },
    )
    assert response.status_code == 422
    assert "unknown course ids" in response.json()["detail"]


def test_import_unknown_topic_is_422():
    document = {
        "schema_version": "2.0",
        "courses": {"ddp1": {"statuses": {"not-a-topic": "Partial"}}},
    }
    response = client.post(
        "/api/progress/import",
        json={"document": document},
    )
    assert response.status_code == 422
    assert "not-a-topic" in response.json()["detail"]


def test_import_invalid_document_is_422_with_readable_detail():
    response = client.post(
        "/api/progress/import",
        json={"document": "not json"},
    )
    assert response.status_code == 422
    assert isinstance(response.json()["detail"], str)
    assert "valid JSON" in response.json()["detail"]


def test_root_serves_html():
    response = client.get("/")
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/html")
    assert "Grafit" in response.text


def test_catch_all_serves_custom_404():
    for path in ("/some/deep/link", "/404.html"):
        response = client.get(path)
        assert response.status_code == 404
        assert response.headers["content-type"].startswith("text/html")
        assert 'data-grafit-page="not-found"' in response.text


def test_error_preview_serves_html():
    response = client.get("/error.html")
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/html")
    assert 'data-grafit-page="error"' in response.text


def test_cors_allows_only_the_pages_origin():
    allowed = client.get(
        "/api/courses",
        headers={"Origin": "https://athaurian.github.io"},
    )
    assert allowed.status_code == 200
    assert allowed.headers["access-control-allow-origin"] == (
        "https://athaurian.github.io"
    )

    rejected = client.get(
        "/api/courses",
        headers={"Origin": "https://example.com"},
    )
    assert rejected.status_code == 200
    assert "access-control-allow-origin" not in rejected.headers

    preflight = client.options(
        "/api/courses/ddp1/view",
        headers={
            "Origin": "https://athaurian.github.io",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )
    assert preflight.status_code == 200
    assert preflight.headers["access-control-allow-methods"] == "GET, POST"
