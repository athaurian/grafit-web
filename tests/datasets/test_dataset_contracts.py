"""Shared contract checks for the curated course datasets."""

import json
import re
import runpy
from dataclasses import fields

from grafit_engine import Course, Topic, discover_courses, load_course, validate
from paths import ROOT

DATASET = ROOT / "data" / "courses" / "ddp1.json"
DM1_DATASET = ROOT / "data" / "courses" / "dm1.json"
CALC1_DATASET = ROOT / "data" / "courses" / "calc1.json"
PSD_DATASET = ROOT / "data" / "courses" / "psd.json"
DM1_BUILDER = ROOT / "scripts" / "build_dm1_dataset.py"
WRITTEN_DATE = re.compile(
    r"\b\d{1,2} (?:January|February|March|April|May|June|July|August|"
    r"September|October|November|December) \d{4}\b"
)


def test_dataset_shape():
    course = load_course(DATASET)
    assert course.id == "ddp1"
    assert course.code == "CSGE601020"
    assert len(course.topics) == 15
    assert len(course.edges) == 17


def test_discovery_ignores_the_schema_file():
    courses = discover_courses(ROOT / "data" / "courses")
    assert set(courses) == {"calc1", "ddp1", "dm1", "psd"}


def test_scope_labels_do_not_restate_the_reviewed_date():
    for path in (DATASET, DM1_DATASET, CALC1_DATASET, PSD_DATASET):
        raw = json.loads(path.read_text(encoding="utf-8"))
        scope = raw["course"]["source_scope_label"]
        assert not WRITTEN_DATE.search(scope), (path.name, scope)


def test_status_is_not_part_of_the_course_model():
    names = {field.name for field in fields(Topic)} | {
        field.name for field in fields(Course)
    }
    assert "status" not in names


def test_every_reference_declares_its_provenance():
    course = load_course(DATASET)
    assert all(item.reference.provenance for item in course.topics)
    assert all(item.reference.publication_ready is False for item in course.topics)


def test_question_codes_are_empty():
    course = load_course(DATASET)
    assert all(item.reference.question_codes == () for item in course.topics)


def test_no_publication_urls_in_dataset():
    text = DATASET.read_text(encoding="utf-8")
    assert "scele.cs.ui.ac.id" not in text
    assert "source_url" not in text


def test_all_edges_are_team_proposals():
    for course in discover_courses(ROOT / "data" / "courses").values():
        assert course.edges
        assert all(item.basis == "team_proposal_illustrative" for item in course.edges)
        assert all(item.audit_status == "Not Audited" for item in course.edges)


def test_learning_graphs_are_forward_connected_and_mirrored():
    for course in discover_courses(ROOT / "data" / "courses").values():
        weeks = {topic.id: topic.week for topic in course.topics}
        incoming = {topic.id: [] for topic in course.topics}
        adjacency = {topic.id: set() for topic in course.topics}
        pairs = [(edge.source, edge.target) for edge in course.edges]

        assert len(pairs) == len(set(pairs))
        assert len(pairs) >= len(course.topics) - 1
        for edge in course.edges:
            assert weeks[edge.source] < weeks[edge.target]
            incoming[edge.target].append(edge.source)
            adjacency[edge.source].add(edge.target)
            adjacency[edge.target].add(edge.source)

        for topic in course.topics:
            assert topic.prerequisites == tuple(incoming[topic.id])

        seen = {course.topics[0].id}
        queue = [course.topics[0].id]
        while queue:
            current = queue.pop()
            for neighbor in adjacency[current]:
                if neighbor not in seen:
                    seen.add(neighbor)
                    queue.append(neighbor)
        assert seen == set(weeks)
        assert validate(course, {}) == ()


def test_material_keys_match_reference_pointers():
    course = load_course(DATASET)
    for topic in course.topics:
        reference = topic.reference
        slide_keys = [
            key for key in reference.material_keys if key.startswith("slide:")
        ]
        lab_keys = [
            key for key in reference.material_keys if key.startswith("lab:")
        ]
        assert len(slide_keys) == len(reference.slide_file_titles)
        assert len(lab_keys) == (1 if reference.lab_topic else 0)
        assert len(reference.material_keys) == len(set(reference.material_keys))
        number_keys = {
            key for key, _ in reference.slide_numbers_by_key
        }
        assert number_keys <= set(slide_keys)


def test_supporting_materials_match_their_keys_and_kinds():
    for path in (DATASET, DM1_DATASET, CALC1_DATASET, PSD_DATASET):
        raw = json.loads(path.read_text(encoding="utf-8"))
        for node in raw["nodes"]:
            reference = node["reference"]
            for material in reference.get("supporting_materials", []):
                assert material["key"] in reference["material_keys"]
                assert material["key"].startswith(f"{material['kind']}:")
        for material in raw["course"].get("unassigned_materials", []):
            assert material["key"].startswith(f"{material['kind']}:")


