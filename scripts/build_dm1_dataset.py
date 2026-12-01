"""Build the Discrete Mathematics 1 course file from curated offline metadata.

Public Study entries are links to verified open resources. Local slide and
practice metadata remains unpublished because its reuse rights are unconfirmed.
The course audit state and illustrative learning edges are preserved.
"""

from __future__ import annotations

import sys
from functools import partial
from pathlib import Path
from urllib.parse import urlsplit

SCRIPTS_DIR = str(Path(__file__).resolve().parent)
if SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, SCRIPTS_DIR)

from _study_items import (  # noqa: E402
    exercise as _exercise,
    reading as _reading,
    recommended as _recommended,
    write_course,
)

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "data" / "courses" / "dm1.json"
REVIEWED_ON = "2026-11-27"

# Keys stay stable when the local inventory changes. Key 026 duplicated 023 and is omitted.
SLIDE_MATERIALS = (
    ("slide:md1-001", "Propositional Logic: Propositions", 4),
    ("slide:md1-002", "Propositional Logic: Logical Operators, Part 1", 6),
    ("slide:md1-003", "Propositional Logic: Logical Operators, Part 2", 7),
    ("slide:md1-004", "Truth Tables and Operator Precedence", 10),
    ("slide:md1-005", "Applications of Propositional Logic", 8),
    ("slide:md1-006", "Satisfiability", 7),
    ("slide:md1-007", "Logical Equivalence", 11),
    ("slide:md1-008", "Predicate Logic: Predicates", 8),
    ("slide:md1-009", "Introduction to Quantifiers, Part 1", 10),
    ("slide:md1-010", "Introduction to Quantifiers, Part 2", 7),
    ("slide:md1-011", "Negation of Quantified Statements", 10),
    ("slide:md1-012", "Translation of Predicate Logic", 10),
    ("slide:md1-013", "Nested Quantifiers", 12),
    ("slide:md1-014", "Advanced Translation, Part 1", 7),
    ("slide:md1-015", "Advanced Translation, Part 2", 7),
    ("slide:md1-016", "Rules of Inference", 32),
    ("slide:md1-017", "Proof Methods: Introduction and Direct Proofs", 16),
    ("slide:md1-018", "Proof Methods: Contraposition and Contradiction", 15),
    ("slide:md1-019", "Proof Methods: Supplementary Lecture", 43),
    ("slide:md1-020", "Sequences, Recurrences, and Summations", 11),
    ("slide:md1-021", "Relations and Functions", 21),
    ("slide:md1-022", "Sets and Set Operations", 27),
    ("slide:md1-023", "Set Cardinality and Countability", 10),
    ("slide:md1-024", "Mathematical Induction, Part 1", 12),
    ("slide:md1-025", "Mathematical Induction, Part 2", 19),
    ("slide:md1-027", "Strong Induction, Part 1", 14),
    ("slide:md1-028", "Strong Induction, Part 2", 21),
    ("slide:md1-029", "Basic Counting Rules", 16),
    ("slide:md1-030", "Pigeonhole Principle", 13),
    ("slide:md1-031", "Permutations and Combinations", 16),
    ("slide:md1-032", "Permutation and Combination Variants", 11),
    ("slide:md1-033", "Permutation and Combination Exercises", 8),
    ("slide:md1-034", "Binomial Expressions and Coefficients", 17),
    ("slide:md1-035", "Introduction to Discrete Mathematics", 6),
)

UNASSIGNED_SLIDE_KEYS: tuple[str, ...] = ()

PRACTICE_TITLES = (
    "Predicate and Quantifier Worksheet",
    "Rules of Inference Worksheet",
    "Proof Methods Worksheet",
    "Set Practice",
    "Set Proof Practice",
    "Combinatorics Practice",
    "Predicate Logic Uniqueness Practice",
    "Direct Proof Practice",
    "Proof Strategies Practice",
    "Injective and Surjective Proof Practice",
    "Mathematical Induction Practice",
)

PRACTICE_KEYS_BY_TOPIC = {
    "dm1-w03-predicates-and-quantifiers": ("practice:md1-001",),
    "dm1-w04-nested-quantifiers": ("practice:md1-007",),
    "dm1-w05-rules-of-inference": ("practice:md1-002",),
    "dm1-w06-direct-and-indirect-proofs": ("practice:md1-008",),
    "dm1-w07-proof-strategies": ("practice:md1-003", "practice:md1-009"),
    "dm1-w09-sets": ("practice:md1-004",),
    "dm1-w10-sets-continued": ("practice:md1-005",),
    "dm1-w10-relations-and-functions": ("practice:md1-010",),
    "dm1-w11-mathematical-induction": ("practice:md1-011",),
    "dm1-w14-permutations-and-combinations": ("practice:md1-006",),
}

UNASSIGNED_PRACTICE_KEYS: tuple[str, ...] = ()

WEEK_META: tuple[tuple[int, str, str, str, tuple[str, ...]], ...] = (
    (
        1,
        "propositional-logic",
        "Sub-CPMK 1",
        "Propositions, Logical Operators, and Truth Tables",
        (
            "slide:md1-035",
            "slide:md1-001",
            "slide:md1-002",
            "slide:md1-003",
            "slide:md1-004",
        ),
    ),
    (
        2,
        "propositional-logic-applications",
        "Sub-CPMK 2",
        "Applications of Propositional Logic",
        ("slide:md1-005",),
    ),
    (
        2,
        "satisfiability-and-equivalence",
        "Sub-CPMK 3",
        "Satisfiability and Logical Equivalence",
        ("slide:md1-006", "slide:md1-007"),
    ),
    (
        3,
        "predicates-and-quantifiers",
        "Sub-CPMK 4",
        "Predicates and Quantifiers",
        ("slide:md1-008", "slide:md1-009", "slide:md1-010"),
    ),
    (
        3,
        "predicate-equivalence-and-translation",
        "Sub-CPMK 5",
        "Predicate Equivalence, Negation, and Translation",
        ("slide:md1-011", "slide:md1-012"),
    ),
    (
        4,
        "nested-quantifiers",
        "Sub-CPMK 6",
        "Nested Quantifiers and Translation",
        ("slide:md1-013", "slide:md1-014", "slide:md1-015"),
    ),
    (
        5,
        "rules-of-inference",
        "Sub-CPMK 7",
        "Rules of Inference",
        ("slide:md1-016",),
    ),
    (
        6,
        "direct-and-indirect-proofs",
        "Sub-CPMK 8",
        "Direct and Indirect Proof Methods",
        ("slide:md1-017", "slide:md1-018"),
    ),
    (
        7,
        "proof-strategies",
        "Sub-CPMK 8",
        "Biconditional Proofs, Proof by Cases, and Counterexamples",
        ("slide:md1-019",),
    ),
    (
        9,
        "sets",
        "Sub-CPMK 9",
        "Sets and Set Operations",
        ("slide:md1-022",),
    ),
    (
        10,
        "sets-continued",
        "Sub-CPMK 9",
        "Sets: Continued",
        (),
    ),
    (
        10,
        "relations-and-functions",
        "Sub-CPMK 10",
        "Relations and Functions",
        ("slide:md1-021",),
    ),
    (
        10,
        "sequences-and-summations",
        "Sub-CPMK 11",
        "Sequences, Recurrences, and Summations",
        ("slide:md1-020",),
    ),
    (
        11,
        "countability",
        "Sub-CPMK 11",
        "Countability of Infinite Sets",
        ("slide:md1-023",),
    ),
    (
        11,
        "mathematical-induction",
        "Sub-CPMK 12",
        "Mathematical Induction",
        ("slide:md1-024",),
    ),
    (
        12,
        "induction-continuation-and-strong-induction",
        "Sub-CPMK 12",
        "Mathematical Induction Continuation and Strong Induction",
        ("slide:md1-025", "slide:md1-027", "slide:md1-028"),
    ),
    (
        13,
        "basic-counting-rules",
        "Sub-CPMK 13",
        "Basic Counting Rules",
        ("slide:md1-029",),
    ),
    (
        13,
        "pigeonhole-principle",
        "Sub-CPMK 13",
        "Pigeonhole Principle",
        ("slide:md1-030",),
    ),
    (
        14,
        "permutations-and-combinations",
        "Sub-CPMK 13",
        "Permutations and Combinations",
        ("slide:md1-031",),
    ),
    (
        15,
        "combinatorial-variants-and-binomial-coefficients",
        "Sub-CPMK 13",
        "Permutation and Combination Variants and Binomial Coefficients",
        ("slide:md1-032", "slide:md1-033", "slide:md1-034"),
    ),
)

