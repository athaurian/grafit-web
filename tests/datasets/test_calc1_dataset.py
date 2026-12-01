"""Schema and contract checks for the unverified Calculus 1 dataset."""

import csv
import json
import re
import runpy
from collections import Counter, defaultdict

import jsonschema
import pytest

from grafit_engine import discover_courses, load_course, validate
from paths import ROOT

DATASET = ROOT / "data" / "courses" / "calc1.json"
BUILDER = ROOT / "scripts" / "build_calc1_dataset.py"
SCHEMA = ROOT / "data" / "courses" / "course.schema.json"
FILES_CSV = ROOT / "research" / "inventories" / "kalkulus-1-files.csv"
COURSE_LINKS = ROOT / "research" / "inventories" / "kalkulus-1-course-links.json"
ARCHIVE = ROOT / "research" / "scele" / "kalkulus-1"

RAW = json.loads(DATASET.read_text(encoding="utf-8"))


def topic_id(week: int, slug: str) -> str:
    return f"calc1-w{week:02d}-{slug}"


EXPECTED_PROGRESSION = (
    (
        topic_id(1, "real-number-system-and-functions"),
        topic_id(2, "function-algebra-and-inverses"),
    ),
    (
        topic_id(1, "real-number-system-and-functions"),
        topic_id(2, "limit-definitions-and-theorems"),
    ),
    (
        topic_id(2, "function-algebra-and-inverses"),
        topic_id(3, "continuity-and-transcendental-limits"),
    ),
    (
        topic_id(2, "limit-definitions-and-theorems"),
        topic_id(3, "continuity-and-transcendental-limits"),
    ),
    (
        topic_id(3, "continuity-and-transcendental-limits"),
        topic_id(4, "infinite-limits-and-asymptotes"),
    ),
    (
        topic_id(2, "limit-definitions-and-theorems"),
        topic_id(5, "derivative-fundamentals"),
    ),
    (
        topic_id(3, "continuity-and-transcendental-limits"),
        topic_id(5, "derivative-fundamentals"),
    ),
    (
        topic_id(5, "derivative-fundamentals"),
        topic_id(6, "advanced-derivative-techniques"),
    ),
    (
        topic_id(6, "advanced-derivative-techniques"),
        topic_id(7, "applications-of-derivatives"),
    ),
    (
        topic_id(5, "derivative-fundamentals"),
        topic_id(9, "indefinite-integrals"),
    ),
    (
        topic_id(9, "indefinite-integrals"),
        topic_id(10, "integration-techniques-basic"),
    ),
    (
        topic_id(10, "integration-techniques-basic"),
        topic_id(11, "integration-techniques-advanced"),
    ),
    (
        topic_id(9, "indefinite-integrals"),
        topic_id(12, "definite-integrals"),
    ),
    (
        topic_id(10, "integration-techniques-basic"),
        topic_id(12, "definite-integrals"),
    ),
    (
        topic_id(11, "integration-techniques-advanced"),
        topic_id(12, "definite-integrals"),
    ),
    (
        topic_id(12, "definite-integrals"),
        topic_id(13, "integral-average-value-and-improper-integrals"),
    ),
    (
        topic_id(12, "definite-integrals"),
        topic_id(13, "integral-applications-area-and-volume"),
    ),
    (
        topic_id(7, "applications-of-derivatives"),
        topic_id(13, "integral-applications-area-and-volume"),
    ),
    (
        topic_id(12, "definite-integrals"),
        topic_id(14, "curve-length-and-surface-area"),
    ),
    (
        topic_id(13, "integral-applications-area-and-volume"),
        topic_id(14, "curve-length-and-surface-area"),
    ),
)


def test_dataset_matches_the_authoritative_schema():
    schema = json.loads(SCHEMA.read_text(encoding="utf-8"))
    validator = jsonschema.Draft202012Validator(
        schema,
        format_checker=jsonschema.FormatChecker(),
    )
    validator.validate(RAW)