def test_deck_slide_numbers_are_bound_to_material_keys():
    course = load_course(DATASET)
    topic = next(item for item in course.topics if item.week == 5)
    assert dict(topic.reference.slide_numbers_by_key) == {
        "slide:224426": (145,),
        "slide:224428": (191,),
    }


def test_material_keys_are_unique_and_unassigned_material_is_explicit():
    course = load_course(DATASET)
    assigned = [
        key
        for topic in course.topics
        for key in topic.reference.material_keys
    ]
    unassigned = [material.key for material in course.unassigned_materials]
    assert len(assigned) == len(set(assigned))
    assert len(unassigned) == len(set(unassigned))
    assert not set(assigned) & set(unassigned)
    assert [
        (material.key, material.title, material.kind)
        for material in course.unassigned_materials
    ] == [
        (
            "slide:226794",
            "Additional Operator Overloading -AFW",
            "slide",
        )
    ]


def test_slide_titles_match_slide_keys_for_every_course():
    for course in discover_courses(ROOT / "data" / "courses").values():
        for topic in course.topics:
            slide_keys = [
                key
                for key in topic.reference.material_keys
                if key.startswith("slide:")
            ]
            assert len(topic.reference.slide_file_titles) == len(slide_keys)


def test_week15_has_no_mismatched_material():
    course = load_course(DATASET)
    topic = next(
        item for item in course.topics if item.id == "ddp1-w15-advanced"
    )
    assert topic.reference.availability == "none"
    assert topic.reference.material_keys == ()
    assert topic.reference.slide_file_titles == ()


def test_week15_functional_topic_is_present():
    course = load_course(DATASET)
    topic = next(
        item for item in course.topics if item.id == "ddp1-w15-functional"
    )
    assert topic.week == 15
    assert topic.sub_cpmk == "Sub-CPMK 13"
    assert topic.title == "Lambda; iterator; generator; decorator"
    assert topic.reference.availability == "none"


def test_oop_materials_are_assigned_to_the_later_topics():
    course = load_course(DATASET)
    references = {topic.week: topic.reference for topic in course.topics}
    assert "OOP (Inheritance & Polymorphism)" not in references[12].slide_file_titles
    assert "OOP (Inheritance & Polymorphism)" in references[14].slide_file_titles
    assert "Additional OOP" not in references[12].slide_file_titles
    assert "Additional OOP" in references[13].slide_file_titles


def test_lab_references_are_normalized():
    course = load_course(DATASET)
    labs = {topic.week: topic.reference.lab_topic for topic in course.topics}
    assert labs[12] == "Lab 08"
    assert labs[13] == "Lab 09"
    assert labs[14] is None
    assert all(
        value is None or re.fullmatch(r"Lab \d{2}", value)
        for value in labs.values()
    )


def test_dm1_builder_matches_the_committed_dataset():
    builder = runpy.run_path(str(DM1_BUILDER))
    assert builder["build"]() == json.loads(DM1_DATASET.read_text(encoding="utf-8"))


def test_dm1_schema_shape_and_weekly_order():
    raw = json.loads(DM1_DATASET.read_text(encoding="utf-8"))
    assert set(raw) == {"schema_version", "course", "nodes", "edges"}
    assert raw["schema_version"] == "1.0"
    assert set(raw["course"]) == {
        "id",
        "code",
        "name",
        "term",
        "reviewed_on",
        "source_scope_label",
        "audit_status",
        "publication_status",
        "data_tier",
        "unassigned_materials",
        "bibliography",
    }
    assert raw["course"]["id"] == "dm1"
    assert raw["course"]["name"] == "Discrete Mathematics 1"
    assert len(raw["nodes"]) == 20
    assert [node["week"] for node in raw["nodes"]] == [
        1,
        2,
        2,
        3,
        3,
        4,
        5,
        6,
        7,
        9,
        10,
        10,
        10,
        11,
        11,
        12,
        13,
        13,
        14,
        15,
    ]
    assert {node["sub_cpmk"] for node in raw["nodes"]} == {
        f"Sub-CPMK {number}" for number in range(1, 14)
    }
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
            r"dm1-w\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*", node["id"]
        )
        assert node["id"].startswith(f"dm1-w{node['week']:02d}-")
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