# Curated concept links always move from an earlier teaching week to a later one.
PREREQUISITE_LINKS: tuple[tuple[str, str], ...] = (
    (
        "dm1-w01-propositional-logic",
        "dm1-w02-propositional-logic-applications",
    ),
    (
        "dm1-w01-propositional-logic",
        "dm1-w02-satisfiability-and-equivalence",
    ),
    (
        "dm1-w02-satisfiability-and-equivalence",
        "dm1-w03-predicates-and-quantifiers",
    ),
    (
        "dm1-w02-satisfiability-and-equivalence",
        "dm1-w03-predicate-equivalence-and-translation",
    ),
    (
        "dm1-w03-predicates-and-quantifiers",
        "dm1-w04-nested-quantifiers",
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
        "dm1-w02-satisfiability-and-equivalence",
        "dm1-w06-direct-and-indirect-proofs",
    ),
    (
        "dm1-w05-rules-of-inference",
        "dm1-w06-direct-and-indirect-proofs",
    ),
    (
        "dm1-w04-nested-quantifiers",
        "dm1-w07-proof-strategies",
    ),
    (
        "dm1-w06-direct-and-indirect-proofs",
        "dm1-w07-proof-strategies",
    ),
    (
        "dm1-w03-predicate-equivalence-and-translation",
        "dm1-w09-sets",
    ),
    (
        "dm1-w07-proof-strategies",
        "dm1-w09-sets",
    ),
    (
        "dm1-w07-proof-strategies",
        "dm1-w10-sets-continued",
    ),
    (
        "dm1-w09-sets",
        "dm1-w10-sets-continued",
    ),
    (
        "dm1-w04-nested-quantifiers",
        "dm1-w10-relations-and-functions",
    ),
    (
        "dm1-w09-sets",
        "dm1-w10-relations-and-functions",
    ),
    (
        "dm1-w09-sets",
        "dm1-w10-sequences-and-summations",
    ),
    (
        "dm1-w09-sets",
        "dm1-w11-countability",
    ),
    (
        "dm1-w10-relations-and-functions",
        "dm1-w11-countability",
    ),
    (
        "dm1-w07-proof-strategies",
        "dm1-w11-mathematical-induction",
    ),
    (
        "dm1-w10-sequences-and-summations",
        "dm1-w11-mathematical-induction",
    ),
    (
        "dm1-w10-sequences-and-summations",
        "dm1-w12-induction-continuation-and-strong-induction",
    ),
    (
        "dm1-w11-mathematical-induction",
        "dm1-w12-induction-continuation-and-strong-induction",
    ),
    (
        "dm1-w09-sets",
        "dm1-w13-basic-counting-rules",
    ),
    (
        "dm1-w10-relations-and-functions",
        "dm1-w13-basic-counting-rules",
    ),
    (
        "dm1-w10-sequences-and-summations",
        "dm1-w13-basic-counting-rules",
    ),
    (
        "dm1-w11-countability",
        "dm1-w13-pigeonhole-principle",
    ),
    (
        "dm1-w10-sequences-and-summations",
        "dm1-w14-permutations-and-combinations",
    ),
    (
        "dm1-w13-basic-counting-rules",
        "dm1-w14-permutations-and-combinations",
    ),
    (
        "dm1-w11-mathematical-induction",
        "dm1-w15-combinatorial-variants-and-binomial-coefficients",
    ),
    (
        "dm1-w13-basic-counting-rules",
        "dm1-w15-combinatorial-variants-and-binomial-coefficients",
    ),
    (
        "dm1-w14-permutations-and-combinations",
        "dm1-w15-combinatorial-variants-and-binomial-coefficients",
    ),
)


MIT_6_042J = (
    "https://ocw.mit.edu/courses/"
    "6-042j-mathematics-for-computer-science-fall-2010"
)
MIT_CHAPTERS = {
    "1": (
        f"{MIT_6_042J}/7853d585044ef21bce5f48ce5fc89d28_"
        "MIT6_042JF10_chap01.pdf"
    ),
    "2": (
        f"{MIT_6_042J}/38ca8d7baeedd6aa476010a0cbd041d0_"
        "MIT6_042JF10_chap02.pdf"
    ),
    "3": (
        f"{MIT_6_042J}/e5079d6e1b0dc66d426df26e05dee250_"
        "MIT6_042JF10_chap03.pdf"
    ),
    "7": (
        f"{MIT_6_042J}/efac321fdc8d0b27586ca35b04aab808_"
        "MIT6_042JF10_chap07.pdf"
    ),
    "9": (
        f"{MIT_6_042J}/c110f2c1483fd57a9c97ebde0be38f75_"
        "MIT6_042JF10_chap09.pdf"
    ),
    "10": (
        f"{MIT_6_042J}/18b5495f7408055f9679e3afebb108ab_"
        "MIT6_042JF10_chap10.pdf"
    ),
    "11": (
        f"{MIT_6_042J}/fd14182dfb1a679eda5cbd38c48c8bb5_"
        "MIT6_042JF10_chap11.pdf"
    ),
    "13": (
        f"{MIT_6_042J}/ddbf7b0dec318467d2a3bf1fa9191100_"
        "MIT6_042JF10_chap13.pdf"
    ),
}
MIT_ASSIGNMENTS = {
    "1": (
        f"{MIT_6_042J}/52e4d5a499a39c41c129e1eb4e831e20_"
        "MIT6_042JF10_assn01.pdf"
    ),
    "2": (
        f"{MIT_6_042J}/97ea9acefba52424851e51ff82d5a146_"
        "MIT6_042JF10_assn02.pdf"
    ),
    "9": (
        f"{MIT_6_042J}/634ff37bc1a5139ccdd58dc7494193f9_"
        "MIT6_042JF10_assn09.pdf"
    ),
}
MIT_RECITATIONS = {
    "1": (
        f"{MIT_6_042J}/afcde74688c486d46d3b250326834b04_"
        "MIT6_042JF10_rec01.pdf"
    ),
    "1-solutions": (
        f"{MIT_6_042J}/a48e6fe503bf94a1ac3d78cb659026fc_"
        "MIT6_042JF10_rec01_sol.pdf"
    ),
    "2": (
        f"{MIT_6_042J}/16227ea7697c16790dd398f480d7ddfa_"
        "MIT6_042JF10_rec02.pdf"
    ),
    "11": (
        f"{MIT_6_042J}/fcc8472ce1c1ec54acfa6f4a476ac00d_"
        "MIT6_042JF10_rec11.pdf"
    ),
    "12": (
        f"{MIT_6_042J}/8aabc1050ffc9f74ceeea7b361a58b9c_"
        "MIT6_042JF10_rec12.pdf"
    ),
    "14": (
        f"{MIT_6_042J}/9e6b4446a65c81a796f8bdeb7b8c9efa_"
        "MIT6_042JF10_rec14.pdf"
    ),
    "14-solutions": (
        f"{MIT_6_042J}/b6c5cecb1804b69a6ad12245303f2af3_"
        "MIT6_042JF10_rec14_sol.pdf"
    ),
    "15": (
        f"{MIT_6_042J}/07bf26057bac1ee419e19006909bb9a2_"
        "MIT6_042JF10_rec15.pdf"
    ),
    "15-solutions": (
        f"{MIT_6_042J}/a784497ca2bfa98ecb310214329c9b7e_"
        "MIT6_042JF10_rec15_sol.pdf"
    ),
    "16": (
        f"{MIT_6_042J}/4dd22b09832595a86fd4fcb9388661f1_"
        "MIT6_042JF10_rec16.pdf"
    ),
    "16-solutions": (
        f"{MIT_6_042J}/92126efe49394a8564aa0bf70aea3f37_"
        "MIT6_042JF10_rec16_sol.pdf"
    ),
}
MIT_LECTURES = {
    "1": f"{MIT_6_042J}/resources/lecture-1-introduction-and-proofs/",
    "2": f"{MIT_6_042J}/resources/lecture-2-induction/",
    "3": f"{MIT_6_042J}/resources/lecture-3-strong-induction/",
    "11": (
        f"{MIT_6_042J}/resources/"
        "lecture-11-relations-partial-orders-and-scheduling/"
    ),
    "16": f"{MIT_6_042J}/resources/lecture-16-counting-rules-i/",
    "17": f"{MIT_6_042J}/resources/lecture-17-counting-rules-ii/",
}
FORALLX_HTML = "https://forallx.openlogicproject.org/html"
OLP_BUILDS = "https://builds.openlogicproject.org"
OLP_SETS = (
    f"{OLP_BUILDS}/content/sets-functions-relations/sets/sets.pdf"
)
OLP_SIZE_OF_SETS = (
    f"{OLP_BUILDS}/content/sets-functions-relations/"
    "size-of-sets/size-of-sets-complete.pdf"
)
OLP_RUSSELLS_PARADOX = (
    f"{OLP_BUILDS}/content/sets-functions-relations/sets/russells-paradox.pdf"
)
OLP_HILBERTS_HOTEL = (
    f"{OLP_BUILDS}/content/sets-functions-relations/infinite/hilberts-hotel.pdf"
)
LEVIN_DMOI4 = "https://discrete.openmathbooks.org/dmoi4"

