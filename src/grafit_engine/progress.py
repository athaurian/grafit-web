"""Portable progress documents. No accounts, no server-side state."""

from __future__ import annotations

import json
from collections.abc import Mapping, Sequence
from typing import Any

from grafit_engine.course.model import DEFAULT_STATUS, STATUSES

SCHEMA_VERSION = "2.0"
LEGACY_SCHEMA_VERSION = "1.0"


class ProgressError(ValueError):
    """Raised when an imported progress document is invalid."""


def export_all_progress(
    courses: Mapping[str, Sequence[str]],
    statuses_by_course: Mapping[str, Mapping[str, str]],
) -> dict[str, Any]:
    """Build a full progress document for every discovered course."""
    return {
        "schema_version": SCHEMA_VERSION,
        "courses": {
            course_id: {
                "statuses": {
                    topic_id: statuses_by_course.get(course_id, {}).get(
                        topic_id, DEFAULT_STATUS
                    )
                    for topic_id in topic_ids
                }
            }
            for course_id, topic_ids in courses.items()
        },
    }


def import_all_progress(
    courses: Mapping[str, Sequence[str]],
    payload: str | bytes | dict[str, Any],
) -> dict[str, dict[str, str]]:
    """Validate an app-wide progress document and return normalized status maps."""
    raw = _parse_document(payload)
    if raw.get("schema_version") == LEGACY_SCHEMA_VERSION:
        raise ProgressError("per-course progress files are no longer supported")
    if raw.get("schema_version") != SCHEMA_VERSION:
        raise ProgressError("unsupported progress schema_version")

    courses_raw = raw.get("courses")
    if not isinstance(courses_raw, dict):
        raise ProgressError("field courses must be an object")
    if not courses_raw:
        raise ProgressError("progress file must contain at least one course")

    unknown_courses = sorted(set(courses_raw) - set(courses))
    if unknown_courses:
        raise ProgressError(f"unknown course ids: {', '.join(unknown_courses)}")

    result: dict[str, dict[str, str]] = {}
    unknown_topics: set[str] = set()
    for course_id, entry in courses_raw.items():
        if not isinstance(entry, dict):
            raise ProgressError(f"course {course_id} must be an object")
        statuses = entry.get("statuses")
        if not isinstance(statuses, dict):
            raise ProgressError(f"course {course_id} must contain a statuses object")

        topic_ids = courses[course_id]
        known_topics = set(topic_ids)
        unknown_topics.update(set(statuses) - known_topics)
        for status in statuses.values():
            if status not in STATUSES:
                raise ProgressError(f"unsupported status: {status}")

        result[course_id] = {
            topic_id: statuses.get(topic_id, DEFAULT_STATUS)
            for topic_id in topic_ids
        }

    if unknown_topics:
        raise ProgressError(f"unknown topic ids: {', '.join(sorted(unknown_topics))}")
    return result


def _parse_document(
    payload: str | bytes | dict[str, Any],
) -> dict[str, Any]:
    if isinstance(payload, (str, bytes)):
        try:
            raw = json.loads(payload)
        except json.JSONDecodeError as error:
            raise ProgressError("progress file is not valid JSON") from error
    else:
        raw = payload
    if not isinstance(raw, dict):
        raise ProgressError("progress file must contain an object")
    return raw
