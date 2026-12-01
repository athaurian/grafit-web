"""Focused contracts for the evidence-backed DDP 1 enrichment."""

import json
from pathlib import Path

from grafit_engine import load_course, validate
from paths import ROOT

DATASET = ROOT / "data" / "courses" / "ddp1.json"
SCHEMA = ROOT / "data" / "courses" / "course.schema.json"

EXPECTED_SLIDE_INDICES = {
    "slide:223062": [48],
    "slide:224426": [145],
    "slide:224428": [191],
    "slide:224429": [206],
    "slide:225778": [291],
}

ROOT_TOPIC = "ddp1-w01-introduction"

PRESERVED_EDGES = (
    ("ddp1-w02-variables", "ddp1-w06-functions"),
    ("ddp1-w03-control", "ddp1-w06-functions"),
    ("ddp1-w06-functions", "ddp1-w11-recursion"),
    ("ddp1-w07-collections", "ddp1-w10-sets-dictionaries"),
)

EXPECTED_EDGES = (
    *PRESERVED_EDGES,
    ("ddp1-w01-introduction", "ddp1-w02-variables"),
    ("ddp1-w02-variables", "ddp1-w03-control"),
    ("ddp1-w03-control", "ddp1-w04-strings"),
    ("ddp1-w04-strings", "ddp1-w05-text-files"),
    ("ddp1-w06-functions", "ddp1-w07-collections"),
    ("ddp1-w10-sets-dictionaries", "ddp1-w12-oop-classes"),
    ("ddp1-w12-oop-classes", "ddp1-w13-oop-design"),
    ("ddp1-w13-oop-design", "ddp1-w14-inheritance"),
    ("ddp1-w05-text-files", "ddp1-w15-advanced"),
    ("ddp1-w06-functions", "ddp1-w15-functional"),
    ("ddp1-w07-collections", "ddp1-w15-functional"),
    ("ddp1-w15-advanced", "ddp1-w16-advanced-topics"),
    ("ddp1-w15-functional", "ddp1-w16-advanced-topics"),
)

NON_ADJACENT_CONCEPTUAL_EDGES = {
    ("ddp1-w02-variables", "ddp1-w06-functions"),
    ("ddp1-w03-control", "ddp1-w06-functions"),
    ("ddp1-w06-functions", "ddp1-w11-recursion"),
    ("ddp1-w07-collections", "ddp1-w10-sets-dictionaries"),
    ("ddp1-w10-sets-dictionaries", "ddp1-w12-oop-classes"),
    ("ddp1-w05-text-files", "ddp1-w15-advanced"),
    ("ddp1-w06-functions", "ddp1-w15-functional"),
    ("ddp1-w07-collections", "ddp1-w15-functional"),
}


def read_json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def test_course_shape_and_slide_coverage_are_preserved():
    raw = read_json(DATASET)
    assigned_slides = [
        key
        for node in raw["nodes"]
        for key in node["reference"]["material_keys"]
        if key.startswith("slide:")
    ]

    assert len(raw["nodes"]) == 15
    assert len(raw["edges"]) == len(EXPECTED_EDGES)
    assert len(assigned_slides) == len(set(assigned_slides)) == 21
    assert len(raw["course"]["unassigned_materials"]) == 1


def test_generated_nodes_omit_status():
    raw = read_json(DATASET)

    assert all("status" not in node for node in raw["nodes"])


def test_lab_9_is_bound_to_week_13():
    raw = read_json(DATASET)
    topic = next(node for node in raw["nodes"] if node["week"] == 13)
    reference = topic["reference"]

    assert reference["lab_topic"] == "Lab 09"
    assert reference["material_keys"][-1] == "lab:227596"
    assert reference["location_label"] == "SCELE DDP 1 / Slides and Assignments"


def test_all_numbered_labs_are_normalized_and_assigned_once():
    raw = read_json(DATASET)
    lab_topics = [
        node["reference"]["lab_topic"]
        for node in raw["nodes"]
        if node["reference"]["lab_topic"] is not None
    ]
    lab_keys = [
        key
        for node in raw["nodes"]
        for key in node["reference"]["material_keys"]
        if key.startswith("lab:")
    ]

    assert lab_topics == [f"Lab {number:02d}" for number in range(10)]
    assert len(lab_keys) == len(set(lab_keys)) == 10


def test_slide_indices_use_the_reviewed_deck_bindings():
    raw = read_json(DATASET)
    actual = {
        key: numbers
        for node in raw["nodes"]
        for key, numbers in node["reference"]["slide_numbers_by_key"].items()
    }

    assert actual == EXPECTED_SLIDE_INDICES


def test_ambiguous_and_unassigned_slides_remain_unbound():
    raw = read_json(DATASET)
    bound_keys = {
        key
        for node in raw["nodes"]
        for key in node["reference"]["slide_numbers_by_key"]
    }

    assert "slide:224430" not in bound_keys
    assert raw["course"]["unassigned_materials"] == [
        {
            "key": "slide:226794",
            "title": "Additional Operator Overloading -AFW",
            "kind": "slide",
        }
    ]