BIBLIOGRAPHY = (
    {
        "id": "mit-6-042j-f10",
        "kind": "course_notes",
        "title": "Mathematics for Computer Science, 6.042J Fall 2010",
        "authors": ["Eric Lehman", "Tom Leighton", "Albert Meyer"],
        "year": 2010,
        "publisher": "MIT OpenCourseWare",
        "url": f"{MIT_6_042J}/pages/readings/",
        "publication_ready": True,
    },
    {
        "id": "forallx-calgary",
        "kind": "open_textbook",
        "title": "forall x: Calgary",
        "authors": [
            "P. D. Magnus",
            "Tim Button",
            "Robert Trueman",
            "Richard Zach",
        ],
        "edition": "Fall 2025, revision bb86fe9",
        "year": 2026,
        "publisher": "Open Logic Project",
        "url": "https://forallx.openlogicproject.org/",
        "publication_ready": True,
    },
    {
        "id": "open-logic-sfr",
        "kind": "open_textbook",
        "title": "Open Logic Text: Sets, Functions, Relations",
        "authors": ["Open Logic Project contributors"],
        "publisher": "Open Logic Project",
        "url": f"{OLP_BUILDS}/",
        "publication_ready": True,
    },
    {
        "id": "levin-dmoi4",
        "kind": "open_textbook",
        "title": "Discrete Mathematics: An Open Introduction",
        "authors": ["Oscar Levin"],
        "edition": "4th",
        "year": 2025,
        "publisher": "Open Math Books",
        "url": "https://discrete.openmathbooks.org/dmoi4.html",
        "publication_ready": True,
    },
)


reading = partial(_reading, style="full")
exercise = partial(_exercise, style="full")
recommended = partial(_recommended, style="full")


