"""Structural validation tests."""

import json
from dataclasses import replace
from pathlib import Path

import jsonschema
import pytest

from grafit_engine import CourseError, Edge, load_course, validate
from paths import ROOT, TESTS

DATASET = ROOT / "data" / "courses" / "ddp1.json"
SCHEMA = ROOT / "data" / "courses" / "course.schema.json"
FIXTURES = TESTS / "fixtures"


def test_committed_dataset_passes_every_check():
    assert validate(load_course(DATASET), {}) == ()


def test_schema_rejects_a_course_without_edges():
    raw = json.loads(DATASET.read_text(encoding="utf-8"))
    raw["edges"] = []
    with pytest.raises(jsonschema.ValidationError):
        jsonschema.validate(raw, json.loads(SCHEMA.read_text(encoding="utf-8")))


def test_missing_schema_version_is_rejected(tmp_path: Path):
    raw = json.loads(DATASET.read_text(encoding="utf-8"))
    del raw["schema_version"]
    path = tmp_path / "missing-schema-version.json"
    path.write_text(json.dumps(raw), encoding="utf-8")
    with pytest.raises(CourseError, match="schema_version"):
        load_course(path)


def test_missing_prerequisites_are_rejected(tmp_path: Path):
    raw = json.loads(DATASET.read_text(encoding="utf-8"))
    del raw["nodes"][0]["prerequisites"]
    path = tmp_path / "missing-prerequisites.json"
    path.write_text(json.dumps(raw), encoding="utf-8")
    with pytest.raises(CourseError, match="prerequisites"):
        load_course(path)


@pytest.mark.parametrize("value", [True, 1.5, "145"])
def test_slide_indices_require_integers(tmp_path: Path, value: object):
    raw = json.loads(DATASET.read_text(encoding="utf-8"))
    raw["nodes"][0]["reference"]["slide_numbers_by_key"] = {"slide:221212": [value]}
    path = tmp_path / "invalid-slide-index.json"
    path.write_text(json.dumps(raw), encoding="utf-8")
    with pytest.raises(CourseError, match="slide_numbers_by_key"):
        load_course(path)


def test_reference_titles_require_strings(tmp_path: Path):
    raw = json.loads(DATASET.read_text(encoding="utf-8"))
    raw["nodes"][0]["reference"]["slide_file_titles"] = [7]
    path = tmp_path / "invalid-slide-title.json"
    path.write_text(json.dumps(raw), encoding="utf-8")
    with pytest.raises(CourseError, match="slide_file_titles"):
        load_course(path)


def test_material_keys_must_not_be_empty(tmp_path: Path):
    raw = json.loads(DATASET.read_text(encoding="utf-8"))
    raw["nodes"][0]["reference"]["material_keys"] = [""]
    path = tmp_path / "empty-material-key.json"
    path.write_text(json.dumps(raw), encoding="utf-8")
    with pytest.raises(CourseError, match="material_keys"):
        load_course(path)


def test_duplicate_material_keys_are_rejected(tmp_path: Path):
    raw = json.loads(DATASET.read_text(encoding="utf-8"))
    raw["nodes"][0]["reference"]["material_keys"] = [
        "slide:221212",
        "slide:221212",
    ]
    path = tmp_path / "duplicate-material-key.json"
    path.write_text(json.dumps(raw), encoding="utf-8")
    with pytest.raises(CourseError, match="material_keys"):
        load_course(path)


def test_supporting_material_keys_must_be_declared(tmp_path: Path):
    raw = json.loads(DATASET.read_text(encoding="utf-8"))
    raw["nodes"][0]["reference"]["supporting_materials"] = [
        {"key": "practice:unknown", "title": "Practice", "kind": "practice"}
    ]
    path = tmp_path / "unknown-supporting-material.json"
    path.write_text(json.dumps(raw), encoding="utf-8")
    with pytest.raises(CourseError, match="supporting material keys"):
        load_course(path)


def test_supporting_materials_reject_slide_and_lab_kinds(tmp_path: Path):
    raw = json.loads(DATASET.read_text(encoding="utf-8"))
    reference = raw["nodes"][0]["reference"]
    reference["supporting_materials"] = [
        {"key": reference["material_keys"][0], "title": "Slide", "kind": "slide"}
    ]
    path = tmp_path / "invalid-supporting-kind.json"
    path.write_text(json.dumps(raw), encoding="utf-8")
    with pytest.raises(CourseError, match="supporting materials must be"):
        load_course(path)


def test_prerequisites_require_strings(tmp_path: Path):
    raw = json.loads(DATASET.read_text(encoding="utf-8"))
    raw["nodes"][0]["prerequisites"] = [7]
    path = tmp_path / "invalid-prerequisite.json"
    path.write_text(json.dumps(raw), encoding="utf-8")
    with pytest.raises(CourseError, match="prerequisites"):
        load_course(path)


def test_cycle_fixture_is_rejected():
    errors = validate(load_course(FIXTURES / "fixture_cycle.json"), {})
    assert any("cycle in prerequisite graph" in error for error in errors)


def test_unsupported_status_in_client_state_is_rejected():
    course = load_course(DATASET)
    errors = validate(course, {course.topics[0].id: "Done"})
    assert "unsupported status: Done" in errors


def test_status_for_unknown_topic_is_rejected():
    errors = validate(load_course(DATASET), {"ghost": "Covered"})
    assert "status for unknown topic: ghost" in errors


def test_duplicate_identity_is_rejected():
    original = load_course(DATASET)
    duplicate = replace(original.topics[1], id=original.topics[0].id)
    altered = replace(
        original, topics=(original.topics[0], duplicate, *original.topics[2:])
    )
    assert any("duplicate topic id" in error for error in validate(altered, {}))


def test_unregistered_edge_target_is_rejected():
    original = load_course(DATASET)
    broken = replace(original.edges[0], target="not-declared")
    altered = replace(original, edges=(broken, *original.edges[1:]))
    assert any(
        "edge references an unknown topic" in error for error in validate(altered, {})
    )


def test_declared_prerequisite_without_incoming_edge_is_rejected():
    original = load_course(DATASET)
    target = next(item for item in original.topics if item.prerequisites)
    changed = replace(target, prerequisites=("ghost",))
    topics = tuple(
        changed if item.id == target.id else item for item in original.topics
    )
    edges = tuple(item for item in original.edges if item.target != target.id)
    altered = replace(original, topics=topics, edges=edges)
    assert any(
        "prerequisites do not match incoming edges" in error
        for error in validate(altered, {})
    )


def test_declared_prerequisite_must_match_an_incoming_edge():
    original = load_course(DATASET)
    target = next(item for item in original.topics if item.prerequisites)
    changed = replace(target, prerequisites=(*target.prerequisites, "ghost"))
    topics = tuple(
        changed if item.id == target.id else item for item in original.topics
    )
    altered = replace(original, topics=topics)
    assert any(
        "prerequisites do not match incoming edges" in error
        for error in validate(altered, {})
    )


def test_unlisted_incoming_edge_is_rejected():
    original = load_course(DATASET)
    target = next(
        item
        for item in original.topics
        if item.prerequisites
        and any(
            other.week < item.week and other.id not in item.prerequisites
            for other in original.topics
        )
    )
    source = next(
        item.id
        for item in original.topics
        if item.week < target.week and item.id not in target.prerequisites
    )
    extra = Edge(
        source=source,
        target=target.id,
        basis=original.edges[0].basis,
        audit_status=original.edges[0].audit_status,
    )
    altered = replace(original, edges=(*original.edges, extra))
    assert any(
        "prerequisites do not match incoming edges" in error
        for error in validate(altered, {})
    )
