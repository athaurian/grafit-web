"""Parsing helpers and discovery for course JSON files."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from grafit_engine.course.model import (
    BibliographyEntry,
    Course,
    CourseError,
    Edge,
    MaterialPointer,
    Reference,
    StudyItem,
    StudyMaterial,
    Topic,
    TopicStudy,
)

DATA_DIR = Path(__file__).resolve().parents[3] / "data" / "courses"


def _field(mapping: dict[str, Any], key: str, kind: type, where: str) -> Any:
    if key not in mapping:
        raise CourseError(f"{where}: missing field {key}")
    value = mapping[key]
    if not isinstance(value, kind):
        raise CourseError(f"{where}: field {key} has the wrong type")
    return value


def _string_items(
    raw: dict[str, Any],
    key: str,
    where: str,
    nonempty: bool = False,
) -> tuple[str, ...]:
    values = _field(raw, key, list, where)
    for value in values:
        if not isinstance(value, str) or (nonempty and not value):
            raise CourseError(f"{where}: field {key} has the wrong item type")
    return tuple(values)


def _parse_reference(raw: dict[str, Any], where: str) -> Reference:
    lab = raw.get("lab_topic")
    location = raw.get("location_label")
    material_keys = (
        _string_items(raw, "material_keys", where, nonempty=True)
        if "material_keys" in raw
        else ()
    )
    if len(material_keys) != len(set(material_keys)):
        raise CourseError(f"{where}: field material_keys contains duplicates")
    supporting_raw = raw.get("supporting_materials", [])
    if not isinstance(supporting_raw, list):
        raise CourseError(f"{where}: field supporting_materials has the wrong type")
    supporting_materials = tuple(
        _parse_material_pointer(item, f"{where} supporting material {index}")
        for index, item in enumerate(supporting_raw)
    )
    supporting_keys = [material.key for material in supporting_materials]
    if len(supporting_keys) != len(set(supporting_keys)):
        raise CourseError(f"{where}: field supporting_materials contains duplicates")
    if any(
        material.kind not in {"material", "practice"}
        for material in supporting_materials
    ):
        raise CourseError(f"{where}: supporting materials must be material or practice")
    if not set(supporting_keys) <= set(material_keys):
        raise CourseError(
            f"{where}: supporting material keys must appear in material_keys"
        )
    slide_numbers_by_key = _field(raw, "slide_numbers_by_key", dict, where)
    if lab is not None and not isinstance(lab, str):
        raise CourseError(f"{where}: field lab_topic has the wrong type")
    if location is not None and not isinstance(location, str):
        raise CourseError(f"{where}: field location_label has the wrong type")
    parsed_slide_numbers: list[tuple[str, tuple[int, ...]]] = []
    for key, numbers in slide_numbers_by_key.items():
        if not key or not isinstance(numbers, list):
            raise CourseError(f"{where}: field slide_numbers_by_key has the wrong type")
        for number in numbers:
            if isinstance(number, bool) or not isinstance(number, int):
                raise CourseError(
                    f"{where}: field slide_numbers_by_key has the wrong item type"
                )
        parsed_slide_numbers.append((key, tuple(numbers)))
    return Reference(
        availability=_field(raw, "availability", str, where),
        slide_file_titles=_string_items(raw, "slide_file_titles", where),
        slide_numbers_by_key=tuple(parsed_slide_numbers),
        lab_topic=lab,
        location_label=location,
        question_codes=_string_items(raw, "question_codes", where),
        provenance=_field(raw, "provenance", str, where),
        publication_ready=_field(raw, "publication_ready", bool, where),
        material_keys=material_keys,
        supporting_materials=supporting_materials,
    )


def _parse_material_pointer(raw: dict[str, Any], where: str) -> MaterialPointer:
    key = _field(raw, "key", str, where)
    if not key:
        raise CourseError(f"{where}: field key must not be empty")
    kind = _field(raw, "kind", str, where)
    if kind not in {"slide", "lab", "material", "practice"}:
        raise CourseError(f"{where}: field kind has an unsupported value")
    return MaterialPointer(
        key=key,
        title=_field(raw, "title", str, where),
        kind=kind,
    )


BIBLIOGRAPHY_KINDS = {
    "book",
    "open_textbook",
    "course_notes",
    "documentation",
    "video",
    "website",
    "tool",
}

EXERCISE_KINDS = {"textbook", "practice_set", "past_exam", "quiz", "lab"}


def _optional_string(raw: dict[str, Any], key: str, where: str) -> str | None:
    if key not in raw:
        return None
    value = raw[key]
    if not isinstance(value, str) or not value:
        raise CourseError(f"{where}: field {key} has the wrong type")
    return value


def _optional_string_items(
    raw: dict[str, Any],
    key: str,
    where: str,
) -> tuple[str, ...]:
    if key not in raw:
        return ()
    return _string_items(raw, key, where, nonempty=True)


def _public_url(value: str | None, where: str) -> str | None:
    if value is not None and not value.startswith(("http://", "https://")):
        raise CourseError(f"{where}: field url must use http or https")
    return value


def _parse_bibliography_entry(
    raw: dict[str, Any],
    where: str,
) -> BibliographyEntry:
    if not isinstance(raw, dict):
        raise CourseError(f"{where}: bibliography entry must be an object")
    kind = _field(raw, "kind", str, where)
    if kind not in BIBLIOGRAPHY_KINDS:
        raise CourseError(f"{where}: field kind has an unsupported value")
    year = raw.get("year")
    if year is not None and (isinstance(year, bool) or not isinstance(year, int)):
        raise CourseError(f"{where}: field year has the wrong type")
    return BibliographyEntry(
        id=_field(raw, "id", str, where),
        kind=kind,
        title=_field(raw, "title", str, where),
        publication_ready=_field(raw, "publication_ready", bool, where),
        authors=_optional_string_items(raw, "authors", where),
        edition=_optional_string(raw, "edition", where),
        year=year,
        publisher=_optional_string(raw, "publisher", where),
        url=_public_url(_optional_string(raw, "url", where), where),
    )


def _parse_study_item(
    raw: dict[str, Any],
    where: str,
    require_kind: bool,
) -> StudyItem:
    if not isinstance(raw, dict):
        raise CourseError(f"{where}: study item must be an object")
    kind = None
    if require_kind:
        kind = _field(raw, "kind", str, where)
        if kind not in EXERCISE_KINDS:
            raise CourseError(f"{where}: field kind has an unsupported value")
    return StudyItem(
        id=_field(raw, "id", str, where),
        title=_field(raw, "title", str, where),
        kind=kind,
        bibliography_id=_optional_string(raw, "bibliography_id", where),
        source=_optional_string(raw, "source", where),
        locator=_optional_string(raw, "locator", where),
        url=_public_url(_optional_string(raw, "url", where), where),
        note=_optional_string(raw, "note", where),
        publication_ready=_field(raw, "publication_ready", bool, where),
    )


def _parse_study_items(
    raw: dict[str, Any],
    key: str,
    where: str,
    require_kind: bool,
    require_reference: bool,
) -> tuple[StudyItem, ...]:
    values = raw.get(key, [])
    if not isinstance(values, list):
        raise CourseError(f"{where}: field {key} has the wrong type")
    items: list[StudyItem] = []
    for index, value in enumerate(values):
        item = _parse_study_item(
            value,
            f"{where} {key} {index}",
            require_kind,
        )
        if require_reference and item.bibliography_id is None and item.url is None:
            raise CourseError(
                f"{where}: recommended item {item.id} needs bibliography_id or url"
            )
        items.append(item)
    return tuple(items)


def _parse_study(raw: Any, where: str) -> TopicStudy:
    if not isinstance(raw, dict):
        raise CourseError(f"{where}: field study has the wrong type")
    materials_raw = raw.get("materials", [])
    if not isinstance(materials_raw, list):
        raise CourseError(f"{where}: field materials has the wrong type")
    materials: list[StudyMaterial] = []
    for index, value in enumerate(materials_raw):
        if not isinstance(value, dict):
            raise CourseError(
                f"{where} materials {index}: study material must be an object"
            )
        key = _field(value, "key", str, f"{where} materials {index}")
        if not key:
            raise CourseError(f"{where} materials {index}: field key must not be empty")
        materials.append(
            StudyMaterial(
                key=key,
                publication_ready=_field(
                    value,
                    "publication_ready",
                    bool,
                    f"{where} materials {index}",
                ),
            )
        )
    return TopicStudy(
        readings=_parse_study_items(raw, "readings", where, False, False),
        exercises=_parse_study_items(raw, "exercises", where, True, False),
        recommended=_parse_study_items(raw, "recommended", where, False, True),
        materials=tuple(materials),
    )


def _parse_topic(raw: dict[str, Any], where: str) -> Topic:
    week = _field(raw, "week", int, where)
    if isinstance(week, bool) or week < 1:
        raise CourseError(f"{where}: week must be a positive integer")
    prerequisites = _string_items(raw, "prerequisites", where)
    study_raw = raw.get("study")
    return Topic(
        id=_field(raw, "id", str, where),
        week=week,
        sub_cpmk=_field(raw, "sub_cpmk", str, where),
        title=_field(raw, "title", str, where),
        prerequisites=prerequisites,
        reference=_parse_reference(_field(raw, "reference", dict, where), where),
        study=_parse_study(study_raw, where) if study_raw is not None else None,
    )


def _parse_edge(raw: dict[str, Any], where: str) -> Edge:
    return Edge(
        source=_field(raw, "from", str, where),
        target=_field(raw, "to", str, where),
        basis=_field(raw, "basis", str, where),
        audit_status=_field(raw, "audit_status", str, where),
    )


def load_course(path: str | Path) -> Course:
    """Load one course file."""
    source = Path(path)
    raw = json.loads(source.read_text(encoding="utf-8"))
    if not isinstance(raw, dict):
        raise CourseError(f"{source}: course file must contain an object")
    schema_version = _field(raw, "schema_version", str, "course")
    if schema_version != "1.0":
        raise CourseError(f"{source}: unsupported schema_version: {schema_version}")
    meta = _field(raw, "course", dict, "course")
    unassigned_materials = meta.get("unassigned_materials", [])
    if not isinstance(unassigned_materials, list):
        raise CourseError("course: field unassigned_materials has the wrong type")
    bibliography_raw = meta.get("bibliography", [])
    if not isinstance(bibliography_raw, list):
        raise CourseError("course: field bibliography has the wrong type")
    bibliography = tuple(
        _parse_bibliography_entry(item, f"bibliography {index}")
        for index, item in enumerate(bibliography_raw)
    )
    bibliography_ids = [entry.id for entry in bibliography]
    if len(bibliography_ids) != len(set(bibliography_ids)):
        raise CourseError("course: field bibliography contains duplicate ids")
    return Course(
        id=_field(meta, "id", str, "course"),
        code=_field(meta, "code", str, "course"),
        name=_field(meta, "name", str, "course"),
        term=_field(meta, "term", str, "course"),
        reviewed_on=_field(meta, "reviewed_on", str, "course"),
        source_scope_label=_field(meta, "source_scope_label", str, "course"),
        audit_status=_field(meta, "audit_status", str, "course"),
        topics=tuple(
            _parse_topic(item, f"node {index}")
            for index, item in enumerate(_field(raw, "nodes", list, "course"))
        ),
        edges=tuple(
            _parse_edge(item, f"edge {index}")
            for index, item in enumerate(_field(raw, "edges", list, "course"))
        ),
        unassigned_materials=tuple(
            _parse_material_pointer(item, f"unassigned material {index}")
            for index, item in enumerate(unassigned_materials)
        ),
        bibliography=bibliography,
    )


def discover_courses(directory: Path = DATA_DIR) -> dict[str, Course]:
    """Load every course file in a directory, keyed by course id."""
    courses: dict[str, Course] = {}
    for path in sorted(directory.glob("*.json")):
        if path.name.endswith(".schema.json"):
            continue
        course = load_course(path)
        courses[course.id] = course
    return courses