STUDY_BY_TOPIC: dict[str, dict] = {
    "dm1-w01-propositional-logic": {
        "readings": [
            reading(
                "dm1-w01-read-mit-compound-propositions",
                "Compound propositions and logical connectives",
                "mit-6-042j-f10",
                "Chapter 1, sections 1.1.1-1.1.5",
                MIT_CHAPTERS["1"],
                "Build precise truth-table definitions for the five connectives",
            ),
            reading(
                "dm1-w01-read-forallx-truth-tables",
                "Complete truth tables and grouping",
                "forallx-calgary",
                "Chapter 11, sections 11.1-11.4",
                f"{FORALLX_HTML}/Ch11.html",
                "Practice reading nested formulas without losing grouping",
            ),
        ],
        "exercises": [
            exercise(
                "dm1-w01-ex-mit-logic-circuits",
                "Equivalence and NAND circuit constructions",
                "mit-6-042j-f10",
                "Problem Set 1, Problems 2-3",
                MIT_ASSIGNMENTS["1"],
                "Use truth tables to test equivalence and model computation",
            ),
            exercise(
                "dm1-w01-ex-forallx-truth-tables",
                "Complete truth-table drills",
                "forallx-calgary",
                "Chapter 11, Practice exercises A-C",
                f"{FORALLX_HTML}/Ch11.html#Sx1",
                "Classify formulas and verify grouping claims mechanically",
            ),
        ],
        "recommended": [
            recommended(
                "dm1-w01-rec-forallx-connective-solutions",
                "Compare connective symbolizations with selected solutions",
                "forallx-calgary",
                f"{FORALLX_HTML}/A5.html",
                "Use worked answers as feedback after attempting Chapter 5",
            ),
        ],
    },
    "dm1-w02-propositional-logic-applications": {
        "readings": [
            reading(
                "dm1-w02-read-mit-program-logic",
                "Propositional logic in computer programs",
                "mit-6-042j-f10",
                "Chapter 1, section 1.2",
                MIT_CHAPTERS["1"],
                "Connect Boolean formulas with program conditions and circuits",
            ),
            reading(
                "dm1-w02-read-forallx-validity",
                "Consequence, validity, and sound arguments",
                "forallx-calgary",
                "Chapter 2, sections 2.1-2.4",
                f"{FORALLX_HTML}/Ch2.html",
                "Separate valid argument form from the truth of its premises",
            ),
        ],
        "exercises": [
            exercise(
                "dm1-w02-ex-mit-nand",
                "Build Boolean expressions from NAND",
                "mit-6-042j-f10",
                "Problem Set 1, Problem 3",
                MIT_ASSIGNMENTS["1"],
                "Apply logical equivalence to a hardware-oriented constraint",
            ),
            exercise(
                "dm1-w02-ex-forallx-arguments",
                "Symbolize and evaluate arguments",
                "forallx-calgary",
                "Chapter 5, Practice exercises G-H",
                f"{FORALLX_HTML}/Ch5.html#Sx1",
                "Translate ordinary-language reasoning before judging validity",
            ),
        ],
        "recommended": [
            recommended(
                "dm1-w02-rec-mit-proof-model",
                "Watch an instructor model logical problem solving",
                "mit-6-042j-f10",
                MIT_LECTURES["1"],
                "See how an instructor turns logical constraints into a proof",
            ),
        ],
    },
    "dm1-w02-satisfiability-and-equivalence": {
        "readings": [
            reading(
                "dm1-w02-sat-read-mit-semantics",
                "Validity and satisfiability",
                "mit-6-042j-f10",
                "Chapter 1, sections 1.4-1.5",
                MIT_CHAPTERS["1"],
                "Distinguish truth of one formula from joint consistency",
            ),
            reading(
                "dm1-w02-sat-read-forallx-semantics",
                "Semantic concepts for truth-functional logic",
                "forallx-calgary",
                "Chapter 12, sections 12.1-12.6",
                f"{FORALLX_HTML}/Ch12.html",
                "Organize tautology, contradiction, equivalence, and validity",
            ),
        ],
        "exercises": [
            exercise(
                "dm1-w02-sat-ex-mit-equivalence",
                "Truth-table equivalence checks",
                "mit-6-042j-f10",
                "Problem Set 1, Problem 2(a)-(b)",
                MIT_ASSIGNMENTS["1"],
                "Prove one equivalence and disprove another by truth table",
            ),
            exercise(
                "dm1-w02-sat-ex-forallx-consistency",
                "Joint satisfiability and equivalence",
                "forallx-calgary",
                "Chapter 12, Practice exercises B and E",
                f"{FORALLX_HTML}/Ch12.html#Sx1",
                "Test formula sets and compare semantic equivalence",
            ),
        ],
        "recommended": [
            recommended(
                "dm1-w02-sat-rec-forallx-feedback",
                "Check semantic-concept solutions",
                "forallx-calgary",
                f"{FORALLX_HTML}/A12.html",
                "Compare classifications and counterexamples after practice",
            ),
        ],
    },
    "dm1-w03-predicates-and-quantifiers": {
        "readings": [
            reading(
                "dm1-w03-read-mit-quantifiers",
                "Predicates and quantifier notation",
                "mit-6-042j-f10",
                "Chapter 1, sections 1.3.1-1.3.4",
                MIT_CHAPTERS["1"],
                "Move from finite truth tables to quantified statements",
            ),
            reading(
                "dm1-w03-read-forallx-one-quantifier",
                "Sentences with one quantifier",
                "forallx-calgary",
                "Chapter 24, sections 24.1-24.6",
                f"{FORALLX_HTML}/Ch24.html",
                "Learn precise symbolization for universal and existential claims",
            ),
        ],
        "exercises": [
            exercise(
                "dm1-w03-ex-mit-translation",
                "Translate English into predicate logic",
                "mit-6-042j-f10",
                "Problem Set 1, Problem 1(a)-(d)",
                MIT_ASSIGNMENTS["1"],
                "Choose predicates, domains, and quantifiers for course rules",
            ),
            exercise(
                "dm1-w03-ex-forallx-syllogisms",
                "Quantifier symbolization drills",
                "forallx-calgary",
                "Chapter 24, Practice exercises A-B",
                f"{FORALLX_HTML}/Ch24.html#Sx1",
                "Symbolize quantified syllogisms and safe combinations",
            ),
        ],
        "recommended": [
            recommended(
                "dm1-w03-rec-forallx-quantifier-feedback",
                "Review selected one-quantifier solutions",
                "forallx-calgary",
                f"{FORALLX_HTML}/A24.html",
                "Use official worked solutions to diagnose translation errors",
            ),
        ],
    },
    "dm1-w03-predicate-equivalence-and-translation": {
        "readings": [
            reading(
                "dm1-w03-neg-read-mit-negation",
                "Negating quantified statements",
                "mit-6-042j-f10",
                "Chapter 1, section 1.3.8",
                MIT_CHAPTERS["1"],
                "Derive the dual-quantifier negation rules",
            ),
            reading(
                "dm1-w03-neg-read-forallx-conversion",
                "Conversion of quantifiers",
                "forallx-calgary",
                "Chapter 38, sections 38.1-38.3",
                f"{FORALLX_HTML}/Ch38.html",
                "Connect quantifier movement with formal derivations",
            ),
        ],
        "exercises": [
            exercise(
                "dm1-w03-neg-ex-levin-negations",
                "Simplify negated quantified formulas",
                "levin-dmoi4",
                "Section 1.3, Additional Exercises 15-17",
                f"{LEVIN_DMOI4}/sec_logic-rules.html#exercises-logic-rules",
                "Push negations inward while preserving meaning",
            ),
            exercise(
                "dm1-w03-neg-ex-forallx-conversion",
                "Quantifier conversion derivations",
                "forallx-calgary",
                "Chapter 38, Practice exercises B-C",
                f"{FORALLX_HTML}/Ch38.html#Sx1",
                "Prove interderivability instead of relying on intuition",
            ),
        ],
        "recommended": [
            recommended(
                "dm1-w03-neg-rec-forallx-feedback",
                "Compare quantifier-conversion proofs",
                "forallx-calgary",
                f"{FORALLX_HTML}/A38.html",
                "Check the justification for each quantifier step",
            ),
        ],
    },
    "dm1-w04-nested-quantifiers": {
        "readings": [
            reading(
                "dm1-w04-read-mit-quantifier-order",
                "Mixing and ordering quantifiers",
                "mit-6-042j-f10",
                "Chapter 1, sections 1.3.5-1.3.7",
                MIT_CHAPTERS["1"],
                "See why changing quantifier order can change truth",
            ),
            reading(
                "dm1-w04-read-forallx-generality",
                "Multiple generality",
                "forallx-calgary",
                "Chapter 25, sections 25.1-25.5",
                f"{FORALLX_HTML}/Ch25.html",
                "Translate nested relations with explicit variable scope",
            ),
        ],
        "exercises": [
            exercise(
                "dm1-w04-ex-mit-cabal",
                "Deduce membership from nested quantifiers",
                "mit-6-042j-f10",
                "Recitation 1, Problem 1",
                MIT_RECITATIONS["1"],
                "Combine translation with logical deduction in a team puzzle",
            ),
            exercise(
                "dm1-w04-ex-forallx-generality",
                "Nested-quantifier translation",
                "forallx-calgary",
                "Chapter 25, Practice exercises A-B",
                f"{FORALLX_HTML}/Ch25.html#Sx1",
                "Practice scope-sensitive translations of relational predicates",
            ),
        ],
        "recommended": [
            recommended(
                "dm1-w04-rec-forallx-feedback",
                "Review multiple-generality solutions",
                "forallx-calgary",
                f"{FORALLX_HTML}/A25.html",
                "Compare variable choices and quantifier scope after practice",
            ),
        ],
    },
    "dm1-w05-rules-of-inference": {
        "readings": [
            reading(
                "dm1-w05-read-mit-deductions",
                "Logical deductions and sound inference",
                "mit-6-042j-f10",
                "Chapter 2, sections 2.1-2.1.2",
                MIT_CHAPTERS["2"],
                "Understand premises, conclusions, and soundness",
            ),
            reading(
                "dm1-w05-read-forallx-basic-rules",
                "Basic rules for truth-functional logic",
                "forallx-calgary",
                "Chapter 17, sections 17.1-17.4",
                f"{FORALLX_HTML}/Ch17.html",
                "Learn introduction and elimination rules with subproofs",
            ),
        ],
        "exercises": [
            exercise(
                "dm1-w05-ex-levin-deductions",
                "Validate and extend deduction rules",
                "levin-dmoi4",
                "Section 1.3, Additional Exercises 10 and 12",
                f"{LEVIN_DMOI4}/sec_logic-rules.html#exercises-logic-rules",
                "Test whether conclusions follow from stated premises",
            ),
            exercise(
                "dm1-w05-ex-forallx-proofs",
                "Construct and audit natural-deduction proofs",
                "forallx-calgary",
                "Chapter 17, Practice exercises A-C",
                f"{FORALLX_HTML}/Ch17.html#Sx1",
                "Repair incomplete proofs and cite each inference rule",
            ),
        ],
        "recommended": [
            recommended(
                "dm1-w05-rec-forallx-rule-feedback",
                "Check basic-rule proof solutions",
                "forallx-calgary",
                f"{FORALLX_HTML}/A17.html",
                "Compare line-by-line rule citations with official solutions",
            ),
        ],
    },
    "dm1-w06-direct-and-indirect-proofs": {
        "readings": [
            reading(
                "dm1-w06-read-mit-proof-patterns",
                "Implication, contrapositive, and contradiction proofs",
                "mit-6-042j-f10",
                "Chapter 2, sections 2.3-2.5",
                MIT_CHAPTERS["2"],
                "Choose a proof pattern from the logical form of the claim",
            ),
            reading(
                "dm1-w06-read-levin-proof-styles",
                "Direct, contrapositive, and contradiction proofs",
                "levin-dmoi4",
                "Section 1.4, Direct Proof through Proof by Contradiction",
                f"{LEVIN_DMOI4}/sec_logic-proofs.html",
                "Compare worked examples of the three core proof styles",
            ),
        ],
        "exercises": [
            exercise(
                "dm1-w06-ex-mit-proof-methods",
                "Contrapositive and case-based biconditional proofs",
                "mit-6-042j-f10",
                "Problem Set 1, Problems 5-6",
                MIT_ASSIGNMENTS["1"],
                "Write complete proofs with explicit method choices",
            ),
            exercise(
                "dm1-w06-ex-levin-proofs",
                "Irrationality and parity proofs",
                "levin-dmoi4",
                "Section 1.4, Additional Exercises 7, 9, and 10",
                f"{LEVIN_DMOI4}/sec_logic-proofs.html#exercises_logic-proofs",
                "Practice contradiction and direct reasoning on number claims",
            ),
        ],
        "recommended": [
            recommended(
                "dm1-w06-rec-mit-proof-structure",
                "Watch a direct proof take shape",
                "mit-6-042j-f10",
                MIT_LECTURES["1"],
                "Focus on how assumptions are opened and the conclusion is reached",
            ),
        ],
    },
    "dm1-w07-proof-strategies": {
        "readings": [
            reading(
                "dm1-w07-read-mit-strategy-patterns",
                "Cases, biconditionals, and good proof practice",
                "mit-6-042j-f10",
                "Chapter 2, sections 2.2, 2.4, and 2.7",
                MIT_CHAPTERS["2"],
                "Select exhaustive cases and justify both directions of an iff",
            ),
            reading(
                "dm1-w07-read-levin-strategy-summary",
                "Summary of proof styles",
                "levin-dmoi4",
                "Section 1.4, Summary of Proof Styles",
                f"{LEVIN_DMOI4}/sec_logic-proofs.html#subsec-summary-of-proof-styles",
                "Use a compact checklist when planning a proof",
            ),
        ],
        "exercises": [
            exercise(
                "dm1-w07-ex-mit-case-proof",
                "Prove a biconditional by exhaustive cases",
                "mit-6-042j-f10",
                "Problem Set 1, Problem 6",
                MIT_ASSIGNMENTS["1"],
                "Organize parity cases and prove both implications",
            ),
            exercise(
                "dm1-w07-ex-levin-proof-audit",
                "Case reasoning and faulty-proof detection",
                "levin-dmoi4",
                "Section 1.4, Additional Exercises 16-17",
                f"{LEVIN_DMOI4}/sec_logic-proofs.html#exercises_logic-proofs",
                "Find a valid strategy and locate an invalid step",
            ),
        ],
        "recommended": [
            recommended(
                "dm1-w07-rec-mit-strategy-model",
                "Compare proof strategies with an instructor model",
                "mit-6-042j-f10",
                MIT_LECTURES["1"],
                "Focus on why each case or contradiction is introduced",
            ),
        ],
    },
    "dm1-w09-sets": {
        "readings": [
            reading(
                "dm1-w09-read-olp-set-operations",
                "Extensionality, unions, and intersections",
                "open-logic-sfr",
                "Sets, sections Extensionality and Unions and Intersections",
                OLP_SETS,
                "Ground set operations in membership-based definitions",
            ),
            reading(
                "dm1-w09-read-levin-sets",
                "Set notation, operations, and Venn diagrams",
                "levin-dmoi4",
                "Section 5.1, Notation through Venn Diagrams",
                f"{LEVIN_DMOI4}/sec_structures-sets.html",
                "Connect symbolic operations with visual region models",
            ),
        ],
        "exercises": [
            exercise(
                "dm1-w09-ex-olp-set-proofs",
                "Prove elementary set identities",
                "open-logic-sfr",
                "Sets, Problems set.4-set.7",
                OLP_SETS,
                "Use subset arguments rather than informal intuition",
            ),
            exercise(
                "dm1-w09-ex-levin-set-operations",
                "Compute and construct set operations",
                "levin-dmoi4",
                "Section 5.1, Exercises 8-11",
                f"{LEVIN_DMOI4}/sec_structures-sets.html#exercises_intro-sets",
                "Practice intersections, differences, and inverse construction",
            ),
        ],
        "recommended": [
            recommended(
                "dm1-w09-rec-mit-set-proofs",
                "Extend computation to proofs about sets",
                "mit-6-042j-f10",
                MIT_CHAPTERS["2"],
                "Read Chapter 2, section 2.6 to learn mutual-inclusion proofs",
            ),
        ],
    },
    "dm1-w10-sets-continued": {
        "readings": [
            reading(
                "dm1-w10-set-cont-read-olp-products",
                "Subsets, power sets, and Cartesian products",
                "open-logic-sfr",
                "Sets, sections Subsets and Power Sets and Pairs, Tuples, Cartesian Products",
                OLP_SETS,
                "Develop precise notation for families of sets and ordered pairs",
            ),
            reading(
                "dm1-w10-set-cont-read-levin-set-proofs",
                "Proofs about sets",
                "levin-dmoi4",
                "Section 1.5, Proofs about Sets",
                f"{LEVIN_DMOI4}/sec_logic-structures.html#sec_logic-structures-4",
                "Apply earlier proof methods to set identities",
            ),
        ],
        "exercises": [
            exercise(
                "dm1-w10-set-cont-ex-olp-power-sets",
                "Power-set cardinality and products",
                "open-logic-sfr",
                "Sets, Problems set.2-set.3",
                OLP_SETS,
                "Move from listing subsets to a general cardinality proof",
            ),
            exercise(
                "dm1-w10-set-cont-ex-levin-set-proofs",
                "Prove subset and set-operation claims",
                "levin-dmoi4",
                "Section 1.5, Additional Exercises 1-6",
                f"{LEVIN_DMOI4}/sec_logic-structures.html#exercises-logic-structures",
                "Write element-wise proofs for set inclusions and equalities",
            ),
        ],
        "recommended": [
            recommended(
                "dm1-w10-set-cont-rec-russell",
                "Explore the boundary of naive set comprehension",
                "open-logic-sfr",
                OLP_RUSSELLS_PARADOX,
                "Use Russell's paradox to understand why set formation needs care",
            ),
        ],
    },
    "dm1-w10-relations-and-functions": {
        "readings": [
            reading(
                "dm1-w10-rel-read-mit-relations",
                "Binary relations and equivalence relations",
                "mit-6-042j-f10",
                "Chapter 7, sections 7.1-7.4",
                MIT_CHAPTERS["7"],
                "Represent relations as sets, graphs, and partitions",
            ),
            reading(
                "dm1-w10-rel-read-levin-functions",
                "Functions, injections, surjections, and images",
                "levin-dmoi4",
                "Section 5.2, Describing Functions through Image and Inverse Image",
                f"{LEVIN_DMOI4}/sec_structures-functions.html",
                "Classify functions and reason about images and preimages",
            ),
        ],
        "exercises": [
            exercise(
                "dm1-w10-rel-ex-mit-equivalence",
                "Equivalence classes and relation properties",
                "mit-6-042j-f10",
                "Recitation 11, Problems 1-2",
                MIT_RECITATIONS["11"],
                "Identify classes and test reflexivity, symmetry, and transitivity",
            ),
            exercise(
                "dm1-w10-rel-ex-levin-functions",
                "Classify finite functions",
                "levin-dmoi4",
                "Section 5.2, Exercises 2-6",
                f"{LEVIN_DMOI4}/sec_structures-functions.html#exercises_intro-functions",
                "Distinguish injective, surjective, and bijective mappings",
            ),
        ],
        "recommended": [
            recommended(
                "dm1-w10-rel-rec-mit-lecture",
                "Watch relations become partial orders and schedules",
                "mit-6-042j-f10",
                MIT_LECTURES["11"],
                "See relation properties used in a concrete scheduling model",
            ),
        ],
    },
    "dm1-w10-sequences-and-summations": {
        "readings": [
            reading(
                "dm1-w10-seq-read-mit-sums",
                "Geometric sums, power sums, and approximation",
                "mit-6-042j-f10",
                "Chapter 9, sections 9.1-9.3",
                MIT_CHAPTERS["9"],
                "Derive closed forms and bounds for finite sums",
            ),
            reading(
                "dm1-w10-seq-read-mit-recurrences",
                "Recurrence models and linear solution methods",
                "mit-6-042j-f10",
                "Chapter 10, sections 10.1-10.3",
                MIT_CHAPTERS["10"],
                "Translate recursive processes into solvable recurrences",
            ),
            reading(
                "dm1-w10-seq-read-levin-descriptions",
                "Describing sequences and partial sums",
                "levin-dmoi4",
                "Section 4.1, Sequences and Formulas through Partial Sums and Differences",
                f"{LEVIN_DMOI4}/sec_seq_intro.html",
                "Move fluently between recursive and closed-form descriptions",
            ),
        ],
        "exercises": [
            exercise(
                "dm1-w10-seq-ex-mit-double-sums",
                "Evaluate and reorder double sums",
                "mit-6-042j-f10",
                "Recitation 12, Problem 2",
                MIT_RECITATIONS["12"],
                "Practice nested summation and order exchange",
            ),
            exercise(
                "dm1-w10-seq-ex-mit-linear-recurrences",
                "Solve homogeneous linear recurrences",
                "mit-6-042j-f10",
                "Recitation 14, Appendix Linear Recurrences, Problems 1-2",
                MIT_RECITATIONS["14"],
                "Find closed forms including a repeated characteristic root",
            ),
        ],
        "recommended": [
            recommended(
                "dm1-w10-seq-rec-mit-recurrence-feedback",
                "Compare recurrence solutions with worked answers",
                "mit-6-042j-f10",
                MIT_RECITATIONS["14-solutions"],
                "Check characteristic roots and initial-condition handling",
            ),
        ],
    },
    "dm1-w11-countability": {
        "readings": [
            reading(
                "dm1-w11-count-read-mit-infinite-sets",
                "Countable and uncountable infinite sets",
                "mit-6-042j-f10",
                "Chapter 13, sections 13.1-13.3",
                MIT_CHAPTERS["13"],
                "Use injections, surjections, and diagonal arguments",
            ),
            reading(
                "dm1-w11-count-read-olp-enumerations",
                "Enumerations, zig-zag, and non-enumerability",
                "open-logic-sfr",
                "The Size of Sets, sections 2, 3, and 6",
                OLP_SIZE_OF_SETS,
                "Construct explicit enumerations and diagonal counterexamples",
            ),
        ],
        "exercises": [
            exercise(
                "dm1-w11-count-ex-olp-enumerations",
                "Construct enumerations and pairing arguments",
                "open-logic-sfr",
                "The Size of Sets, Problems siz.6-siz.10",
                OLP_SIZE_OF_SETS,
                "Prove enumerability through explicit functions and codes",
            ),
            exercise(
                "dm1-w11-count-ex-olp-diagonal",
                "Non-enumerability by diagonalization",
                "open-logic-sfr",
                "The Size of Sets, Problems siz.17-siz.18",
                OLP_SIZE_OF_SETS,
                "Apply Cantor's diagonal method to power sets and function spaces",
            ),
        ],
        "recommended": [
            recommended(
                "dm1-w11-count-rec-hilberts-hotel",
                "Build intuition with Hilbert's hotel",
                "open-logic-sfr",
                OLP_HILBERTS_HOTEL,
                "Use a hotel model to visualize surprising infinite-set bijections",
            ),
        ],
    },
    "dm1-w11-mathematical-induction": {
        "readings": [
            reading(
                "dm1-w11-ind-read-mit-induction",
                "Well ordering and ordinary induction",
                "mit-6-042j-f10",
                "Chapter 3, sections 3.1-3.2",
                MIT_CHAPTERS["3"],
                "Learn the base case, induction hypothesis, and inductive step",
            ),
            reading(
                "dm1-w11-ind-read-levin-induction",
                "Proof by induction",
                "levin-dmoi4",
                "Section 4.5, Recursive Reasoning through Examples",
                f"{LEVIN_DMOI4}/sec_seq-induction.html",
                "Compare recursive reasoning with formal induction writeups",
            ),
        ],
        "exercises": [
            exercise(
                "dm1-w11-ind-ex-mit-recitation",
                "Well-ordering and induction proofs",
                "mit-6-042j-f10",
                "Recitation 2, Problems 1-2",
                MIT_RECITATIONS["2"],
                "Prove a geometric identity and reason through changing states",
            ),
            exercise(
                "dm1-w11-ind-ex-levin-identities",
                "Induction on sums, divisibility, and inequalities",
                "levin-dmoi4",
                "Section 4.5, Additional Exercises 2-6",
                f"{LEVIN_DMOI4}/sec_seq-induction.html#exercises_seq-induction",
                "Write complete induction proofs for several claim types",
            ),
        ],
        "recommended": [
            recommended(
                "dm1-w11-ind-rec-mit-lecture",
                "Watch an induction lecture",
                "mit-6-042j-f10",
                MIT_LECTURES["2"],
                "See the instructor motivate and structure the inductive step",
            ),
        ],
    },
    "dm1-w12-induction-continuation-and-strong-induction": {
        "readings": [
            reading(
                "dm1-w12-strong-read-mit-strong",
                "Strong and structural induction",
                "mit-6-042j-f10",
                "Chapter 3, sections 3.2.7 and 3.4-3.5",
                MIT_CHAPTERS["3"],
                "Choose strong induction and extend it to recursive data types",
            ),
            reading(
                "dm1-w12-strong-read-levin-strong",
                "Strong induction and divide-and-conquer",
                "levin-dmoi4",
                "Section 4.6, Divide and Conquer",
                f"{LEVIN_DMOI4}/sec_seq-strong-induction.html",
                "Use all earlier cases when one predecessor is insufficient",
            ),
        ],
        "exercises": [
            exercise(
                "dm1-w12-strong-ex-mit-invariants",
                "Invariant and strengthened-hypothesis proofs",
                "mit-6-042j-f10",
                "Problem Set 2, Problems 3 and 7",
                MIT_ASSIGNMENTS["2"],
                "Preserve a state property and formulate a stronger induction claim",
            ),
            exercise(
                "dm1-w12-strong-ex-levin-strong",
                "Strong-induction representation proofs",
                "levin-dmoi4",
                "Section 4.6, Additional Exercises 1-4",
                f"{LEVIN_DMOI4}/sec_seq-strong-induction.html#exercises_seq-strong-induction",
                "Prove existence claims using binary and Fibonacci representations",
            ),
        ],
        "recommended": [
            recommended(
                "dm1-w12-strong-rec-mit-lecture",
                "Watch a strong-induction lecture",
                "mit-6-042j-f10",
                MIT_LECTURES["3"],
                "Compare strong induction with ordinary induction on concrete claims",
            ),
        ],
    },
    "dm1-w13-basic-counting-rules": {
        "readings": [
            reading(
                "dm1-w13-count-read-mit-rules",
                "Bijection, product, sum, and generalized product rules",
                "mit-6-042j-f10",
                "Chapter 11, sections 11.1-11.3",
                MIT_CHAPTERS["11"],
                "Count by finding a simpler set with the same size",
            ),
            reading(
                "dm1-w13-count-read-levin-outcomes",
                "The sum and product principles",
                "levin-dmoi4",
                "Section 3.2, The Sum and Product Principles through Combining Principles",
                f"{LEVIN_DMOI4}/sec_counting-combine-outcomes.html",
                "Model independent and disjoint choices explicitly",
            ),
        ],
        "exercises": [
            exercise(
                "dm1-w13-count-ex-mit-applications",
                "Password and graph-counting applications",
                "mit-6-042j-f10",
                "Problem Set 9, Problems 2 and 3(d)-(g)",
                MIT_ASSIGNMENTS["9"],
                "Apply product and subset rules to constrained objects",
            ),
            exercise(
                "dm1-w13-count-ex-levin-principles",
                "Sum and multiplicative principle drills",
                "levin-dmoi4",
                "Section 3.2, Additional Exercises 1-2",
                f"{LEVIN_DMOI4}/sec_counting-combine-outcomes.html#exercises_counting-combine-outcomes",
                "Explain each count through outcomes and factorization",
            ),
        ],
        "recommended": [
            recommended(
                "dm1-w13-count-rec-mit-lecture",
                "Watch Counting Rules I",
                "mit-6-042j-f10",
                MIT_LECTURES["16"],
                "See bijection and product reasoning developed in lectures",
            ),
        ],
    },
    "dm1-w13-pigeonhole-principle": {
        "readings": [
            reading(
                "dm1-w13-php-read-mit-principle",
                "The pigeonhole principle and examples",
                "mit-6-042j-f10",
                "Chapter 11, section 11.10",
                MIT_CHAPTERS["11"],
                "Learn the mapping formulation and its standard applications",
            ),
            reading(
                "dm1-w13-php-read-mit-generalized",
                "Generalized pigeonhole rule",
                "mit-6-042j-f10",
                "Recitation 15, Appendix Basic Counting Notions, Rule 2",
                MIT_RECITATIONS["15"],
                "Extend the basic principle to a guaranteed multiplicity",
            ),
        ],
        "exercises": [
            exercise(
                "dm1-w13-php-ex-mit-recitation",
                "Identify pigeons and pigeonholes",
                "mit-6-042j-f10",
                "Recitation 15, Problem 2, Questions 1-3",
                MIT_RECITATIONS["15"],
                "Justify collisions in birthdays, digit sums, and residues",
            ),
            exercise(
                "dm1-w13-php-ex-mit-assignment",
                "Pigeonhole proofs with number and graph structure",
                "mit-6-042j-f10",
                "Problem Set 9, Problem 1(a)-(b)",
                MIT_ASSIGNMENTS["9"],
                "Construct the right partition or degree classes for each claim",
            ),
        ],
        "recommended": [
            recommended(
                "dm1-w13-php-rec-mit-feedback",
                "Compare pigeonhole arguments with worked solutions",
                "mit-6-042j-f10",
                MIT_RECITATIONS["15-solutions"],
                "Check the choice of pigeons, holes, and assignment map",
            ),
        ],
    },
    "dm1-w14-permutations-and-combinations": {
        "readings": [
            reading(
                "dm1-w14-perm-read-mit-counting",
                "Permutations, division, subsets, and repetition",
                "mit-6-042j-f10",
                "Chapter 11, sections 11.3.3-11.6",
                MIT_CHAPTERS["11"],
                "Distinguish ordered selections, unordered selections, and repetition",
            ),
            reading(
                "dm1-w14-perm-read-levin-combperm",
                "Combinations, permutations, and the quotient principle",
                "levin-dmoi4",
                "Section 3.4, Counting Sequences through The Quotient Principle",
                f"{LEVIN_DMOI4}/sec_counting-combperm.html",
                "Derive factorial formulas from counting principles",
            ),
        ],
        "exercises": [
            exercise(
                "dm1-w14-perm-ex-mit-bookkeeper",
                "Repeated-letter arrangements and selection counts",
                "mit-6-042j-f10",
                "Recitation 15, Problem 1 and Problem 3, Questions 1-3",
                MIT_RECITATIONS["15"],
                "Use division and bijections to handle repeated objects",
            ),
            exercise(
                "dm1-w14-perm-ex-levin-formulas",
                "Explain permutation and combination formulas",
                "levin-dmoi4",
                "Section 3.4, Additional Exercises 1-2",
                f"{LEVIN_DMOI4}/sec_counting-combperm.html#exercises_counting-combperm",
                "Justify formulas through geometric and chip-selection models",
            ),
        ],
        "recommended": [
            recommended(
                "dm1-w14-perm-rec-mit-lecture",
                "Watch Counting Rules II",
                "mit-6-042j-f10",
                MIT_LECTURES["17"],
                "See ordered and unordered counts introduced through mappings",
            ),
        ],
    },
    "dm1-w15-combinatorial-variants-and-binomial-coefficients": {
        "readings": [
            reading(
                "dm1-w15-binom-read-mit-variants",
                "Division, multisets, and the binomial theorem",
                "mit-6-042j-f10",
                "Chapter 11, sections 11.4-11.6 and 11.9",
                MIT_CHAPTERS["11"],
                "Connect repeated-object counts with binomial identities",
            ),
            reading(
                "dm1-w15-binom-read-levin-multisets",
                "Counting multisets",
                "levin-dmoi4",
                "Section 3.5, Have Some Cookies through Representing Multisets with Bit Strings",
                f"{LEVIN_DMOI4}/sec_counting-multisets.html",
                "Use stars-and-bars models for indistinguishable objects",
            ),
            reading(
                "dm1-w15-binom-read-levin-pascal-proofs",
                "Patterns and proofs in Pascal's triangle",
                "levin-dmoi4",
                "Section 3.6, Patterns in Pascal's Triangle through More Proofs",
                f"{LEVIN_DMOI4}/sec_comb-proofs.html",
                "Interpret binomial coefficients through double counting",
            ),
        ],
        "exercises": [
            exercise(
                "dm1-w15-binom-ex-mit-combinatorial-proofs",
                "Double counting and combinatorial identities",
                "mit-6-042j-f10",
                "Recitation 16, Problems 2-4",
                MIT_RECITATIONS["16"],
                "Count one set in two ways and prove a binomial identity",
            ),
            exercise(
                "dm1-w15-binom-ex-levin-multisets",
                "Stars-and-bars multiset problems",
                "levin-dmoi4",
                "Section 3.5, Additional Exercises 1-3",
                f"{LEVIN_DMOI4}/sec_counting-multisets.html#exercises_multisets",
                "Translate several variants into the same bijection model",
            ),
        ],
        "recommended": [
            recommended(
                "dm1-w15-binom-rec-mit-feedback",
                "Review worked combinatorial proofs",
                "mit-6-042j-f10",
                MIT_RECITATIONS["16-solutions"],
                "Compare two-count arguments and identity proofs after practice",
            ),
        ],
    },
}


