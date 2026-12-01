"""App-wide progress import and export tests."""

import json

import pytest

from grafit_engine import (
    ProgressError,
    export_all_progress,
    import_all_progress,
)

COURSES = {
    "ddp1": ["first", "second"],
    "calc1": ["third"],
}


def test_round_trip():
    statuses = {
        "ddp1": {"first": "Covered", "second": "Partial"},
        "calc1": {"third": "Covered"},
    }
    document = export_all_progress(COURSES, statuses)
    assert import_all_progress(COURSES, json.dumps(document)) == statuses


def test_export_document_shape():
    document = export_all_progress(COURSES, {})

    assert document["schema_version"] == "2.0"
    assert document["courses"] == {
        "ddp1": {"statuses": {"first": "Missing", "second": "Missing"}},
        "calc1": {"statuses": {"third": "Missing"}},
    }


def test_export_ignores_statuses_outside_authoritative_topics():
    document = export_all_progress(
        COURSES,
        {
            "ddp1": {"first": "Covered", "stale": "Covered"},
            "unknown-course": {"stale": "Covered"},
        },
    )

    assert document["courses"]["ddp1"]["statuses"] == {
        "first": "Covered",
        "second": "Missing",
    }
    assert set(document["courses"]) == set(COURSES)


def test_import_accepts_a_partial_course_map():
    document = {
        "schema_version": "2.0",
        "courses": {"calc1": {"statuses": {"third": "Partial"}}},
    }

    assert import_all_progress(COURSES, document) == {
        "calc1": {"third": "Partial"},
    }


def test_import_defaults_absent_topics_to_missing():
    document = {
        "schema_version": "2.0",
        "courses": {"ddp1": {"statuses": {"first": "Covered"}}},
    }

    assert import_all_progress(COURSES, document) == {
        "ddp1": {"first": "Covered", "second": "Missing"},
    }


def test_import_from_json_string():
    document = {
        "schema_version": "2.0",
        "courses": {"ddp1": {"statuses": {"first": "Covered"}}},
    }

    assert import_all_progress(COURSES, json.dumps(document)) == {
        "ddp1": {"first": "Covered", "second": "Missing"},
    }


def test_legacy_document_is_rejected():
    document = {
        "schema_version": "1.0",
        "course_id": "ddp1",
        "statuses": {"first": "Covered"},
    }

    with pytest.raises(ProgressError, match="no longer supported"):
        import_all_progress(COURSES, document)


def test_invalid_json_is_rejected():
    with pytest.raises(ProgressError, match="not valid JSON"):
        import_all_progress(COURSES, "not json")


def test_non_object_document_is_rejected():
    with pytest.raises(ProgressError, match="must contain an object"):
        import_all_progress(COURSES, "[]")


def test_unsupported_version_is_rejected():
    with pytest.raises(ProgressError, match="schema_version"):
        import_all_progress(COURSES, {"schema_version": "3.0", "courses": {}})


def test_missing_courses_is_rejected():
    with pytest.raises(ProgressError, match="field courses"):
        import_all_progress(COURSES, {"schema_version": "2.0"})


def test_empty_courses_is_rejected():
    with pytest.raises(ProgressError, match="at least one course"):
        import_all_progress(COURSES, {"schema_version": "2.0", "courses": {}})


def test_unknown_course_is_rejected():
    document = {
        "schema_version": "2.0",
        "courses": {"other": {"statuses": {}}},
    }

    with pytest.raises(ProgressError, match="unknown course ids: other"):
        import_all_progress(COURSES, document)


def test_non_object_course_entry_is_rejected():
    document = {
        "schema_version": "2.0",
        "courses": {"ddp1": []},
    }

    with pytest.raises(ProgressError, match="course ddp1 must be an object"):
        import_all_progress(COURSES, document)


def test_missing_statuses_is_rejected():
    document = {
        "schema_version": "2.0",
        "courses": {"ddp1": {}},
    }

    with pytest.raises(ProgressError, match="statuses object"):
        import_all_progress(COURSES, document)


def test_unknown_topic_is_rejected():
    document = {
        "schema_version": "2.0",
        "courses": {"ddp1": {"statuses": {"other": "Covered"}}},
    }

    with pytest.raises(ProgressError, match="unknown topic ids: other"):
        import_all_progress(COURSES, document)


def test_invalid_status_is_rejected():
    document = {
        "schema_version": "2.0",
        "courses": {"ddp1": {"statuses": {"first": "Done"}}},
    }

    with pytest.raises(ProgressError, match="unsupported status"):
        import_all_progress(COURSES, document)