@pytest.mark.skipif(
    not FILES_CSV.exists() or not COURSE_LINKS.exists() or not ARCHIVE.exists(),
    reason="the ignored local research archive is required to rebuild the dataset",
)
def test_builder_reproduces_the_committed_dataset():
    builder = runpy.run_path(str(BUILDER))
    assert builder["build"]() == RAW


def test_course_metadata_remains_unverified():
    course = RAW["course"]
    assert course["id"] == "calc1"
    assert course["code"] == "CSGE601012"
    assert course["name"] == "Calculus 1"
    assert course["term"] == "Odd Semester 2026/2027"
    assert course["reviewed_on"] == "2026-11-28"
    assert course["audit_status"] == "Not Audited"
    assert course["publication_status"] == "pending_confirmation"
    assert course["data_tier"] == "development_unverified"
    assert len(course["unassigned_materials"]) == 4


def test_weekly_topics_are_ordered_without_curriculum_mappings():
    assert [(node["week"], node["id"], node["title"]) for node in RAW["nodes"]] == [
        (
            1,
            "calc1-w01-real-number-system-and-functions",
            "Real Number System and Functions",
        ),
        (
            2,
            "calc1-w02-function-algebra-and-inverses",
            "Function Algebra and Inverse Functions",
        ),
        (
            2,
            "calc1-w02-limit-definitions-and-theorems",
            "Limit Definitions and Theorems",
        ),
        (
            3,
            "calc1-w03-continuity-and-transcendental-limits",
            "Continuity and Limits of Transcendental Functions",
        ),
        (
            4,
            "calc1-w04-infinite-limits-and-asymptotes",
            "Infinite Limits and Asymptotes",
        ),
        (
            5,
            "calc1-w05-derivative-fundamentals",
            "Derivative Fundamentals and Differentiation Rules",
        ),
        (
            6,
            "calc1-w06-advanced-derivative-techniques",
            "Advanced Derivative Techniques",
        ),
        (7, "calc1-w07-applications-of-derivatives", "Applications of Derivatives"),
        (9, "calc1-w09-indefinite-integrals", "Indefinite Integrals"),
        (
            10,
            "calc1-w10-integration-techniques-basic",
            "Integration Techniques: Substitution, Parts, and Trigonometric Integrals",
        ),
        (
            11,
            "calc1-w11-integration-techniques-advanced",
            "Integration Techniques: Trigonometric Substitution and Partial Fractions",
        ),
        (
            12,
            "calc1-w12-definite-integrals",
            "Definite Integrals and the Fundamental Theorem of Calculus",
        ),
        (
            13,
            "calc1-w13-integral-average-value-and-improper-integrals",
            "Average Value and Improper Integrals",
        ),
        (
            13,
            "calc1-w13-integral-applications-area-and-volume",
            "Integral Applications: Area and Volume",
        ),
        (
            14,
            "calc1-w14-curve-length-and-surface-area",
            "Curve Length and Surface Area of Revolution",
        ),
    ]
    assert len({node["id"] for node in RAW["nodes"]}) == 15
    for node in RAW["nodes"]:
        assert re.fullmatch(r"calc1-w\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*", node["id"])
        assert node["id"].startswith(f"calc1-w{node['week']:02d}-")
        assert node["sub_cpmk"] == "Unmapped"


def test_authored_progression_matches_the_approved_links():
    assert [(edge["from"], edge["to"]) for edge in RAW["edges"]] == list(
        EXPECTED_PROGRESSION
    )
    assert len(RAW["edges"]) == 20


def test_definite_integral_progression_is_explicit():
    definite = topic_id(12, "definite-integrals")
    area_and_volume = topic_id(13, "integral-applications-area-and-volume")
    curve_and_surface = topic_id(14, "curve-length-and-surface-area")
    pairs = {(edge["from"], edge["to"]) for edge in RAW["edges"]}

    assert (definite, area_and_volume) in pairs
    assert (area_and_volume, curve_and_surface) in pairs
    assert (definite, curve_and_surface) in pairs