def validate_study_content() -> None:
    """Check complete public coverage, stable IDs, and resolvable HTTPS links."""
    topic_ids = {
        f"dm1-w{week:02d}-{slug}"
        for week, slug, _, _, _ in WEEK_META
    }
    if set(STUDY_BY_TOPIC) != topic_ids:
        raise ValueError("Study mappings do not match the curated topic inventory")

    bibliography = {entry["id"]: entry for entry in BIBLIOGRAPHY}
    if len(bibliography) != len(BIBLIOGRAPHY):
        raise ValueError("bibliography ids are not unique")
    if sum(entry["publication_ready"] for entry in BIBLIOGRAPHY) < 3:
        raise ValueError("at least three bibliography entries must be public")

    seen_ids: set[str] = set()
    minimums = {"readings": 2, "exercises": 2, "recommended": 1}
    for topic_id, study in STUDY_BY_TOPIC.items():
        for section, minimum in minimums.items():
            items = study.get(section, [])
            if len(items) < minimum:
                raise ValueError(f"{topic_id} has too few {section}")
            for item in items:
                item_id = item["id"]
                if not item_id.startswith("dm1-"):
                    raise ValueError(f"{item_id} is not scoped to dm1")
                if item_id in seen_ids:
                    raise ValueError(f"duplicate study item id: {item_id}")
                seen_ids.add(item_id)
                if item["publication_ready"] is not True:
                    raise ValueError(f"{item_id} is not publication ready")
                source = bibliography.get(item["bibliography_id"])
                if source is None or source["publication_ready"] is not True:
                    raise ValueError(f"{item_id} has no public bibliography source")
                url = item.get("url") or source.get("url")
                parsed = urlsplit(url or "")
                if parsed.scheme != "https" or not parsed.hostname:
                    raise ValueError(f"{item_id} has no direct public HTTPS URL")
                if section in {"readings", "exercises"} and not item["locator"]:
                    raise ValueError(f"{item_id} has no locator")
                if section == "recommended" and not item["note"]:
                    raise ValueError(f"{item_id} has no distinct learning purpose")