def test_dm1_graph_uses_illustrative_learning_progressions():
    course = load_course(DM1_DATASET)
    assert course.edges
    assert all(item.basis == "team_proposal_illustrative" for item in course.edges)
    assert all(item.audit_status == "Not Audited" for item in course.edges)
    assert validate(course, {}) == ()


def dm1_archive_claims_text(raw: dict) -> str:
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


def dm1_study_urls(raw: dict) -> list[str]:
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


def test_dm1_metadata_is_sanitized():
    builder = runpy.run_path(str(DM1_BUILDER))
    raws = (
        json.loads(DM1_DATASET.read_text(encoding="utf-8")),
        builder["build"](),
    )
    for raw in raws:
        lowered = dm1_archive_claims_text(raw)
        for marker in (
            "http://",
            "https://",
            "research/",
            "scele",
            "source_url",
            "source_id",
            ".pdf",
            ".txt",
            ".csv",
            "matematika",
        ):
            assert marker not in lowered
        assert re.search(r"\b\d{6}\b", lowered) is None
        assert re.search(r"\b(?:uts|uas)\b", lowered) is None

    docs = (ROOT / "docs" / "architecture.md").read_text(encoding="utf-8").lower()
    for marker in ("http://", "https://", "research/", "scele", "matematika"):
        assert marker not in docs

    urls = dm1_study_urls(raws[0])
    assert urls
    for url in urls:
        assert url.startswith("https://")
        assert "scele.cs.ui.ac.id" not in url

    raw = raws[0]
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
                    for material in reference.get("supporting_materials", [])
                ),
            ]
        )
        if reference["location_label"] is not None:
            display_values.append(reference["location_label"])
    assert all(value.isascii() and len(value) <= 200 for value in display_values)


def test_dm1_material_keys_are_complete_unique_and_disjoint():
    raw = json.loads(DM1_DATASET.read_text(encoding="utf-8"))
    expected_slides = {
        f"slide:md1-{number:03d}"
        for number in range(1, 36)
        if number != 26
    }
    expected_practice = {f"practice:md1-{number:03d}" for number in range(1, 12)}
    assigned_slides = [
        key
        for node in raw["nodes"]
        for key in node["reference"]["material_keys"]
        if key.startswith("slide:")
    ]
    assigned_practice = [
        key
        for node in raw["nodes"]
        for key in node["reference"]["material_keys"]
        if key.startswith("practice:")
    ]
    assert len(assigned_slides) == len(set(assigned_slides)) == 34
    assert len(assigned_practice) == len(set(assigned_practice)) == 11
    assert set(assigned_slides) == expected_slides
    assert set(assigned_practice) == expected_practice
    assert raw["course"]["unassigned_materials"] == []

    references = {node["id"]: node["reference"] for node in raw["nodes"]}
    assert references["dm1-w11-countability"]["material_keys"] == [
        "slide:md1-023",
    ]

    for node in raw["nodes"]:
        reference = node["reference"]
        slide_keys = [
            key for key in reference["material_keys"] if key.startswith("slide:")
        ]
        practice_keys = [
            key for key in reference["material_keys"] if key.startswith("practice:")
        ]
        supporting_keys = [
            material["key"] for material in reference["supporting_materials"]
        ]
        assert all(re.fullmatch(r"slide:md1-\d{3}", key) for key in slide_keys)
        assert all(re.fullmatch(r"practice:md1-\d{3}", key) for key in practice_keys)
        assert len(slide_keys) == len(reference["slide_file_titles"])
        assert supporting_keys == practice_keys
        assert all(
            material["kind"] == "practice"
            for material in reference["supporting_materials"]
        )
        assert set(reference["slide_numbers_by_key"]) == set(slide_keys)
        assert all(reference["slide_numbers_by_key"].values())
        assert reference["lab_topic"] is None
        assert reference["availability"] == (
            "present" if reference["material_keys"] else "none"
        )


def test_dm1_remains_unaudited_and_unpublished():
    raw = json.loads(DM1_DATASET.read_text(encoding="utf-8"))
    course = load_course(DM1_DATASET)
    assert raw["course"]["reviewed_on"] == "2026-11-27"
    assert raw["course"]["audit_status"] == "Not Audited"
    assert raw["course"]["publication_status"] == "pending_confirmation"
    assert raw["course"]["data_tier"] == "development_unverified"
    assert course.audit_status == "Not Audited"
    assert raw["edges"]
    assert all(
        edge["basis"] == "team_proposal_illustrative"
        and edge["audit_status"] == "Not Audited"
        for edge in raw["edges"]
    )
    for node in raw["nodes"]:
        reference = node["reference"]
        assert reference["audit_status"] == "Not Audited"
        assert reference["publication_ready"] is False
        assert reference["question_codes"] == []
