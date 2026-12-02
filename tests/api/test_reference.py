"""Reference data contract tests for the course detail endpoint."""

from fastapi.testclient import TestClient

from grafit_engine import load_course
from grafit_server.app import app
from paths import ROOT

DATASET = ROOT / "data" / "courses" / "ddp1.json"

client = TestClient(app)

EXPECTED_KEYS = {
    "availability",
    "slide_file_titles",
    "slide_numbers_by_key",
    "lab_topic",
    "location_label",
    "question_codes",
    "provenance",
    "publication_ready",
    "material_keys",
    "supporting_materials",
}

EXPECTED_STUDY_KEYS = {"readings", "exercises", "recommended", "materials"}


def test_present_topic_has_reference_details():
    course = load_course(DATASET)
    topic = next(
        item for item in course.topics if item.reference.availability == "present"
    )
    assert topic.reference.slide_file_titles or any(
        numbers for _, numbers in topic.reference.slide_numbers_by_key
    )
    assert topic.reference.location_label
    assert topic.reference.provenance


def test_absent_topic_has_no_reference_files():
    course = load_course(DATASET)
    topic = next(
        item for item in course.topics if item.reference.availability == "none"
    )
    assert topic.reference.slide_file_titles == ()
    assert topic.reference.slide_numbers_by_key == ()
    assert topic.reference.question_codes == ()


def test_reference_shape_matches_api_contract():
    response = client.get("/api/courses/ddp1")
    assert response.status_code == 200
    body = response.json()
    assert set(body) == {
        "id",
        "code",
        "name",
        "term",
        "reviewed_on",
        "source_scope_label",
        "audit_status",
        "topics",
        "edges",
        "unassigned_materials",
        "bibliography",
    }
    reference = body["topics"][0]["reference"]
    assert set(reference) == EXPECTED_KEYS
    assert reference["supporting_materials"] == []
    assert set(body["topics"][0]["study"]) == EXPECTED_STUDY_KEYS
    assert set(body["topics"][0]) == {
        "id",
        "week",
        "sub_cpmk",
        "title",
        "prerequisites",
        "reference",
        "study",
    }
    assert "status" not in body["topics"][0]


def test_supporting_material_is_exposed_by_the_api():
    response = client.get("/api/courses/psd")
    assert response.status_code == 200
    body = response.json()
    topic = next(item for item in body["topics"] if item["week"] == 2)
    assert topic["reference"]["supporting_materials"] == [
        {
            "key": "material:216126",
            "title": "Floating-Point Numbers",
            "kind": "material",
        }
    ]
    assert body["unassigned_materials"] == []


def test_calc_practice_pointer_is_exposed_by_the_api():
    response = client.get("/api/courses/calc1")
    assert response.status_code == 200
    body = response.json()
    topic = next(item for item in body["topics"] if item["week"] == 1)
    assert topic["reference"]["lab_topic"] is None
    assert {
        "key": "practice:calc1-218731-01",
        "title": "Worksheet 1",
        "kind": "practice",
    } in topic["reference"]["supporting_materials"]


def test_root_topic_has_no_prerequisites_and_exposes_its_dependent():
    first = load_course(DATASET).topics[0]
    response = client.post(
        "/api/courses/ddp1/view",
        json={"statuses": {}, "selected_topic": first.id},
    )
    assert response.status_code == 200
    result = response.json()
    assert result["prerequisites"][first.id] == []
    assert result["dependents"][first.id] == ["ddp1-w02-variables"]


def test_authored_learning_edges_are_exposed_by_the_api():
    for course_id in ("ddp1", "dm1", "calc1", "psd"):
        response = client.get(f"/api/courses/{course_id}")
        assert response.status_code == 200
        edges = response.json()["edges"]
        assert edges


def test_calc1_integral_progression_is_exposed_by_the_api():
    response = client.get("/api/courses/calc1")
    assert response.status_code == 200
    pairs = {(edge["source"], edge["target"]) for edge in response.json()["edges"]}
    assert (
        "calc1-w12-definite-integrals",
        "calc1-w13-integral-applications-area-and-volume",
    ) in pairs
