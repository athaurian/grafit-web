"""Status synchronization tests for the stateless view endpoint."""

from fastapi.testclient import TestClient

from grafit_engine import discover_courses
from grafit_server.app import app

client = TestClient(app)
COURSE = discover_courses()["ddp1"]


def _view(statuses):
    return client.post(
        "/api/courses/ddp1/view",
        json={"statuses": statuses, "selected_topic": None},
    )


def test_sync_statuses_copies_valid_edits():
    response = _view(
        {
            "ddp1-w01-introduction": "Covered",
            "ddp1-w02-variables": "Partial",
        }
    )
    assert response.status_code == 200
    statuses = response.json()["statuses"]
    assert statuses["ddp1-w01-introduction"] == "Covered"
    assert statuses["ddp1-w02-variables"] == "Partial"
    counts = response.json()["counts"]
    assert counts["covered"] == 1
    assert counts["partial"] == 1
    assert counts["topics"] == len(COURSE.topics)


def test_missing_statuses_default_to_missing():
    response = _view({"ddp1-w01-introduction": "Covered"})
    statuses = response.json()["statuses"]
    assert set(statuses) == {item.id for item in COURSE.topics}
    assert statuses["ddp1-w02-variables"] == "Missing"
    assert response.json()["counts"]["missing"] == len(COURSE.topics) - 1


def test_status_for_unknown_topic_is_reported():
    response = _view({"not-a-topic": "Covered"})
    assert response.status_code == 200
    result = response.json()
    assert "status for unknown topic: not-a-topic" in result["errors"]
    assert "not-a-topic" not in result["statuses"]
