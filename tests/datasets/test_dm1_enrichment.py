"""Contract checks for the enriched Discrete Mathematics 1 draft dataset."""

import csv
import json
import re
import runpy
from pathlib import Path

import pytest

from grafit_engine import load_course, validate
from paths import ROOT

DATASET = ROOT / "data" / "courses" / "dm1.json"
BUILDER = ROOT / "scripts" / "build_dm1_dataset.py"
INVENTORY = ROOT / "research" / "inventories" / "matematika-diskrit-1-files.csv"
COURSE_LINKS = (
    ROOT / "research" / "inventories" / "matematika-diskrit-1-course-links.json"
)
ARCHIVE = ROOT / "research" / "scele" / "matematika-diskrit-1"
CURRENT_PRACTICE_FILES = (
    "219612-worksheet-2-predikat-utk-latihan.pdf",
    "219625-worksheet-3-inferensi.pdf",
    "219635-worksheet-4-pembuktian-utk-latihan.pdf",
    "219641-latihan-himpunan.pdf",
    "219644-pembuktian-himpunan.pdf",
    "219673-latihan-kombinatorik.pdf",
    "223878-logikapredikat-min-tepat-max-kls-ag.pdf",
    "224595-latihan-metode-pembuktian-i-kelas-c-h.pdf",
    "224817-latihan-metode-pembuktian-ii-kelas-c-h.pdf",
    "225617-pembuktian-injektif-dan-surjektif.pdf",
    "226096-latihan-induksi-matematika-kelas-c-h.pdf",
)


def read_rows(kind: str) -> list[dict[str, str]]:
    with INVENTORY.open(newline="", encoding="utf-8") as handle:
        return [row for row in csv.DictReader(handle) if row["kind"] == kind]


def read_dataset() -> dict:
    return json.loads(DATASET.read_text(encoding="utf-8"))


def references(raw: dict) -> dict[str, dict]:
    return {node["id"]: node["reference"] for node in raw["nodes"]}


def local_file(row: dict[str, str]) -> Path:
    return ARCHIVE / row["kind"] / row["file"]


def sidecar(row: dict[str, str]) -> Path:
    return local_file(row).with_suffix(".txt")


def test_builder_output_matches_the_dataset():
    builder = runpy.run_path(str(BUILDER))
    assert builder["build"]() == read_dataset()


@pytest.mark.skipif(
    not INVENTORY.exists(),
    reason="the ignored local research inventory is required",
)
def test_duplicate_cardinality_decks_collapse_to_one_assigned_key():
    duplicates = [
        row
        for row in read_rows("slides")
        if row["source_name"] == "Kardinalitas Himpunan.pdf"
    ]
    assert len(duplicates) == 2
    assert {row["source_id"] for row in duplicates} == {"219637", "219647"}
    assert {row["pages"] for row in duplicates} == {"10"}
    assert {row["bytes"] for row in duplicates} == {"419544"}
    assert len({row["file"] for row in duplicates}) == 2
    assert len({sidecar(row).read_text(encoding="utf-8") for row in duplicates}) == 1
    for row in duplicates:
        assert local_file(row).stat().st_size == int(row["bytes"])
        assert sidecar(row).is_file()

    raw = read_dataset()
    reference = references(raw)["dm1-w11-countability"]
    assert reference["material_keys"] == ["slide:md1-023"]
    assert reference["slide_file_titles"] == ["Set Cardinality and Countability"]
    assert reference["slide_numbers_by_key"] == {
        "slide:md1-023": list(range(1, 11)),
    }
    assert raw["course"]["unassigned_materials"] == []


@pytest.mark.skipif(
    not INVENTORY.exists(),
    reason="the ignored local research inventory is required",
)
def test_every_slide_key_has_verified_page_bounds():
    rows = sorted(read_rows("slides"), key=lambda row: row["file"])
    expected = {}
    key_index = 1
    for row in rows:
        if key_index == 26:
            key_index += 1
            continue
        expected[f"slide:md1-{key_index:03d}"] = row
        key_index += 1
    assert len(expected) == 34

    assigned = {
        key: reference
        for reference in references(read_dataset()).values()
        for key in reference["material_keys"]
        if key.startswith("slide:")
    }
    assert set(assigned) == set(expected)
    assert (
        sum(
            key.startswith("slide:")
            for reference in references(read_dataset()).values()
            for key in reference["material_keys"]
        )
        == 34
    )

    for key, row in expected.items():
        pages = int(row["pages"])
        assert local_file(row).stat().st_size == int(row["bytes"])
        extracted_pages = [
            page
            for page in sidecar(row).read_text(encoding="utf-8").split("\f")
            if page.strip()
        ]
        assert len(extracted_pages) == pages
        reference = assigned[key]
        slide_keys = [
            material_key
            for material_key in reference["material_keys"]
            if material_key.startswith("slide:")
        ]
        assert reference["slide_numbers_by_key"][key] == list(range(1, pages + 1))
        assert set(reference["slide_numbers_by_key"]) == set(slide_keys)
        assert len(reference["slide_file_titles"]) == len(slide_keys)


