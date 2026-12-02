"""Shared coverage and publication contracts for authored Study content."""

from __future__ import annotations

import json
import runpy
from urllib.parse import urlsplit

import jsonschema
import pytest

from grafit_engine import discover_courses, load_course, validate
from grafit_server.app import _course_detail
from paths import ROOT

COURSE_DIR = ROOT / "data" / "courses"
SCHEMA = json.loads((COURSE_DIR / "course.schema.json").read_text(encoding="utf-8"))
COURSE_FILES = {
    "ddp1": COURSE_DIR / "ddp1.json",
    "dm1": COURSE_DIR / "dm1.json",
    "calc1": COURSE_DIR / "calc1.json",
    "psd": COURSE_DIR / "psd.json",
}
MINIMUM_COUNTS = {"readings": 2, "exercises": 2, "recommended": 1}


def read_course(course_id: str) -> dict:
    return json.loads(COURSE_FILES[course_id].read_text(encoding="utf-8"))


def published(items: list[dict]) -> list[dict]:
    return [item for item in items if item["publication_ready"]]


def resolved_url(item: dict, bibliography: dict[str, dict]) -> str | None:
    return item.get("url") or bibliography.get(item.get("bibliography_id"), {}).get(
        "url"
    )


@pytest.mark.parametrize("course_id", sorted(COURSE_FILES))
def test_course_file_matches_the_authoritative_schema(course_id: str) -> None:
    validator = jsonschema.Draft202012Validator(
        SCHEMA,
        format_checker=jsonschema.FormatChecker(),
    )
    validator.validate(read_course(course_id))


@pytest.mark.parametrize("course_id", sorted(COURSE_FILES))
def test_every_topic_meets_the_published_coverage_baseline(course_id: str) -> None:
    raw = read_course(course_id)

    for node in raw["nodes"]:
        study = node.get("study")
        assert study is not None, f"{node['id']} has no Study object"
        for section, minimum in MINIMUM_COUNTS.items():
            count = len(published(study.get(section, [])))
            assert count >= minimum, (
                f"{node['id']} has {count} published {section}, expected at least {minimum}"
            )


@pytest.mark.parametrize("course_id", sorted(COURSE_FILES))
def test_published_study_sources_are_public_and_locatable(course_id: str) -> None:
    raw = read_course(course_id)
    bibliography = {
        entry["id"]: entry
        for entry in raw["course"].get("bibliography", [])
        if entry["publication_ready"]
    }

    assert len(bibliography) >= 3, f"{course_id} needs at least three public sources"
    for entry in bibliography.values():
        url = entry.get("url")
        assert url, f"{entry['id']} has no public URL"
        parsed_entry = urlsplit(url)
        assert parsed_entry.scheme == "https", f"{entry['id']} must use HTTPS"
        assert parsed_entry.hostname != "scele.cs.ui.ac.id", (
            f"{entry['id']} publishes a restricted SCELE URL"
        )

    for node in raw["nodes"]:
        study = node.get("study", {})
        for section in ("readings", "exercises", "recommended"):
            for item in published(study.get(section, [])):
                assert item.get("bibliography_id") or item.get("source"), (
                    f"{item['id']} has no source citation"
                )
                url = resolved_url(item, bibliography)
                assert url, f"{item['id']} has no public URL"
                parsed = urlsplit(url)
                assert parsed.scheme == "https", f"{item['id']} must use HTTPS"
                assert parsed.hostname != "scele.cs.ui.ac.id", (
                    f"{item['id']} publishes a restricted SCELE URL"
                )
                if section in {"readings", "exercises"}:
                    assert item.get("locator"), f"{item['id']} needs a locator"


def test_study_item_ids_are_globally_unique_and_course_scoped() -> None:
    seen: dict[str, str] = {}

    for course_id in sorted(COURSE_FILES):
        raw = read_course(course_id)
        for node in raw["nodes"]:
            study = node.get("study", {})
            for section in ("readings", "exercises", "recommended"):
                for item in study.get(section, []):
                    item_id = item["id"]
                    assert item_id.startswith(f"{course_id}-"), (
                        f"{item_id} is not scoped to {course_id}"
                    )
                    assert item_id not in seen, (
                        f"{item_id} is duplicated in {seen.get(item_id)} and {course_id}"
                    )
                    seen[item_id] = course_id


def test_topics_do_not_repeat_identical_study_entries() -> None:
    for course_id in sorted(COURSE_FILES):
        raw = read_course(course_id)
        for node in raw["nodes"]:
            study = node.get("study", {})
            for section in ("readings", "exercises", "recommended"):
                entries = [
                    (item["title"], item.get("url"), item.get("locator"))
                    for item in published(study.get(section, []))
                ]
                assert len(entries) == len(set(entries)), (
                    f"{node['id']} repeats an identical {section} entry"
                )


def test_study_datasets_load_validate_and_serialize_published_content() -> None:
    courses = discover_courses(COURSE_DIR)
    assert set(courses) == set(COURSE_FILES)

    for course_id, course in courses.items():
        assert validate(course, {}) == ()
        detail = _course_detail(course)
        raw = read_course(course_id)
        raw_bibliography = {
            entry["id"]: entry
            for entry in raw["course"].get("bibliography", [])
            if entry["publication_ready"]
        }

        assert len(detail["bibliography"]) == len(raw_bibliography)
        for node, raw_node in zip(detail["topics"], raw["nodes"], strict=True):
            study = raw_node["study"]
            for section in ("readings", "exercises", "recommended"):
                expected = [
                    item
                    for item in published(study[section])
                    if resolved_url(item, raw_bibliography)
                ]
                assert [item["id"] for item in node["study"][section]] == [
                    item["id"] for item in expected
                ]


def test_all_courses_keep_progress_out_of_the_course_model() -> None:
    for course_id in sorted(COURSE_FILES):
        course = load_course(COURSE_FILES[course_id])
        assert all(not hasattr(topic, "status") for topic in course.topics)


@pytest.mark.skipif(
    not all(
        path.exists()
        for path in (
            ROOT / "research" / "inventories" / "ddp1-files.csv",
            ROOT / "research" / "inventories" / "ddp1-course-links.json",
            ROOT / "research" / "deck" / "ddp1-101" / "ddp1-101-metadata.json",
            ROOT
            / "research"
            / "scele"
            / "ddp1"
            / "admin"
            / "221198-jadwal-perkuliahan.txt",
        )
    ),
    reason="the ignored local research archive is required to rebuild DDP 1",
)
def test_ddp1_builder_reproduces_the_generated_dataset() -> None:
    builder = runpy.run_path(str(ROOT / "scripts" / "build_ddp1_dataset.py"))
    assert builder["build"]() == read_course("ddp1")