def test_course_stays_unverified_and_exam_free():
    raw = read_json(DATASET)
    assert raw["course"]["audit_status"] == "Not Audited"
    assert raw["course"]["publication_status"] == "pending_confirmation"
    assert raw["course"]["data_tier"] == "development_unverified"
    assert all(
        node["reference"]["audit_status"] == "Not Audited"
        for node in raw["nodes"]
    )
    assert all(
        node["reference"]["publication_ready"] is False for node in raw["nodes"]
    )
    assert all(node["reference"]["question_codes"] == [] for node in raw["nodes"])

    text = DATASET.read_text(encoding="utf-8")
    assert "scele.cs.ui.ac.id" not in text
    assert "source_url" not in text


def test_illustrative_edges_are_preserved():
    raw = read_json(DATASET)

    assert raw["edges"][: len(PRESERVED_EDGES)] == [
        {
            "from": source,
            "to": target,
            "basis": "team_proposal_illustrative",
            "audit_status": "Not Audited",
        }
        for source, target in PRESERVED_EDGES
    ]


def test_authored_learning_progression_matches_expected_plan():
    raw = read_json(DATASET)
    actual = tuple((edge["from"], edge["to"]) for edge in raw["edges"])

    assert actual == EXPECTED_EDGES
    assert len(actual) == len(set(actual))


def test_every_edge_remains_illustrative_and_unaudited():
    raw = read_json(DATASET)

    assert all(
        edge["basis"] == "team_proposal_illustrative"
        and edge["audit_status"] == "Not Audited"
        for edge in raw["edges"]
    )


def test_progression_includes_non_adjacent_conceptual_links():
    raw = read_json(DATASET)
    actual = {(edge["from"], edge["to"]) for edge in raw["edges"]}

    assert NON_ADJACENT_CONCEPTUAL_EDGES <= actual


def test_every_non_root_topic_has_an_incoming_edge():
    raw = read_json(DATASET)
    incoming = {node["id"]: [] for node in raw["nodes"]}
    for edge in raw["edges"]:
        incoming[edge["to"]].append(edge["from"])

    assert incoming[ROOT_TOPIC] == []
    assert all(
        incoming[topic_id]
        for topic_id in incoming
        if topic_id != ROOT_TOPIC
    )


def test_prerequisites_mirror_incoming_edges_in_edge_order():
    raw = read_json(DATASET)
    incoming = {node["id"]: [] for node in raw["nodes"]}
    for edge in raw["edges"]:
        incoming[edge["to"]].append(edge["from"])

    assert {node["id"]: node["prerequisites"] for node in raw["nodes"]} == incoming


def test_learning_progression_is_connected():
    raw = read_json(DATASET)
    outgoing = {node["id"]: [] for node in raw["nodes"]}
    for edge in raw["edges"]:
        outgoing[edge["from"]].append(edge["to"])

    pending = [ROOT_TOPIC]
    reached = set()
    while pending:
        topic_id = pending.pop()
        if topic_id in reached:
            continue
        reached.add(topic_id)
        pending.extend(outgoing[topic_id])

    assert reached == set(outgoing)


def test_learning_progression_is_forward_and_acyclic():
    raw = read_json(DATASET)
    weeks = {node["id"]: node["week"] for node in raw["nodes"]}
    actual = tuple((edge["from"], edge["to"]) for edge in raw["edges"])

    assert all(weeks[source] < weeks[target] for source, target in actual)

    indegree = dict.fromkeys(weeks, 0)
    outgoing = {topic_id: [] for topic_id in weeks}
    for source, target in actual:
        indegree[target] += 1
        outgoing[source].append(target)

    ready = [topic_id for topic_id, count in indegree.items() if count == 0]
    processed = 0
    while ready:
        topic_id = ready.pop()
        processed += 1
        for target in outgoing[topic_id]:
            indegree[target] -= 1
            if indegree[target] == 0:
                ready.append(target)

    assert processed == len(weeks)


def test_learning_progression_passes_structural_validation():
    assert validate(load_course(DATASET), {}) == ()


def test_public_oop_reference_is_published_through_the_study_schema():
    raw = read_json(DATASET)
    schema = read_json(SCHEMA)
    bibliography_fields = set(
        schema["$defs"]["bibliographyEntry"]["properties"]
    )
    entries = {
        entry["id"]: entry for entry in raw["course"]["bibliography"]
    }

    assert set(entries["ddp1-classes-practice"]) <= bibliography_fields
    assert entries["ddp1-classes-practice"]["url"] == (
        "https://huggingface.co/spaces/ilma-mannix/latihan-object-classes"
    )
    oop = next(
        node for node in raw["nodes"] if node["id"] == "ddp1-w12-oop-classes"
    )
    assert any(
        item["bibliography_id"] == "ddp1-classes-practice"
        for item in oop["study"]["exercises"]
    )
