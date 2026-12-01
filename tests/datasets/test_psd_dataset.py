"""Schema and contract checks for the Pengantar Sistem Digital dataset."""

import csv
import json
import re
import runpy
from collections import Counter

import jsonschema

from grafit_engine import discover_courses, load_course, validate
from paths import ROOT

DATASET = ROOT / "data" / "courses" / "psd.json"
BUILDER = ROOT / "scripts" / "build_psd_dataset.py"
SCHEMA = ROOT / "data" / "courses" / "course.schema.json"
FILES_CSV = (
    ROOT
    / "research"
    / "inventories"
    / "pengantar-sistem-digital-files.csv"
)
COURSE_LINKS = (
    ROOT
    / "research"
    / "inventories"
    / "pengantar-sistem-digital-course-links.json"
)

EXPECTED_WEEKS = [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15]
EXPECTED_ROOT_ID = "psd-w01-digital-systems-and-information"
EXPECTED_LEARNING_LINKS = (
    (1, 2),
    (1, 3),
    (1, 6),
    (2, 3),
    (3, 4),
    (3, 5),
    (3, 6),
    (3, 7),
    (4, 5),
    (4, 9),
    (5, 6),
    (5, 7),
    (5, 15),
    (6, 7),
    (7, 9),
    (9, 10),
    (9, 11),
    (9, 12),
    (10, 11),
    (10, 12),
    (11, 12),
    (12, 13),
    (12, 14),
    (12, 15),
    (13, 14),
    (14, 15),
)
EXPECTED_SUB_CPMK = [
    "Sub-CPMK 1 and 2",
    "Sub-CPMK 2",
    *(["Sub-CPMK 3, 6, 7, 8, 9, and 10"] * 5),
    "Sub-CPMK 3, 4, 5, 6, 7, 8, 9, and 10",
    *(["Sub-CPMK 3, 6, 7, 8, 9, and 10"] * 6),
]
EXPECTED_SLIDE_KEYS = {
    f"slide:{source_id}"
    for source_id in (
        "216105",
        "216106",
        "216151",
        "216192",
        "216238",
        "216265",
        "216282",
        "216314",
    )
} | {f"slide:psd-session-{number:02d}" for number in range(1, 15)}
EXPECTED_SUPPORTING_KEYS = {"material:216126"}
EXPECTED_UNASSIGNED_KEYS: set[str] = set()
EXPECTED_LAB_KEYS = {
    "lab:216175",
    "lab:216186",
    "lab:216200",
    "lab:216214",
    "lab:216261",
    "lab:216276",
}
EXPECTED_MATERIAL_KEYS = (
    EXPECTED_SLIDE_KEYS
    | EXPECTED_SUPPORTING_KEYS
    | EXPECTED_UNASSIGNED_KEYS
    | EXPECTED_LAB_KEYS
)


def _raw() -> dict:
    return json.loads(DATASET.read_text(encoding="utf-8"))


def _references() -> dict[str, dict]:
    return {node["id"]: node["reference"] for node in _raw()["nodes"]}


def test_psd_source_inventory_contract():
    with FILES_CSV.open(newline="", encoding="utf-8") as handle:
        rows = list(csv.DictReader(handle))
    assert len(rows) == 26
    assert Counter(row["kind"] for row in rows) == {
        "admin": 1,
        "materials": 2,
        "practice": 1,
        "slides": 8,
        "slides-pre-uts": 14,
    }
    sessions = [row for row in rows if row["kind"] == "slides-pre-uts"]
    assert len(sessions) == 14
    assert all(not row["source_id"] and not row["source_url"] for row in sessions)

    links = json.loads(COURSE_LINKS.read_text(encoding="utf-8"))
    assert len(links["items"]) == sum(links["counts"].values())
    assert links["counts"]["hvp"] == 34
    assert links["counts"]["scorm"] == 17
    assert links["counts"]["quiz"] == 13
    assert links["counts"]["assign"] == 15
    assert links["counts"]["forum"] == 15
    assert links["counts"]["url"] == 12


def test_psd_builder_matches_the_committed_dataset():
    builder = runpy.run_path(str(BUILDER))
    assert builder["build"]() == _raw()