def test_every_non_root_topic_has_an_incoming_edge_and_is_reachable():
    incoming = Counter(edge["to"] for edge in RAW["edges"])
    roots = [node["id"] for node in RAW["nodes"] if incoming[node["id"]] == 0]
    assert roots == [topic_id(1, "real-number-system-and-functions")]

    outgoing: dict[str, list[str]] = defaultdict(list)
    for edge in RAW["edges"]:
        outgoing[edge["from"]].append(edge["to"])
    reachable: set[str] = set()
    pending = [roots[0]]
    while pending:
        current = pending.pop()
        if current in reachable:
            continue
        reachable.add(current)
        pending.extend(outgoing[current])

    assert reachable == {node["id"] for node in RAW["nodes"]}


def test_edges_move_strictly_forward_by_teaching_week():
    weeks = {node["id"]: node["week"] for node in RAW["nodes"]}
    assert all(weeks[edge["from"]] < weeks[edge["to"]] for edge in RAW["edges"])


def test_prerequisites_mirror_incoming_edges_in_order():
    incoming: dict[str, list[str]] = defaultdict(list)
    for edge in RAW["edges"]:
        incoming[edge["to"]].append(edge["from"])

    for node in RAW["nodes"]:
        assert node["prerequisites"] == incoming[node["id"]]


def test_edges_are_unique_illustrative_and_unaudited():
    pairs = [(edge["from"], edge["to"]) for edge in RAW["edges"]]
    assert len(pairs) == len(set(pairs))
    for edge in RAW["edges"]:
        assert set(edge) == {"from", "to", "basis", "audit_status"}
        assert edge["basis"] == "team_proposal_illustrative"
        assert edge["audit_status"] == "Not Audited"


def test_learning_graph_is_structurally_valid():
    course = load_course(DATASET)
    assert validate(course, {}) == ()


def test_runtime_loader_accepts_the_dataset():
    course = load_course(DATASET)
    assert course.id == "calc1"
    assert len(course.topics) == 15
    assert len(course.unassigned_materials) == 4
    assert (
        sum(len(topic.reference.supporting_materials) for topic in course.topics) == 22
    )
    assert Counter(
        material.kind
        for topic in course.topics
        for material in topic.reference.supporting_materials
    ) == {"material": 7, "practice": 15}
    assert all(topic.reference.lab_topic is None for topic in course.topics)
    assert [(edge.source, edge.target) for edge in course.edges] == list(
        EXPECTED_PROGRESSION
    )
    assert discover_courses(ROOT / "data" / "courses")["calc1"] == course


def test_reference_pointers_match_the_runtime_contract():
    for node in RAW["nodes"]:
        reference = node["reference"]
        slide_keys = [
            key for key in reference["material_keys"] if key.startswith("slide:")
        ]
        supporting_keys = [
            key
            for key in reference["material_keys"]
            if key.startswith(("material:", "practice:"))
        ]
        supporting = reference["supporting_materials"]
        assert len(slide_keys) == len(reference["slide_file_titles"])
        assert len(reference["material_keys"]) == len(set(reference["material_keys"]))
        assert reference["material_keys"] == [*slide_keys, *supporting_keys]
        assert [material["key"] for material in supporting] == supporting_keys
        assert all(
            material["kind"] in {"material", "practice"} for material in supporting
        )
        assert all(
            material["key"].startswith(f"{material['kind']}:")
            for material in supporting
        )
        assert not any(key.startswith("lab:") for key in reference["material_keys"])
        assert reference["availability"] == (
            "present" if reference["material_keys"] else "none"
        )
        assert reference["slide_numbers_by_key"] == {}
        assert reference["question_codes"] == []
        assert reference["audit_status"] == "Not Audited"
        assert reference["publication_ready"] is False
        assert reference["provenance"]
        assert reference["lab_topic"] is None
        assert (reference["location_label"] is not None) == bool(
            reference["material_keys"]
        )


