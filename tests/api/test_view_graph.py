"""Graph payload contract tests for the React view endpoint."""

from fastapi.testclient import TestClient

from grafit_engine import discover_courses
from grafit_server.app import app
from paths import ROOT

DATASET = ROOT / "data" / "courses" / "ddp1.json"

client = TestClient(app)
COURSE = discover_courses()["ddp1"]


def _view(statuses=None, selected_topic=None):
    return client.post(
        "/api/courses/ddp1/view",
        json={"statuses": statuses or {}, "selected_topic": selected_topic},
    ).json()


def test_graph_payload_contains_every_topic_once():
    result = _view()
    ids = {item.id for item in COURSE.topics}
    assert set(result["labels"]) == ids
    assert set(result["prerequisites"]) == ids
    assert set(result["dependents"]) == ids
    assert result["counts"]["topics"] == len(ids)
    assert result["counts"]["edges"] == len(COURSE.edges)


def test_selected_topic_gets_transitive_prerequisite_distances():
    result = _view(selected_topic="ddp1-w11-recursion")
    assert result["chain"] == {
        "ddp1-w06-functions": 1,
        "ddp1-w02-variables": 2,
        "ddp1-w03-control": 2,
        "ddp1-w01-introduction": 3,
    }


def test_unknown_selected_topic_has_empty_chain():
    assert _view(selected_topic="not-a-topic")["chain"] == {}


def test_dataset_graph_is_structurally_clean():
    assert _view()["errors"] == []