def material_titles() -> dict[str, str]:
    """Return stable opaque keys with their sanitized English titles."""
    keys = [key for key, _, _ in SLIDE_MATERIALS]
    if len(keys) != len(set(keys)):
        raise ValueError("slide material keys are not unique")
    return {key: title for key, title, _ in SLIDE_MATERIALS}


def material_page_counts() -> dict[str, int]:
    """Return verified page counts under the same stable keys as the titles."""
    return {key: pages for key, _, pages in SLIDE_MATERIALS}


def practice_titles() -> dict[str, str]:
    """Return stable opaque practice keys with sanitized English titles."""
    return {
        f"practice:md1-{index:03d}": title
        for index, title in enumerate(PRACTICE_TITLES, start=1)
    }


def validate_practice_keys(titles: dict[str, str]) -> None:
    """Check complete practice coverage, unique assignment, and topic keys."""
    topic_ids = {
        f"dm1-w{week:02d}-{slug}"
        for week, slug, _, _, _ in WEEK_META
    }
    unknown_topics = set(PRACTICE_KEYS_BY_TOPIC) - topic_ids
    if unknown_topics:
        raise ValueError("a practice material is assigned to an unknown topic")
    assigned = [
        key
        for keys in PRACTICE_KEYS_BY_TOPIC.values()
        for key in keys
    ]
    if len(assigned) != len(set(assigned)):
        raise ValueError("a practice material is assigned more than once")
    if len(UNASSIGNED_PRACTICE_KEYS) != len(set(UNASSIGNED_PRACTICE_KEYS)):
        raise ValueError("an unassigned practice material is listed more than once")
    if set(assigned) & set(UNASSIGNED_PRACTICE_KEYS):
        raise ValueError("assigned and unassigned practice materials overlap")
    if set(assigned) | set(UNASSIGNED_PRACTICE_KEYS) != set(titles):
        raise ValueError("practice material coverage does not match the curated inventory")