def test_psd_matches_the_authoritative_json_schema():
    schema = json.loads(SCHEMA.read_text(encoding="utf-8"))
    jsonschema.Draft202012Validator.check_schema(schema)
    validator = jsonschema.Draft202012Validator(schema)
    errors = sorted(validator.iter_errors(_raw()), key=lambda error: error.path)
    assert errors == []


def test_psd_course_metadata_and_weekly_order():
    raw = _raw()
    course = raw["course"]
    assert set(raw) == {"schema_version", "course", "nodes", "edges"}
    assert raw["schema_version"] == "1.0"
    assert course["id"] == "psd"
    assert course["code"] == "CSCM601150"
    assert course["name"] == "Introduction to Digital Systems"
    assert course["term"] == "Odd Semester 2026/2027"
    assert course["reviewed_on"] == "2026-11-27"
    assert len(raw["nodes"]) == 14
    assert [node["week"] for node in raw["nodes"]] == EXPECTED_WEEKS
    assert [node["sub_cpmk"] for node in raw["nodes"]] == EXPECTED_SUB_CPMK
    for node in raw["nodes"]:
        assert set(node) == {
            "id",
            "week",
            "sub_cpmk",
            "title",
            "prerequisites",
            "reference",
            "study",
        }
        assert re.fullmatch(
            r"psd-w\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*", node["id"]
        )
        assert node["id"].startswith(f"psd-w{node['week']:02d}-")
        assert set(node["reference"]) == {
            "availability",
            "audit_status",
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


def test_psd_mixed_term_caveat_is_preserved():
    label = _raw()["course"]["source_scope_label"]
    assert "2026/2027" in label
    assert "2022/2023" in label
    assert "mixed-term" in label
    assert "Organizer confirmation pending" not in label


def test_psd_authored_learning_progression():
    raw = _raw()
    weeks = {node["id"]: node["week"] for node in raw["nodes"]}
    links = [
        (weeks[edge["from"]], weeks[edge["to"]]) for edge in raw["edges"]
    ]
    assert tuple(links) == EXPECTED_LEARNING_LINKS
    assert len(raw["edges"]) == 26


def test_psd_learning_graph_is_complete_connected_forward_and_acyclic():
    raw = _raw()
    weeks = {node["id"]: node["week"] for node in raw["nodes"]}
    incoming: dict[str, list[str]] = {topic_id: [] for topic_id in weeks}
    outgoing: dict[str, list[str]] = {topic_id: [] for topic_id in weeks}
    for edge in raw["edges"]:
        source = edge["from"]
        target = edge["to"]
        assert weeks[source] < weeks[target]
        incoming[target].append(source)
        outgoing[source].append(target)

    assert len(raw["edges"]) == len(
        {(edge["from"], edge["to"]) for edge in raw["edges"]}
    )
    roots = [topic_id for topic_id, sources in incoming.items() if not sources]
    assert roots == [EXPECTED_ROOT_ID]
    assert all(
        incoming[topic_id]
        for topic_id in weeks
        if topic_id != EXPECTED_ROOT_ID
    )

    reached = {EXPECTED_ROOT_ID}
    pending = [EXPECTED_ROOT_ID]
    while pending:
        topic_id = pending.pop()
        for target in outgoing[topic_id]:
            if target not in reached:
                reached.add(target)
                pending.append(target)
    assert reached == set(weeks)

    resolved: set[str] = set()
    while len(resolved) < len(weeks):
        ready = {
            topic_id
            for topic_id in weeks
            if topic_id not in resolved
            and all(source in resolved for source in incoming[topic_id])
        }
        assert ready
        resolved.update(ready)


def test_psd_prerequisites_mirror_incoming_edge_order():
    raw = _raw()
    expected = {node["id"]: [] for node in raw["nodes"]}
    for edge in raw["edges"]:
        expected[edge["to"]].append(edge["from"])
    assert {
        node["id"]: node["prerequisites"] for node in raw["nodes"]
    } == expected

    course = load_course(DATASET)
    assert {
        topic.id: topic.prerequisites for topic in course.topics
    } == {topic_id: tuple(sources) for topic_id, sources in expected.items()}


def test_psd_edge_metadata_is_illustrative_and_unaudited():
    raw = _raw()
    assert all(
        set(edge) == {"from", "to", "basis", "audit_status"}
        for edge in raw["edges"]
    )
    assert all(
        edge["basis"] == "team_proposal_illustrative"
        and edge["audit_status"] == "Not Audited"
        for edge in raw["edges"]
    )

    course = load_course(DATASET)
    assert all(
        edge.basis == "team_proposal_illustrative"
        and edge.audit_status == "Not Audited"
        for edge in course.edges
    )


def test_psd_runtime_learning_progression_is_structurally_valid():
    course = load_course(DATASET)
    assert course.id == "psd"
    assert len(course.topics) == 14
    assert len(course.edges) == 26
    assert tuple(
        (edge.source, edge.target, edge.basis, edge.audit_status)
        for edge in course.edges
    ) == tuple(
        (edge["from"], edge["to"], edge["basis"], edge["audit_status"])
        for edge in _raw()["edges"]
    )
    assert validate(course, {}) == ()
    assert "psd" in discover_courses(ROOT / "data" / "courses")


def test_psd_material_keys_are_complete_unique_and_disjoint():
    raw = _raw()
    assigned = [
        key
        for node in raw["nodes"]
        for key in node["reference"]["material_keys"]
    ]
    unassigned = [
        material["key"] for material in raw["course"]["unassigned_materials"]
    ]
    assert len(assigned) == len(set(assigned)) == 29
    assert len(unassigned) == len(set(unassigned)) == 0
    assert set(assigned) | set(unassigned) == EXPECTED_MATERIAL_KEYS
    assert not set(assigned) & set(unassigned)
    assert sum(key.startswith("slide:") for key in assigned) == 22
    assert sum(key.startswith("material:") for key in assigned) == 1
    assert sum(key.startswith("lab:") for key in assigned) == 6
    assert raw["course"]["unassigned_materials"] == []


def test_psd_weekly_material_mappings():
    references = _references()
    assert references["psd-w01-digital-systems-and-information"][
        "material_keys"
    ] == [
        "slide:216105",
        "slide:216106",
        "slide:psd-session-01",
        "slide:psd-session-02",
    ]
    week2 = references["psd-w02-floating-point-numbers"]
    assert week2["material_keys"] == [
        "slide:psd-session-03",
        "slide:psd-session-04",
        "material:216126",
    ]
    assert week2["supporting_materials"] == [
        {
            "key": "material:216126",
            "title": "Floating-Point Numbers",
            "kind": "material",
        }
    ]
    assert week2["location_label"] == (
        "Introduction to Digital Systems / Slides and Materials"
    )
    assert references["psd-w03-binary-logic-and-optimization"][
        "material_keys"
    ] == [
        "slide:216151",
        "slide:psd-session-05",
        "slide:psd-session-06",
        "lab:216175",
    ]
    assert references["psd-w07-arithmetic-functions-and-review"][
        "material_keys"
    ] == [
        "slide:psd-session-13",
        "slide:psd-session-14",
    ]
    assert references["psd-w11-sequential-design-project"]["material_keys"] == [
        "lab:216261"
    ]
    assert references["psd-w12-registers-and-register-transfers"][
        "material_keys"
    ] == ["slide:216282", "lab:216276"]
    assert references[
        "psd-w13-microoperations-shift-registers-and-counters"
    ]["material_keys"] == ["slide:216265"]


def test_psd_supporting_materials_are_explicit_and_runtime_safe():
    raw = _raw()
    assert [
        node["id"]
        for node in raw["nodes"]
        if node["reference"]["supporting_materials"]
    ] == ["psd-w02-floating-point-numbers"]
    assert all(
        isinstance(node["reference"]["supporting_materials"], list)
        for node in raw["nodes"]
    )

    course = load_course(DATASET)
    week2 = next(topic for topic in course.topics if topic.week == 2)
    assert [
        (material.key, material.title, material.kind)
        for material in week2.reference.supporting_materials
    ] == [("material:216126", "Floating-Point Numbers", "material")]
    assert "material:216126" in week2.reference.material_keys
    assert course.unassigned_materials == ()


def test_psd_reference_pointers_match_titles_and_labs():
    for node in _raw()["nodes"]:
        reference = node["reference"]
        slide_keys = [
            key for key in reference["material_keys"] if key.startswith("slide:")
        ]
        lab_keys = [
            key for key in reference["material_keys"] if key.startswith("lab:")
        ]
        supporting_keys = [
            material["key"] for material in reference["supporting_materials"]
        ]
        assert len(slide_keys) == len(reference["slide_file_titles"])
        assert len(lab_keys) == (1 if reference["lab_topic"] else 0)
        assert len(reference["material_keys"]) == len(
            set(reference["material_keys"])
        )
        assert len(supporting_keys) == len(set(supporting_keys))
        assert set(supporting_keys) <= set(reference["material_keys"])
        assert all(
            material["kind"] in {"material", "practice"}
            for material in reference["supporting_materials"]
        )
        assert reference["availability"] == (
            "present" if reference["material_keys"] else "none"
        )
        assert reference["slide_numbers_by_key"] == {}
        assert all(
            re.fullmatch(r"slide:psd-session-\d{2}", key)
            or re.fullmatch(r"slide:\d{6}", key)
            for key in slide_keys
        )
        assert all(re.fullmatch(r"lab:\d{6}", key) for key in lab_keys)
        assert all(re.fullmatch(r"material:\d{6}", key) for key in supporting_keys)


def test_psd_remains_unaudited_unverified_and_unpublished():
    raw = _raw()
    assert raw["course"]["audit_status"] == "Not Audited"
    assert raw["course"]["publication_status"] == "pending_confirmation"
    assert raw["course"]["data_tier"] == "development_unverified"
    for node in raw["nodes"]:
        reference = node["reference"]
        assert reference["audit_status"] == "Not Audited"
        assert reference["publication_ready"] is False
        assert reference["question_codes"] == []


def test_psd_display_metadata_is_sanitized_english():
    raw = _raw()
    display_values = [
        raw["course"]["name"],
        raw["course"]["term"],
        raw["course"]["source_scope_label"],
        *(
            material["title"]
            for material in raw["course"]["unassigned_materials"]
        ),
    ]
    for node in raw["nodes"]:
        reference = node["reference"]
        display_values.extend(
            [
                node["title"],
                node["sub_cpmk"],
                reference["provenance"],
                *reference["slide_file_titles"],
                *(
                    material["title"]
                    for material in reference["supporting_materials"]
                ),
            ]
        )
        if reference["location_label"] is not None:
            display_values.append(reference["location_label"])
        if reference["lab_topic"] is not None:
            display_values.append(reference["lab_topic"])
    assert all(value.isascii() and len(value) <= 200 for value in display_values)


def psd_archive_claims_text(raw: dict) -> str:
    archive = {
        "course": {
            "unassigned_materials": raw["course"]["unassigned_materials"],
        },
        "nodes": [
            {"reference": node["reference"]}
            for node in raw["nodes"]
        ],
    }
    return json.dumps(archive, ensure_ascii=False).lower()


def psd_study_urls(raw: dict) -> list[str]:
    urls = [
        entry["url"]
        for entry in raw["course"].get("bibliography", [])
        if entry.get("publication_ready") and entry.get("url")
    ]
    for node in raw["nodes"]:
        study = node.get("study", {})
        for section in ("readings", "exercises", "recommended"):
            for item in study.get(section, []):
                if item.get("publication_ready") and item.get("url"):
                    urls.append(item["url"])
    return urls


def test_psd_archive_claims_are_sanitized_and_study_urls_are_public():
    lowered = psd_archive_claims_text(_raw())
    for marker in (
        "http://",
        "https://",
        "scele.cs.ui.ac.id",
        "source_url",
        "source_id",
        ".pdf",
        ".gz",
        "scorm",
        "hvp",
        "quiz",
        "practice",
        "223626",
        "assignment",
        "forum",
        "tugas mandiri",
        "latihan uts",
        "seb",
        "tangki air",
        "minimum level indicator",
        "mli",
        "©",
    ):
        assert marker not in lowered
    assert re.search(r"\b(?:uts|uas)\b", lowered) is None

    urls = psd_study_urls(_raw())
    assert urls
    for url in urls:
        assert url.startswith("https://")
        assert "scele.cs.ui.ac.id" not in url