@pytest.mark.skipif(
    not INVENTORY.exists() or not COURSE_LINKS.exists(),
    reason="the ignored local research inventories are required",
)
def test_current_practice_evidence_excludes_solutions_and_exams():
    practice = read_rows("practice")
    exams = read_rows("exams")
    assert len(practice) == 17
    assert len(exams) == 5
    assert all(local_file(row).is_file() for row in [*practice, *exams])
    assert all(sidecar(row).is_file() for row in [*practice, *exams])

    links = json.loads(COURSE_LINKS.read_text(encoding="utf-8"))
    current_practice = {
        row["file"]
        for item in links["items"]
        if item["id"] != "225047"
        for row in practice
        if row["source_id"] == item["id"]
    }
    assert current_practice == set(CURRENT_PRACTICE_FILES)

    solution_folder = next(item for item in links["items"] if item["id"] == "225047")
    folder_solutions = {file["name"] for file in solution_folder["files"]}
    assert len(folder_solutions) == 6
    assert folder_solutions == {
        row["source_name"] for row in practice if row["source_id"] == "225047"
    }

    raw = read_dataset()
    supporting = [
        material
        for node in raw["nodes"]
        for material in node["reference"]["supporting_materials"]
    ]
    assert len(supporting) == 11
    assert all(material["kind"] == "practice" for material in supporting)
    assert all(
        re.fullmatch(r"practice:md1-\d{3}", material["key"]) for material in supporting
    )
    assert all(
        marker not in material["title"].lower()
        for material in supporting
        for marker in ("quiz", "solution", "exam", "uts", "uas")
    )
    assert raw["course"]["unassigned_materials"] == []


def test_current_practice_pointers_match_verified_topic_mappings():
    expected = {
        "practice:md1-001": (
            "dm1-w03-predicates-and-quantifiers",
            "Predicate and Quantifier Worksheet",
        ),
        "practice:md1-002": (
            "dm1-w05-rules-of-inference",
            "Rules of Inference Worksheet",
        ),
        "practice:md1-003": (
            "dm1-w07-proof-strategies",
            "Proof Methods Worksheet",
        ),
        "practice:md1-004": (
            "dm1-w09-sets",
            "Set Practice",
        ),
        "practice:md1-005": (
            "dm1-w10-sets-continued",
            "Set Proof Practice",
        ),
        "practice:md1-006": (
            "dm1-w14-permutations-and-combinations",
            "Combinatorics Practice",
        ),
        "practice:md1-007": (
            "dm1-w04-nested-quantifiers",
            "Predicate Logic Uniqueness Practice",
        ),
        "practice:md1-008": (
            "dm1-w06-direct-and-indirect-proofs",
            "Direct Proof Practice",
        ),
        "practice:md1-009": (
            "dm1-w07-proof-strategies",
            "Proof Strategies Practice",
        ),
        "practice:md1-010": (
            "dm1-w10-relations-and-functions",
            "Injective and Surjective Proof Practice",
        ),
        "practice:md1-011": (
            "dm1-w11-mathematical-induction",
            "Mathematical Induction Practice",
        ),
    }

    raw = read_dataset()
    actual = {}
    slide_keys = []
    for node in raw["nodes"]:
        reference = node["reference"]
        practice_keys = [
            key for key in reference["material_keys"] if key.startswith("practice:")
        ]
        assert practice_keys == [
            material["key"] for material in reference["supporting_materials"]
        ]
        slide_keys.extend(
            key for key in reference["material_keys"] if key.startswith("slide:")
        )
        for material in reference["supporting_materials"]:
            assert material["key"] not in actual
            actual[material["key"]] = (node["id"], material)

    assert set(actual) == set(expected)
    for key, (topic_id, title) in expected.items():
        actual_topic_id, material = actual[key]
        assert actual_topic_id == topic_id
        assert material == {"key": key, "title": title, "kind": "practice"}
    assert len(slide_keys) == len(set(slide_keys)) == 34

    topic_references = references(raw)
    assert topic_references["dm1-w10-sets-continued"]["availability"] == "present"
    assert topic_references["dm1-w10-sets-continued"]["location_label"] == (
        "Discrete Mathematics 1 / Practice"
    )
    assert topic_references["dm1-w07-proof-strategies"]["location_label"] == (
        "Discrete Mathematics 1 / Slides and Practice"
    )


def test_authored_learning_progression_is_complete_and_connected():
    raw = read_dataset()
    topic_ids = {node["id"] for node in raw["nodes"]}
    links = [(edge["from"], edge["to"]) for edge in raw["edges"]]
    assert len(links) == len(set(links)) == 33

    incoming = {topic_id: [] for topic_id in topic_ids}
    outgoing = {topic_id: [] for topic_id in topic_ids}
    for source, target in links:
        incoming[target].append(source)
        outgoing[source].append(target)
    roots = [topic_id for topic_id, sources in incoming.items() if not sources]
    assert roots == ["dm1-w01-propositional-logic"]

    reached: set[str] = set()
    pending = list(roots)
    while pending:
        topic_id = pending.pop()
        if topic_id in reached:
            continue
        reached.add(topic_id)
        pending.extend(outgoing[topic_id])
    assert reached == topic_ids