def validate_material_keys(
    titles: dict[str, str],
    page_counts: dict[str, int],
) -> None:
    """Check complete coverage, unique assignment, and verified page bounds."""
    if set(titles) != set(page_counts):
        raise ValueError("slide page counts do not match the material keys")
    if any(
        isinstance(pages, bool) or not isinstance(pages, int) or pages < 1
        for pages in page_counts.values()
    ):
        raise ValueError("slide page counts must be positive integers")
    assigned: list[str] = []
    for _, _, _, _, slide_keys in WEEK_META:
        assigned.extend(slide_keys)
    if len(assigned) != len(set(assigned)):
        raise ValueError("a slide material is assigned more than once")
    if len(UNASSIGNED_SLIDE_KEYS) != len(set(UNASSIGNED_SLIDE_KEYS)):
        raise ValueError("an unassigned slide material is listed more than once")
    if set(assigned) & set(UNASSIGNED_SLIDE_KEYS):
        raise ValueError("assigned and unassigned slide materials overlap")
    if set(assigned) | set(UNASSIGNED_SLIDE_KEYS) != set(titles):
        raise ValueError("slide material coverage does not match the curated inventory")


def validate_learning_links() -> None:
    """Check unique, forward-week links with one complete graph root."""
    weeks = {
        f"dm1-w{week:02d}-{slug}": week
        for week, slug, _, _, _ in WEEK_META
    }
    if len(PREREQUISITE_LINKS) != len(set(PREREQUISITE_LINKS)):
        raise ValueError("a learning progression link is listed more than once")

    incoming: dict[str, list[str]] = {topic_id: [] for topic_id in weeks}
    for source, target in PREREQUISITE_LINKS:
        if source not in weeks or target not in weeks:
            raise ValueError("a learning progression link references an unknown topic")
        if weeks[source] >= weeks[target]:
            raise ValueError("learning progression links must move to a later week")
        incoming[target].append(source)

    roots = [topic_id for topic_id, sources in incoming.items() if not sources]
    if roots != [next(iter(weeks))]:
        raise ValueError("every non-root topic must have an incoming learning link")


