"""Serialization helpers that turn domain objects into API response dicts."""

from __future__ import annotations

from typing import Any


def _reference_out(reference: Any) -> dict[str, Any]:
    return {
        "availability": reference.availability,
        "slide_file_titles": list(reference.slide_file_titles),
        "slide_numbers_by_key": {
            key: list(numbers)
            for key, numbers in reference.slide_numbers_by_key
        },
        "lab_topic": reference.lab_topic,
        "location_label": reference.location_label,
        "question_codes": list(reference.question_codes),
        "provenance": reference.provenance,
        "publication_ready": reference.publication_ready,
        "material_keys": list(reference.material_keys),
        "supporting_materials": [
            {
                "key": material.key,
                "title": material.title,
                "kind": material.kind,
            }
            for material in reference.supporting_materials
        ],
    }


def _published_study_items(
    items: Any,
    bibliography_by_id: dict[str, Any],
) -> list[dict[str, Any]]:
    result: list[dict[str, Any]] = []
    for item in items:
        if not item.publication_ready:
            continue
        entry = (
            bibliography_by_id.get(item.bibliography_id)
            if item.bibliography_id
            else None
        )
        if item.bibliography_id and (
            entry is None or not entry.publication_ready
        ):
            continue
        result.append(
            {
                "id": item.id,
                "title": item.title,
                "kind": item.kind,
                "source": item.source or (entry.title if entry else None),
                "locator": item.locator,
                "url": item.url or (entry.url if entry else None),
                "note": item.note,
            }
        )
    return result


def _study_material_out(
    reference: Any,
    key: str,
) -> dict[str, Any] | None:
    if key.startswith("slide:"):
        slide_keys = [
            item
            for item in reference.material_keys
            if item.startswith("slide:")
        ]
        if key not in slide_keys:
            return None
        index = slide_keys.index(key)
        if index >= len(reference.slide_file_titles):
            return None
        numbers = dict(reference.slide_numbers_by_key).get(key, ())
        return {
            "key": key,
            "title": reference.slide_file_titles[index],
            "kind": "slide",
            "slide_numbers": list(numbers),
        }
    if key.startswith("lab:"):
        if key not in reference.material_keys or not reference.lab_topic:
            return None
        return {
            "key": key,
            "title": reference.lab_topic,
            "kind": "lab",
            "slide_numbers": [],
        }
    pointer = next(
        (item for item in reference.supporting_materials if item.key == key),
        None,
    )
    if pointer is None:
        return None
    return {
        "key": key,
        "title": pointer.title,
        "kind": pointer.kind,
        "slide_numbers": [],
    }


def _study_out(
    topic: Any,
    bibliography_by_id: dict[str, Any],
) -> dict[str, Any]:
    study = topic.study
    if study is None:
        return {
            "readings": [],
            "exercises": [],
            "recommended": [],
            "materials": [],
        }
    materials = []
    for selection in study.materials:
        if not selection.publication_ready:
            continue
        material = _study_material_out(topic.reference, selection.key)
        if material is not None:
            materials.append(material)
    return {
        "readings": _published_study_items(
            study.readings,
            bibliography_by_id,
        ),
        "exercises": _published_study_items(
            study.exercises,
            bibliography_by_id,
        ),
        "recommended": _published_study_items(
            study.recommended,
            bibliography_by_id,
        ),
        "materials": materials,
    }


def _course_detail(course: Any) -> dict[str, Any]:
    bibliography_by_id = {entry.id: entry for entry in course.bibliography}
    return {
        "id": course.id,
        "code": course.code,
        "name": course.name,
        "term": course.term,
        "reviewed_on": course.reviewed_on,
        "source_scope_label": course.source_scope_label,
        "audit_status": course.audit_status,
        "topics": [
            {
                "id": topic.id,
                "week": topic.week,
                "sub_cpmk": topic.sub_cpmk,
                "title": topic.title,
                "prerequisites": list(topic.prerequisites),
                "reference": _reference_out(topic.reference),
                "study": _study_out(topic, bibliography_by_id),
            }
            for topic in course.topics
        ],
        "edges": [
            {
                "source": edge.source,
                "target": edge.target,
                "basis": edge.basis,
                "audit_status": edge.audit_status,
            }
            for edge in course.edges
        ],
        "unassigned_materials": [
            {
                "key": material.key,
                "title": material.title,
                "kind": material.kind,
            }
            for material in course.unassigned_materials
        ],
        "bibliography": [
            {
                "id": entry.id,
                "kind": entry.kind,
                "title": entry.title,
                "authors": list(entry.authors),
                "edition": entry.edition,
                "year": entry.year,
                "publisher": entry.publisher,
                "url": entry.url,
            }
            for entry in course.bibliography
            if entry.publication_ready
        ],
    }
