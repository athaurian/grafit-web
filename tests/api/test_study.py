"""Study content parsing, validation, and API publication tests."""

import json
from dataclasses import replace
from pathlib import Path

import jsonschema
import pytest

from grafit_engine import (
    BibliographyEntry,
    CourseError,
    StudyItem,
    StudyMaterial,
    TopicStudy,
    load_course,
    validate,
)
from grafit_server.app import _course_detail
from paths import ROOT

DATASET = ROOT / "data" / "courses" / "ddp1.json"
SCHEMA = ROOT / "data" / "courses" / "course.schema.json"


def study_payload() -> dict:
    raw = json.loads(DATASET.read_text(encoding="utf-8"))
    raw["course"].pop("bibliography", None)
    for node in raw["nodes"]:
        node.pop("study", None)
    raw["course"]["bibliography"] = [
        {
            "id": "think-python-3e",
            "kind": "open_textbook",
            "title": "Think Python",
            "authors": ["Allen B. Downey"],
            "edition": "3rd",
            "year": 2023,
            "publisher": "Green Tea Press",
            "url": "https://allendowney.github.io/ThinkPython/",
            "publication_ready": True,
        },
        {
            "id": "course-guide",
            "kind": "course_notes",
            "title": "Course guide",
            "publication_ready": False,
        },
    ]
    first = raw["nodes"][0]
    first["study"] = {
        "readings": [
            {
                "id": "reading:published",
                "title": "Programming as a way of thinking",
                "bibliography_id": "think-python-3e",
                "locator": "Chapter 1",
                "publication_ready": True,
            },
            {
                "id": "reading:unpublished",
                "title": "Draft reading",
                "publication_ready": False,
            },
        ],
        "exercises": [
            {
                "id": "exercise:published",
                "title": "Practice set",
                "kind": "practice_set",
                "url": "https://example.com/practice",
                "publication_ready": True,
            }
        ],
        "recommended": [
            {
                "id": "recommended:published",
                "title": "Video course",
                "url": "https://example.com/video",
                "publication_ready": True,
            }
        ],
        "materials": [
            {"key": "slide:221212", "publication_ready": True},
            {"key": "lab:222440", "publication_ready": False},
        ],
    }
    return raw


def test_study_payload_matches_schema() -> None:
    schema = json.loads(SCHEMA.read_text(encoding="utf-8"))
    jsonschema.validate(study_payload(), schema)


def test_recommended_item_requires_a_link() -> None:
    raw = study_payload()
    raw["nodes"][0]["study"]["recommended"][0].pop("url")
    schema = json.loads(SCHEMA.read_text(encoding="utf-8"))

    with pytest.raises(jsonschema.ValidationError):
        jsonschema.validate(raw, schema)


def test_study_fields_parse(tmp_path: Path) -> None:
    raw = study_payload()
    path = tmp_path / "study-course.json"
    path.write_text(json.dumps(raw), encoding="utf-8")
    course = load_course(path)
    first = course.topics[0]

    assert course.bibliography[0].id == "think-python-3e"
    assert course.bibliography[0].authors == ("Allen B. Downey",)
    assert first.study is not None
    assert first.study.readings[0].bibliography_id == "think-python-3e"
    assert first.study.exercises[0].kind == "practice_set"
    assert first.study.materials[0].key == "slide:221212"

    assert validate(course, {}) == ()


def test_study_rejects_unknown_bibliography_and_material_key(tmp_path: Path) -> None:
    raw = study_payload()
    raw["nodes"][0]["study"]["readings"][0]["bibliography_id"] = "missing"
    raw["nodes"][0]["study"]["materials"][0]["key"] = "material:missing"
    path = tmp_path / "study-invalid-course.json"
    path.write_text(json.dumps(raw), encoding="utf-8")
    errors = validate(load_course(path), {})

    assert any("unknown bibliography entry: missing" in error for error in errors)
    assert any("unknown key: material:missing" in error for error in errors)