def build() -> dict:
    """Return the complete draft dataset."""
    titles = material_titles()
    page_counts = material_page_counts()
    practice_titles_by_key = practice_titles()
    validate_material_keys(titles, page_counts)
    validate_practice_keys(practice_titles_by_key)
    validate_learning_links()
    validate_study_content()
    prerequisites = {
        f"dm1-w{week:02d}-{slug}": []
        for week, slug, _, _, _ in WEEK_META
    }
    for source, target in PREREQUISITE_LINKS:
        prerequisites[target].append(source)

    nodes = []
    for week, slug, sub_cpmk, title, slide_keys in WEEK_META:
        topic_id = f"dm1-w{week:02d}-{slug}"
        practice_keys = PRACTICE_KEYS_BY_TOPIC.get(topic_id, ())
        material_keys = [*slide_keys, *practice_keys]
        if slide_keys and practice_keys:
            location_label = "Discrete Mathematics 1 / Slides and Practice"
        elif slide_keys:
            location_label = "Discrete Mathematics 1 / Slides"
        elif practice_keys:
            location_label = "Discrete Mathematics 1 / Practice"
        else:
            location_label = None
        nodes.append(
            {
                "id": topic_id,
                "week": week,
                "sub_cpmk": sub_cpmk,
                "title": title,
                "prerequisites": prerequisites[topic_id],
                "reference": {
                    "availability": "present" if material_keys else "none",
                    "audit_status": "Not Audited",
                    "slide_file_titles": [titles[key] for key in slide_keys],
                    # Each complete deck is assigned to its curated topic.
                    "slide_numbers_by_key": {
                        key: list(range(1, page_counts[key] + 1))
                        for key in slide_keys
                    },
                    "lab_topic": None,
                    "location_label": location_label,
                    "question_codes": [],
                    "provenance": (
                        "Sanitized lecture plan and curriculum mapping with "
                        "local slide inventory, verified page bounds, and "
                        "current practice metadata"
                    ),
                    "publication_ready": False,
                    "material_keys": material_keys,
                    "supporting_materials": [
                        {
                            "key": key,
                            "title": practice_titles_by_key[key],
                            "kind": "practice",
                        }
                        for key in practice_keys
                    ],
                },
                "study": {
                    "readings": STUDY_BY_TOPIC[topic_id]["readings"],
                    "exercises": STUDY_BY_TOPIC[topic_id]["exercises"],
                    "recommended": STUDY_BY_TOPIC[topic_id]["recommended"],
                    "materials": [
                        {"key": key, "publication_ready": False}
                        for key in material_keys
                    ],
                },
            }
        )

    return {
        "schema_version": "1.0",
        "course": {
            "id": "dm1",
            "code": "CSGE601010",
            "name": "Discrete Mathematics 1",
            "term": "Odd Semester 2026/2027",
            "reviewed_on": REVIEWED_ON,
            "source_scope_label": (
                "Authorized 2026/2027 lecture plan, curriculum outcomes, "
                "reviewed slide sidecars, and current practice inventory."
            ),
            "audit_status": "Not Audited",
            "publication_status": "pending_confirmation",
            "data_tier": "development_unverified",
            "bibliography": list(BIBLIOGRAPHY),
            "unassigned_materials": [
                {"key": key, "title": titles[key], "kind": "slide"}
                for key in UNASSIGNED_SLIDE_KEYS
            ]
            + [
                {
                    "key": key,
                    "title": practice_titles_by_key[key],
                    "kind": "practice",
                }
                for key in UNASSIGNED_PRACTICE_KEYS
            ],
        },
        "nodes": nodes,
        "edges": [
            {
                "from": source,
                "to": target,
                "basis": "team_proposal_illustrative",
                "audit_status": "Not Audited",
            }
            for source, target in PREREQUISITE_LINKS
        ],
    }


def main() -> None:
    dataset = build()
    write_course(OUTPUT, dataset)
    readings = sum(len(node["study"]["readings"]) for node in dataset["nodes"])
    exercises = sum(len(node["study"]["exercises"]) for node in dataset["nodes"])
    recommendations = sum(
        len(node["study"]["recommended"]) for node in dataset["nodes"]
    )
    materials = sum(len(node["study"]["materials"]) for node in dataset["nodes"])
    print(
        f"wrote {OUTPUT} with {len(dataset['nodes'])} topics, "
        f"{len(BIBLIOGRAPHY)} bibliography entries, {readings} readings, "
        f"{exercises} exercises, {recommendations} recommendations, "
        f"{materials} unpublished materials, "
        f"{len(SLIDE_MATERIALS)} slide materials, and "
        f"{len(PRACTICE_TITLES)} practice materials"
    )


if __name__ == "__main__":
    main()