def test_topic_material_mappings_are_explicit():
    references = {node["id"]: node["reference"] for node in RAW["nodes"]}
    assert references["calc1-w01-real-number-system-and-functions"][
        "material_keys"
    ] == [
        "slide:calc1-218729",
        "practice:calc1-218731-01",
    ]
    assert references["calc1-w04-infinite-limits-and-asymptotes"]["material_keys"] == [
        "material:calc1-218735-01"
    ]
    assert references["calc1-w06-advanced-derivative-techniques"]["material_keys"] == [
        "slide:calc1-218738",
        "material:calc1-218739-02",
        "practice:calc1-218739-05",
        "material:calc1-224488",
        "material:calc1-224489",
        "practice:calc1-224598-01",
        "practice:calc1-224598-02",
    ]
    average = references["calc1-w13-integral-average-value-and-improper-integrals"]
    assert average["availability"] == "none"
    assert average["material_keys"] == []
    assert average["supporting_materials"] == []
    assert references["calc1-w13-integral-applications-area-and-volume"][
        "material_keys"
    ] == [
        "slide:calc1-218753",
        "practice:calc1-218750-02",
        "practice:calc1-227486",
        "practice:calc1-227497",
    ]
    assert references["calc1-w14-curve-length-and-surface-area"]["material_keys"] == [
        "slide:calc1-218754"
    ]


def test_unassigned_materials_are_explicit():
    assert RAW["course"]["unassigned_materials"] == [
        {
            "key": "practice:calc1-218739-03",
            "title": "Worksheet 4",
            "kind": "practice",
        },
        {
            "key": "material:calc1-223108",
            "title": "Mathematics Around Us",
            "kind": "material",
        },
        {
            "key": "material:calc1-225276-01",
            "title": "Lecture Notes: Indefinite Integrals and Integration Techniques",
            "kind": "material",
        },
        {
            "key": "practice:calc1-223570",
            "title": "Class G Practice: Limit Definitions Through Trigonometric Limits",
            "kind": "practice",
        },
    ]


@pytest.mark.skipif(
    not FILES_CSV.exists(),
    reason="the ignored local file inventory is required for coverage checks",
)
def test_material_coverage_is_complete_unique_and_disjoint():
    with FILES_CSV.open(newline="", encoding="utf-8") as handle:
        rows = list(csv.DictReader(handle))
    assert Counter(row["kind"] for row in rows) == {
        "admin": 1,
        "exams": 2,
        "materials": 21,
        "practice": 5,
        "slides": 15,
    }

    expected = set()
    for row in rows:
        if row["kind"] not in {"slides", "materials", "practice"}:
            continue
        match = re.match(r"(?P<id>\d+)(?:-(?P<position>\d{2}))?-", row["file"])
        assert match is not None
        source_id = match.group("id")
        if row["module"] == "folder":
            source_id = f"{source_id}-{match.group('position')}"
        if row["kind"] == "slides":
            prefix = "slide"
        elif row["kind"] == "practice" or re.search(
            r"\bworksheet\b", row["source_name"], flags=re.IGNORECASE
        ):
            prefix = "practice"
        else:
            prefix = "material"
        expected.add(f"{prefix}:calc1-{source_id}")

    assigned = [
        key for node in RAW["nodes"] for key in node["reference"]["material_keys"]
    ]
    unassigned = [material["key"] for material in RAW["course"]["unassigned_materials"]]
    assert len(expected) == 41
    assert len(assigned) == len(set(assigned)) == 37
    assert len(unassigned) == len(set(unassigned)) == 4
    assert set(assigned) | set(unassigned) == expected
    assert not set(assigned) & set(unassigned)
    assert Counter(key.split(":", 1)[0] for key in assigned) == {
        "slide": 15,
        "material": 7,
        "practice": 15,
    }
    assert Counter(key.split(":", 1)[0] for key in [*assigned, *unassigned]) == {
        "slide": 15,
        "material": 9,
        "practice": 17,
    }
    assert Counter(
        material["kind"] for material in RAW["course"]["unassigned_materials"]
    ) == {
        "material": 2,
        "practice": 2,
    }
    assert all(
        re.fullmatch(r"slide:calc1-\d+", key)
        for key in assigned
        if key.startswith("slide:")
    )
    assert all(
        re.fullmatch(r"(?:material|practice):calc1-\d+(?:-\d{2})?", key)
        for key in [*assigned, *unassigned]
        if not key.startswith("slide:")
    )
    assert not any(key.startswith("lab:") for key in [*assigned, *unassigned])