def test_learning_edges_move_forward_in_teaching_weeks():
    raw = read_dataset()
    weeks = {node["id"]: node["week"] for node in raw["nodes"]}
    for edge in raw["edges"]:
        assert weeks[edge["from"]] < weeks[edge["to"]]


def test_prerequisites_mirror_incoming_edges_in_edge_order():
    raw = read_dataset()
    incoming = {node["id"]: [] for node in raw["nodes"]}
    for edge in raw["edges"]:
        incoming[edge["to"]].append(edge["from"])
    for node in raw["nodes"]:
        assert node["prerequisites"] == incoming[node["id"]]


def test_learning_edges_keep_proposal_metadata_and_valid_structure():
    raw = read_dataset()
    for edge in raw["edges"]:
        assert set(edge) == {"from", "to", "basis", "audit_status"}
        assert edge["basis"] == "team_proposal_illustrative"
        assert edge["audit_status"] == "Not Audited"

    course = load_course(DATASET)
    assert len(course.edges) == 33
    assert {(edge.source, edge.target) for edge in course.edges} == {
        (edge["from"], edge["to"]) for edge in raw["edges"]
    }
    assert validate(course, {}) == ()


def test_authored_progression_includes_core_and_cross_week_concept_links():
    links = {(edge["from"], edge["to"]) for edge in read_dataset()["edges"]}
    assert {
        (
            "dm1-w01-propositional-logic",
            "dm1-w02-satisfiability-and-equivalence",
        ),
        (
            "dm1-w02-satisfiability-and-equivalence",
            "dm1-w03-predicates-and-quantifiers",
        ),
        (
            "dm1-w03-predicate-equivalence-and-translation",
            "dm1-w04-nested-quantifiers",
        ),
        (
            "dm1-w04-nested-quantifiers",
            "dm1-w05-rules-of-inference",
        ),
        (
            "dm1-w05-rules-of-inference",
            "dm1-w06-direct-and-indirect-proofs",
        ),
        (
            "dm1-w06-direct-and-indirect-proofs",
            "dm1-w07-proof-strategies",
        ),
        (
            "dm1-w07-proof-strategies",
            "dm1-w09-sets",
        ),
        (
            "dm1-w09-sets",
            "dm1-w13-basic-counting-rules",
        ),
        (
            "dm1-w13-basic-counting-rules",
            "dm1-w14-permutations-and-combinations",
        ),
        (
            "dm1-w14-permutations-and-combinations",
            "dm1-w15-combinatorial-variants-and-binomial-coefficients",
        ),
        (
            "dm1-w04-nested-quantifiers",
            "dm1-w10-relations-and-functions",
        ),
        (
            "dm1-w09-sets",
            "dm1-w10-sequences-and-summations",
        ),
        (
            "dm1-w10-sequences-and-summations",
            "dm1-w11-mathematical-induction",
        ),
        (
            "dm1-w11-countability",
            "dm1-w13-pigeonhole-principle",
        ),
        (
            "dm1-w11-mathematical-induction",
            "dm1-w15-combinatorial-variants-and-binomial-coefficients",
        ),
    } <= links


def test_draft_status_and_reference_contract_are_preserved():
    raw = read_dataset()
    assert raw["course"]["audit_status"] == "Not Audited"
    assert raw["course"]["publication_status"] == "pending_confirmation"
    assert raw["course"]["data_tier"] == "development_unverified"
    assert len(raw["nodes"]) == 20
    for node in raw["nodes"]:
        reference = node["reference"]
        assert reference["audit_status"] == "Not Audited"
        assert reference["publication_ready"] is False
        assert reference["question_codes"] == []
        assert reference["lab_topic"] is None
        assert len(reference["material_keys"]) == len(set(reference["material_keys"]))
        assert {
            material["key"] for material in reference["supporting_materials"]
        } <= set(reference["material_keys"])
        assert all(
            material["kind"] == "practice"
            for material in reference["supporting_materials"]
        )
        assert reference["availability"] == (
            "present" if reference["material_keys"] else "none"
        )
    assert validate(load_course(DATASET), {}) == ()


def dm1_archive_claims_text(raw: dict) -> str:
    archive = {
        "course": {
            "unassigned_materials": raw["course"]["unassigned_materials"],
        },
        "nodes": [{"reference": node["reference"]} for node in raw["nodes"]],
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


def test_dataset_and_builder_remain_sanitized():
    builder = runpy.run_path(str(BUILDER))
    raws = (read_dataset(), builder["build"]())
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
        *(node["title"] for node in raw["nodes"]),
        *(
            value
            for node in raw["nodes"]
            for value in (
                node["reference"]["provenance"],
                *node["reference"]["slide_file_titles"],
                *(
                    material["title"]
                    for material in node["reference"]["supporting_materials"]
                ),
            )
        ),
    ]
    assert all(value.isascii() and len(value) <= 200 for value in display_values)