def test_study_rejects_published_item_with_unpublished_bibliography(tmp_path: Path) -> None:
    raw = study_payload()
    raw["nodes"][0]["study"]["readings"][0]["bibliography_id"] = "course-guide"
    path = tmp_path / "study-unpublished-course.json"
    path.write_text(json.dumps(raw), encoding="utf-8")
    errors = validate(load_course(path), {})

    assert any(
        "published study item references an unpublished bibliography entry" in error
        for error in errors
    )


def test_study_rejects_duplicate_item_ids(tmp_path: Path) -> None:
    raw = study_payload()
    duplicated = dict(raw["nodes"][0]["study"]["readings"][1])
    duplicated["id"] = "reading:published"
    raw["nodes"][0]["study"]["readings"].append(duplicated)
    path = tmp_path / "study-duplicate-course.json"
    path.write_text(json.dumps(raw), encoding="utf-8")
    errors = validate(load_course(path), {})

    assert "duplicate study item id: reading:published" in errors


def test_study_rejects_duplicate_bibliography_ids(tmp_path: Path) -> None:
    raw = study_payload()
    raw["course"]["bibliography"][1]["id"] = "think-python-3e"
    path = tmp_path / "study-duplicate-bibliography.json"
    path.write_text(json.dumps(raw), encoding="utf-8")

    with pytest.raises(CourseError, match="duplicate ids"):
        load_course(path)


def test_study_serializer_publishes_ready_items_only() -> None:
    course = load_course(DATASET)
    first = course.topics[0]
    bibliography = (
        BibliographyEntry(
            id="think-python-3e",
            kind="open_textbook",
            title="Think Python",
            publication_ready=True,
            authors=("Allen B. Downey",),
            url="https://allendowney.github.io/ThinkPython/",
        ),
        BibliographyEntry(
            id="course-guide",
            kind="course_notes",
            title="Course guide",
            publication_ready=False,
        ),
    )

    def item(
        item_id: str,
        *,
        ready: bool,
        bibliography_id: str | None = None,
        url: str | None = None,
    ) -> StudyItem:
        return StudyItem(
            id=item_id,
            title=item_id,
            kind=None,
            bibliography_id=bibliography_id,
            source=None,
            locator=None,
            url=url,
            note=None,
            publication_ready=ready,
        )

    study = TopicStudy(
        readings=(
            item("reading:ready", ready=True, bibliography_id="think-python-3e"),
            item("reading:draft", ready=False, bibliography_id="think-python-3e"),
            item("reading:unready-source", ready=True, bibliography_id="course-guide"),
        ),
        exercises=(
            StudyItem(
                id="exercise:ready",
                title="Practice set",
                kind="practice_set",
                bibliography_id=None,
                source=None,
                locator="Lesson 1",
                url="https://example.com/practice",
                note=None,
                publication_ready=True,
            ),
        ),
        recommended=(
            item("recommended:ready", ready=True, url="https://example.com/video"),
        ),
        materials=(
            StudyMaterial(key="slide:221212", publication_ready=True),
            StudyMaterial(key="lab:222440", publication_ready=False),
        ),
    )
    altered = replace(
        course,
        bibliography=bibliography,
        topics=(replace(first, study=study), *course.topics[1:]),
    )
    detail = _course_detail(altered)

    assert [entry["id"] for entry in detail["bibliography"]] == [
        "think-python-3e"
    ]
    first_out = detail["topics"][0]
    assert [item["id"] for item in first_out["study"]["readings"]] == [
        "reading:ready"
    ]
    assert first_out["study"]["readings"][0]["source"] == "Think Python"
    assert first_out["study"]["readings"][0]["url"] == (
        "https://allendowney.github.io/ThinkPython/"
    )
    assert [item["id"] for item in first_out["study"]["exercises"]] == [
        "exercise:ready"
    ]
    assert [item["id"] for item in first_out["study"]["recommended"]] == [
        "recommended:ready"
    ]
    assert [item["key"] for item in first_out["study"]["materials"]] == [
        "slide:221212"
    ]
    assert first_out["study"]["materials"][0]["kind"] == "slide"
    assert first_out["study"]["materials"][0]["title"] == (
        "01 - Introduction to Programming and Computer System"
    )