@pytest.mark.skipif(
    not FILES_CSV.exists() or not COURSE_LINKS.exists(),
    reason="the ignored local inventories are required for link contract checks",
)
def test_local_files_match_the_course_link_inventory():
    with FILES_CSV.open(newline="", encoding="utf-8") as handle:
        rows = list(csv.DictReader(handle))
    links = json.loads(COURSE_LINKS.read_text(encoding="utf-8"))
    assert links["counts"] == {
        "assign": 14,
        "feedback": 1,
        "folder": 7,
        "forum": 7,
        "resource": 22,
        "url": 7,
    }
    assert Counter(item["module"] for item in links["items"]) == links["counts"]
    by_id = {item["id"]: item for item in links["items"]}
    assert len(by_id) == len(links["items"])

    resources = [row for row in rows if row["module"] == "resource"]
    resource_ids = {
        item["id"] for item in links["items"] if item["module"] == "resource"
    }
    assert len(resources) == 22
    assert {row["source_id"] for row in resources} == resource_ids
    for row in resources:
        assert by_id[row["source_id"]]["name"] == f"{row['source_name']} File"

    folders: dict[str, list[dict[str, str]]] = defaultdict(list)
    for row in rows:
        if row["module"] == "folder":
            folders[row["source_id"]].append(row)
    assert len(folders) == 7
    assert sum(len(members) for members in folders.values()) == 20
    for source_id, members in folders.items():
        assert [row["source_name"] for row in members] == [
            item["name"] for item in by_id[source_id]["files"]
        ]

    attachments = [row for row in rows if row["module"] == "assign"]
    assert len(attachments) == 2
    assert all(row["source_id"] in by_id for row in attachments)


def archive_claims_text(raw: dict) -> str:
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


def study_urls(raw: dict) -> list[str]:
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


def test_archive_claims_are_sanitized_and_study_urls_are_public():
    text = archive_claims_text(RAW)
    assert re.search(r"https?://", text) is None
    assert "scele" not in text
    assert "source_url" not in text
    assert "source_id" not in text
    assert "exam" not in text
    assert "lab:" not in text
    assert all(node["reference"]["lab_topic"] is None for node in RAW["nodes"])
    assert all(node["reference"]["question_codes"] == [] for node in RAW["nodes"])
    assert all(node["reference"]["slide_numbers_by_key"] == {} for node in RAW["nodes"])

    urls = study_urls(RAW)
    assert urls
    for url in urls:
        assert url.startswith("https://")
        assert "scele.cs.ui.ac.id" not in url


def test_display_values_are_sanitized_english():
    values = [
        RAW["course"]["name"],
        RAW["course"]["term"],
        RAW["course"]["source_scope_label"],
        *(material["title"] for material in RAW["course"]["unassigned_materials"]),
    ]
    for node in RAW["nodes"]:
        reference = node["reference"]
        values.extend(
            [
                node["title"],
                node["sub_cpmk"],
                reference["provenance"],
                *reference["slide_file_titles"],
                *(material["title"] for material in reference["supporting_materials"]),
            ]
        )
        if reference["location_label"] is not None:
            values.append(reference["location_label"])
    assert all(value.isascii() and len(value) <= 200 for value in values)
    assert all(
        marker not in value.lower()
        for value in values
        for marker in (".pdf", ".docx", "http://", "https://")
    )
