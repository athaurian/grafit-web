"""Build the Introduction to Digital Systems dataset with public Study links.

The builder reads local inventories and archive metadata without copying
protected source text into the generated dataset. Local slide, material, and
lab pointers remain unpublished because their reuse rights are unconfirmed.
Verified public Study resources are linked directly and are not reproduced.
"""

from __future__ import annotations

import csv
import json
import re
import sys
from collections import Counter
from datetime import date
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
RESEARCH = ROOT / "research"
ARCHIVE = RESEARCH / "scele" / "pengantar-sistem-digital"
FILES_CSV = RESEARCH / "inventories" / "pengantar-sistem-digital-files.csv"
COURSE_LINKS = (
    RESEARCH / "inventories" / "pengantar-sistem-digital-course-links.json"
)
SYLLABUS = ARCHIVE / "admin" / "225466-silabus-psd-2026-revised.txt"
OUTPUT = ROOT / "data" / "courses" / "psd.json"

SOURCE_SCOPE_LABEL = (
    "Local 2026/2027 syllabus, inventories, and session decks combined with "
    "legacy 2022/2023 chapter decks and mixed-term activity metadata."
)
PROVENANCE = (
    "Weekly syllabus outline mapped to local chapter decks, dated session "
    "decks, supporting PDFs, and lab activity metadata"
)

ARCHIVE_TITLES = {
    "216105": "Introduction to Digital Systems",
    "216106": "Digital Systems and Information",
    "216107": "Online Discussion Guidelines",
    "216126": "Floating-Point Numbers",
    "216151": "Combinational Logic Circuits",
    "216192": "Combinational Circuit Design",
    "216238": "Sequential Circuits",
    "216265": "Registers and Counters",
    "216282": "Registers and Register Transfers",
    "216314": "Memory Basics",
}

SESSION_TITLES = (
    "Digital Systems Introduction",
    "Binary Arithmetic",
    "Floating-Point Representation",
    "Floating-Point Arithmetic",
    "Binary Logic and Boolean Algebra",
    "Boolean Standard Forms and Optimization",
    "Karnaugh Map Manipulation",
    "Karnaugh Map Review",
    "Combinational Functional Blocks",
    "Decoders, Encoders, and Multiplexers",
    "Signed Binary Numbers",
    "Binary Adders and Subtractors",
    "Adder-Subtractor and Hierarchical Design",
    "Combinational Logic Review",
)

LAB_WEEKS_BY_SOURCE_ID = {
    "216175": 3,
    "216186": 4,
    "216200": 5,
    "216214": 6,
    "216261": 11,
    "216276": 12,
}

SUPPORTING_KEYS_BY_WEEK: dict[int, tuple[str, ...]] = {
    2: ("material:216126",),
}

WEEK_META: tuple[
    tuple[int, str, str, str, tuple[str, ...], str | None], ...
] = (
    (
        1,
        "digital-systems-and-information",
        "Sub-CPMK 1 and 2",
        "Digital Systems, Information, and Number Systems",
        (
            "slide:216105",
            "slide:216106",
            "slide:psd-session-01",
            "slide:psd-session-02",
        ),
        None,
    ),
    (
        2,
        "floating-point-numbers",
        "Sub-CPMK 2",
        "Floating-Point Numbers",
        (
            "slide:psd-session-03",
            "slide:psd-session-04",
        ),
        None,
    ),
    (
        3,
        "binary-logic-and-optimization",
        "Sub-CPMK 3, 6, 7, 8, 9, and 10",
        "Binary Logic, Boolean Algebra, and Circuit Optimization",
        (
            "slide:216151",
            "slide:psd-session-05",
            "slide:psd-session-06",
        ),
        "lab:216175",
    ),
    (
        4,
        "karnaugh-maps-and-additional-gates",
        "Sub-CPMK 3, 6, 7, 8, 9, and 10",
        "Karnaugh Maps and Additional Logic Gates",
        (
            "slide:psd-session-07",
            "slide:psd-session-08",
        ),
        "lab:216186",
    ),
    (
        5,
        "combinational-design-and-decoders",
        "Sub-CPMK 3, 6, 7, 8, 9, and 10",
        "Combinational Circuit Design and Decoders",
        (
            "slide:216192",
            "slide:psd-session-09",
            "slide:psd-session-10",
        ),
        "lab:216200",
    ),
    (
        6,
        "encoding-selection-and-arithmetic",
        "Sub-CPMK 3, 6, 7, 8, 9, and 10",
        "Encoding, Multiplexers, and Binary Arithmetic",
        (
            "slide:psd-session-11",
            "slide:psd-session-12",
        ),
        "lab:216214",
    ),
    (
        7,
        "arithmetic-functions-and-review",
        "Sub-CPMK 3, 6, 7, 8, 9, and 10",
        "Binary Adders, Subtractors, and Arithmetic Functions",
        (
            "slide:psd-session-13",
            "slide:psd-session-14",
        ),
        None,
    ),
    (
        9,
        "sequential-circuits-and-analysis",
        "Sub-CPMK 3, 4, 5, 6, 7, 8, 9, and 10",
        "Sequential Circuits, Latches, Flip-Flops, and Analysis",
        ("slide:216238",),
        None,
    ),
    (
        10,
        "sequential-analysis-and-design",
        "Sub-CPMK 3, 6, 7, 8, 9, and 10",
        "Sequential Circuit Analysis and Design",
        (),
        None,
    ),
    (
        11,
        "sequential-design-project",
        "Sub-CPMK 3, 6, 7, 8, 9, and 10",
        "Sequential Circuit Design and Project",
        (),
        "lab:216261",
    ),
    (
        12,
        "registers-and-register-transfers",
        "Sub-CPMK 3, 6, 7, 8, 9, and 10",
        "Registers and Register Transfers",
        ("slide:216282",),
        "lab:216276",
    ),
    (
        13,
        "microoperations-shift-registers-and-counters",
        "Sub-CPMK 3, 6, 7, 8, 9, and 10",
        "Microoperations, Shift Registers, and Counters",
        ("slide:216265",),
        None,
    ),
    (
        14,
        "counters-register-cells-and-buses",
        "Sub-CPMK 3, 6, 7, 8, 9, and 10",
        "Counters, Register Cells, and Bus-Based Transfers",
        (),
        None,
    ),
    (
        15,
        "memory-basics",
        "Sub-CPMK 3, 6, 7, 8, 9, and 10",
        "Memory Basics",
        ("slide:216314",),
        None,
    ),
)

VERIFIED_ON = "2026-11-30"
MIT_17 = "https://ocw.mit.edu/courses/6-004-computation-structures-spring-2017"
MIT_09 = "https://ocw.mit.edu/courses/6-004-computation-structures-spring-2009"
MIT_335 = (
    "https://ocw.mit.edu/courses/"
    "18-335j-introduction-to-numerical-methods-spring-2019"
)
MIT_S096 = (
    "https://ocw.mit.edu/courses/"
    "6-s096-effective-programming-in-c-and-c-january-iap-2014"
)
KU_4 = "https://www.ibiblio.org/kuphaldt/electricCircuits/Digital"
LOGISIM = "https://github.com/logisim-evolution/logisim-evolution"

INFO_PDF = (
    f"{MIT_17}/79ff7fa28d6aec43d3b75fb24f278463_information_worksheet.pdf"
)
COMBINATIONAL_PDF = (
    f"{MIT_17}/a6ebd5243315913900601c535cdb7a52_combinational_worksheet.pdf"
)
SEQUENTIAL_PDF = (
    f"{MIT_17}/8dee9b4a1d64daa3651f229739dcbf3a_sequential_worksheet.pdf"
)
FSM_PDF = f"{MIT_17}/927b51449d7edcb1c7c7319bb22d72a9_fsm_worksheet.pdf"
BETA_PDF = f"{MIT_17}/c69095b89507a8e9042ea8bbf5b30aff_beta_worksheet.pdf"
CACHES_PDF = f"{MIT_17}/e3780374f88b6201126fccda717635f7_caches_worksheet.pdf"
TUTOR01_PDF = (
    f"{MIT_09}/8ef531797e54260f68c2a430932d1630_MIT6_004s09_tutor01.pdf"
)
TUTOR04_PDF = (
    f"{MIT_09}/1c5bd09b163f46ce16b929a3413c4892_MIT6_004s09_tutor04.pdf"
)
TUTOR05_PDF = (
    f"{MIT_09}/3c15245967fff4902e594f0fdf4e8dff_MIT6004s09tutor05.pdf"
)
TUTOR06_PDF = (
    f"{MIT_09}/cd504466b693eab480f82376ef4b6be3_MIT6004s09tutor06.pdf"
)
TUTOR07_PDF = (
    f"{MIT_09}/6290bc1cb69781683068d6699f06ac58_MIT6004s09tutor07.pdf"
)
TUTOR15_PDF = (
    f"{MIT_09}/8373c266c9ccfe7b758981f76be247c1_MIT6_004s09_tutor15.pdf"
)
LEC05_PDF = (
    f"{MIT_09}/b06d402de9caa103a9229655280b1076_MIT6_004s09_lec05.pdf"
)
LEC14_PDF = (
    f"{MIT_09}/1b95818bb8a4cd883622cb827cf30967_MIT6_004s09_lec14.pdf"
)
LAB02_PDF = (
    f"{MIT_09}/1dcbb09e592e1dabbacea66b18ebb842_MIT6_004s09_lab02.pdf"
)
LAB03_PDF = (
    f"{MIT_09}/3c6bca5f331b2a89e120e8ca0b2c48d9_MIT6_004s09_lab03.pdf"
)
FLOAT_LECTURE_PDF = (
    f"{MIT_335}/2f313023ae3404bc217a81a31b227170_MIT18_335JS19_lec2.pdf"
)
FLOAT_MYTHS_PDF = (
    f"{MIT_335}/881299033165275f3b15ae8b172e6de8_MIT18_335JS19_lec2_supp.pdf"
)
FLOAT_C_PDF = (
    f"{MIT_S096}/3f8f2bc5d4ee804b3bce651a210a940f_MIT6_S096IAP14_Lecture2.pdf"
)
FLOAT_ASSIGNMENT_PDF = (
    f"{MIT_S096}/2512aaef17906bb47312b58fc84c19fb_MIT6_S096IAP14_ass1_p1.pdf"
)

BIBLIOGRAPHY = (
    {
        "id": "psd-mit-6-004-s17",
        "kind": "course_notes",
        "title": "MIT 6.004 Computation Structures, Spring 2017",
        "authors": ["Chris Terman"],
        "year": 2017,
        "publisher": "MIT OpenCourseWare",
        "url": f"{MIT_17}/",
        "publication_ready": True,
    },
    {
        "id": "psd-mit-6-004-s09",
        "kind": "course_notes",
        "title": "MIT 6.004 Computation Structures, Spring 2009",
        "authors": ["Steve Ward"],
        "year": 2009,
        "publisher": "MIT OpenCourseWare",
        "url": f"{MIT_09}/",
        "publication_ready": True,
    },
    {
        "id": "psd-kuphaldt-digital-circuits",
        "kind": "open_textbook",
        "title": "Lessons in Electric Circuits, Volume IV: Digital",
        "authors": ["Tony R. Kuphaldt"],
        "year": 2023,
        "publisher": "ibiblio",
        "url": f"{KU_4}/",
        "publication_ready": True,
    },
    {
        "id": "psd-mit-18-335j-s19",
        "kind": "course_notes",
        "title": "MIT 18.335J Introduction to Numerical Methods, Spring 2019",
        "authors": ["Per-Olof Persson", "Steven G. Johnson"],
        "year": 2019,
        "publisher": "MIT OpenCourseWare",
        "url": f"{MIT_335}/",
        "publication_ready": True,
    },
    {
        "id": "psd-mit-6-s096-iap14",
        "kind": "course_notes",
        "title": "MIT 6.S096 Effective Programming in C and C++, January IAP 2014",
        "authors": ["Andre Kessler"],
        "year": 2014,
        "publisher": "MIT OpenCourseWare",
        "url": f"{MIT_S096}/",
        "publication_ready": True,
    },
    {
        "id": "psd-logisim-evolution",
        "kind": "tool",
        "title": "Logisim-evolution digital logic designer and simulator",
        "authors": ["Logisim-evolution developers"],
        "publisher": "Logisim-evolution",
        "url": f"{LOGISIM}#features",
        "publication_ready": True,
    },
)


reading = partial(_reading, style="full")
exercise = partial(_exercise, style="full")


def recommended(
    item_id: str,
    title: str,
    bibliography_id: str,
    locator: str,
    url: str,
    note: str,
) -> dict:
    """Keep the PSD locator argument while omitting it from the item."""
    return _recommended(
        item_id,
        title,
        bibliography_id,
        url,
        note,
        locator=locator,
        style="full",
    )


STUDY_BY_TOPIC: dict[str, dict] = {
    "psd-w01-digital-systems-and-information": {
        "readings": [
            reading(
                "psd-w01-read-information",
                "Information and uncertainty",
                "psd-mit-6-004-s17",
                "Chapter 1, section 1, What is Information?",
                f"{MIT_17}/pages/c1/c1s1/#1",
                "Connect bits to the uncertainty resolved by a message",
            ),
            reading(
                "psd-w01-read-binary-place-value",
                "Binary place value and bit capacity",
                "psd-kuphaldt-digital-circuits",
                'Chapter 1, "Decimal versus binary numeration"',
                f"{KU_4}/DIGI_1.html#xtocid91422",
                "Practice weighted binary values and the range of an N-bit word",
            ),
            reading(
                "psd-w01-read-octal-hex",
                "Octal and hexadecimal notation",
                "psd-kuphaldt-digital-circuits",
                'Chapter 1, "Octal and hexadecimal numeration"',
                f"{KU_4}/DIGI_1.html#xtocid91423",
                "Use bit grouping to move between binary and compact notation",
            ),
        ],
        "exercises": [
            exercise(
                "psd-w01-ex-twos-complement-conversion",
                "Two's complement and hexadecimal conversion",
                "psd-mit-6-004-s17",
                "Basics of Information Worksheet, Problem 2, parts A through C",
                INFO_PDF,
                "Convert signed decimal values and decode hexadecimal bit patterns",
            ),
            exercise(
                "psd-w01-ex-information-content",
                "Measuring information content",
                "psd-mit-6-004-s09",
                "Problems for quiz 1, Problem 1, parts A through D",
                TUTOR01_PDF,
                "Compute information gained from partial clues about binary values",
            ),
        ],
        "recommended": [
            recommended(
                "psd-w01-rec-fixed-length-encodings",
                "Fixed-length Encodings video",
                "psd-mit-6-004-s17",
                "Chapter 1, topic video 1.2.5",
                f"{MIT_17}/pages/c1/c1s2/c1s2v5/",
                "Get a visual explanation of code width and random access",
            ),
        ],
    },
    "psd-w02-floating-point-numbers": {
        "readings": [
            reading(
                "psd-w02-read-c-float-layout",
                "Binary32 layout in C",
                "psd-mit-6-s096-iap14",
                "Lecture 2, Floating Point section, PDF pages 11 through 14",
                FLOAT_C_PDF,
                "Relate sign, exponent, and mantissa fields to a 32-bit object",
            ),
            reading(
                "psd-w02-read-ieee-formats",
                "Floating-point formats and IEEE single precision",
                "psd-mit-18-335j-s19",
                "Lecture 2, slides 2 through 9",
                FLOAT_LECTURE_PDF,
                "Compare relative precision, exponent range, and special values",
            ),
        ],
        "exercises": [
            exercise(
                "psd-w02-ex-binary32-program",
                "Binary32 representation program",
                "psd-mit-6-s096-iap14",
                "Assignment 1, Problem 1, input and output format",
                FLOAT_ASSIGNMENT_PDF,
                "Encode sample values and account for the denormal footnote",
            ),
            exercise(
                "psd-w02-ex-ieee-bit-patterns",
                "IEEE single-precision encoding drills",
                "psd-mit-18-335j-s19",
                "Lecture 2, slides 6 through 8, worked bit-pattern examples",
                FLOAT_LECTURE_PDF,
                "Decode each pattern before checking the quantity printed below it",
            ),
        ],
        "recommended": [
            recommended(
                "psd-w02-rec-float-solution",
                "Sample solution to the binary32 assignment",
                "psd-mit-6-s096-iap14",
                "Assignments, Sample Solution to Assignment 1, Problem 1",
                f"{MIT_S096}/pages/assignments/"
                "sample-solution-to-assignment-1-problem-1/",
                "Compare bit extraction and special-value handling after attempting the task",
            ),
            recommended(
                "psd-w02-rec-float-myths",
                "Some myths about floating-point arithmetic",
                "psd-mit-18-335j-s19",
                "Lecture 2a, full handout",
                FLOAT_MYTHS_PDF,
                "Extend beyond representation to overflow, cancellation, and rounding myths",
            ),
        ],
    },
    "psd-w03-binary-logic-and-optimization": {
        "readings": [
            reading(
                "psd-w03-read-boolean-algebra",
                "Boolean arithmetic, identities, and simplification",
                "psd-kuphaldt-digital-circuits",
                "Chapter 7, Boolean arithmetic through Circuit simplification examples",
                f"{KU_4}/DIGI_7.html#xtocid91961",
                "Separate Boolean operations from ordinary integer arithmetic",
            ),
            reading(
                "psd-w03-read-logic-simplification",
                "Universal gates and logic simplification",
                "psd-mit-6-004-s17",
                "Chapter 4, sections 7 through 12",
                f"{MIT_17}/pages/c4/c4s1/#7",
                "Use NAND, NOR, and DeMorgan's law to reduce gate-level designs",
            ),
        ],
        "exercises": [
            exercise(
                "psd-w03-ex-boolean-equations",
                "Gates and Boolean equations",
                "psd-mit-6-004-s09",
                "Problems for quiz 1, Problem 2, parts A through F",
                TUTOR04_PDF,
                "Translate circuits, equations, and truth tables in both directions",
            ),
            exercise(
                "psd-w03-ex-circuit-analysis",
                "Mysterious Circuit X analysis",
                "psd-mit-6-004-s09",
                "Problems for quiz 1, Problem 6, parts A through C",
                TUTOR04_PDF,
                "Recover a gate circuit's function and analyze its timing",
            ),
        ],
        "recommended": [
            recommended(
                "psd-w03-rec-inverting-logic",
                "Inverting Logic video",
                "psd-mit-6-004-s17",
                "Chapter 4, topic video 4.2.3",
                f"{MIT_17}/pages/c4/c4s2/c4s2v3/",
                "Watch bubble cancellation and DeMorgan transformations in circuit form",
            ),
        ],
    },
    "psd-w04-karnaugh-maps-and-additional-gates": {
        "readings": [
            reading(
                "psd-w04-read-kmaps",
                "Karnaugh maps, implicants, and leniency",
                "psd-mit-6-004-s17",
                "Chapter 4, sections 15 through 20",
                f"{MIT_17}/pages/c4/c4s1/#15",
                "Use Gray-code adjacency and prime implicants to minimize SOP logic",
            ),
            reading(
                "psd-w04-read-kmap-practice",
                "Karnaugh-map simplification and don't-cares",
                "psd-kuphaldt-digital-circuits",
                'Chapter 8, "Logic simplification with Karnaugh maps" and '
                '"Don\'t care cells in the Karnaugh map"',
                f"{KU_4}/DIGI_8.html#xtocid92055",
                "Work wraparound groups and use unspecified inputs deliberately",
            ),
        ],
        "exercises": [
            exercise(
                "psd-w04-ex-kmap-worksheet",
                "Minimal SOP and lenient K-map implementations",
                "psd-mit-6-004-s17",
                "Combinational Logic Worksheet, Problems 1 and 3",
                COMBINATIONAL_PDF,
                "Minimize functions and decide whether redundant terms remove glitches",
            ),
            exercise(
                "psd-w04-ex-kmap-tutorial",
                "Karnaugh-map and don't-care tutorial",
                "psd-mit-6-004-s09",
                "Synthesis of combinational logic, Problems 2 and 3",
                TUTOR05_PDF,
                "Find prime implicants and minimize maps that contain X entries",
            ),
        ],
        "recommended": [
            recommended(
                "psd-w04-rec-kmap-video",
                "Karnaugh Maps video",
                "psd-mit-6-004-s17",
                "Chapter 4, topic video 4.2.5",
                f"{MIT_17}/pages/c4/c4s2/c4s2v5/",
                "Follow a guided map construction before solving the worksheets",
            ),
        ],
    },
    "psd-w05-combinational-design-and-decoders": {
        "readings": [
            reading(
                "psd-w05-read-design-approach",
                "From functional specification to circuit",
                "psd-mit-6-004-s17",
                "Chapter 4, sections 1 through 4",
                f"{MIT_17}/pages/c4/c4s1/#1",
                "Turn truth tables into SOP equations and gate-level implementations",
            ),
            reading(
                "psd-w05-read-decoders",
                "Line decoders",
                "psd-kuphaldt-digital-circuits",
                'Chapter 9, "Decoder"',
                f"{KU_4}/DIGI_9.html#xtocid92143",
                "Relate n select inputs to one active output among 2^n lines",
            ),
            reading(
                "psd-w05-read-hierarchical-design",
                "Hierarchical combinational design",
                "psd-kuphaldt-digital-circuits",
                'Chapter 9, "Using multiple combinational circuits"',
                f"{KU_4}/DIGI_9.html#xtocid92147",
                "Compose decoders, encoders, and multiplexers into a larger system",
            ),
        ],
        "exercises": [
            exercise(
                "psd-w05-ex-design-from-spec",
                "Combinational design from a specification",
                "psd-mit-6-004-s17",
                "Combinational Logic Worksheet, Problems 7 and 8",
                COMBINATIONAL_PDF,
                "Derive equations, universality, and truth tables for complete circuits",
            ),
            exercise(
                "psd-w05-ex-rom-decoder",
                "ROM implementation of a three-input function",
                "psd-mit-6-004-s09",
                "Synthesis of combinational logic, Problem 8, parts A and B",
                TUTOR05_PDF,
                "Use an address decoder and memory array to implement a truth table",
            ),
        ],
        "recommended": [
            recommended(
                "psd-w05-rec-logisim-decoder",
                "Logisim-evolution for decoder construction",
                "psd-logisim-evolution",
                "README, Getting started and Features sections",
                f"{LOGISIM}#getting-started-no-experience-needed",
                "Build a decoder and exhaustively test every input combination",
            ),
        ],
    },
    "psd-w06-encoding-selection-and-arithmetic": {
        "readings": [
            reading(
                "psd-w06-read-encoders",
                "Encoders and undefined inputs",
                "psd-kuphaldt-digital-circuits",
                'Chapter 9, "Encoder"',
                f"{KU_4}/DIGI_9.html#xtocid92144",
                "Choose a code and an explicit policy for invalid input combinations",
            ),
            reading(
                "psd-w06-read-multiplexers",
                "Multiplexer structure",
                "psd-kuphaldt-digital-circuits",
                'Chapter 9, "Multiplexers"',
                f"{KU_4}/DIGI_9.html#xtocid92146",
                "Connect select inputs and data inputs to a one-output truth table",
            ),
            reading(
                "psd-w06-read-mux-synthesis",
                "Systematic MUX implementation",
                "psd-mit-6-004-s17",
                "Chapter 4, sections 21 and 22",
                f"{MIT_17}/pages/c4/c4s1/#21",
                "Recognize a MUX inside a minimized Boolean function",
            ),
            reading(
                "psd-w06-read-signed-arithmetic",
                "Negative binary numbers and subtraction",
                "psd-kuphaldt-digital-circuits",
                'Chapter 2, "Negative binary numbers" and "Subtraction"',
                f"{KU_4}/DIGI_2.html#xtocid91512",
                "Use two's complement to turn subtraction into binary addition",
            ),
        ],
        "exercises": [
            exercise(
                "psd-w06-ex-priority-encoder",
                "Priority encoder design",
                "psd-mit-6-004-s09",
                "Problems for quiz 1, Problem 3, parts A and B",
                TUTOR04_PDF,
                "Define priority behavior and realize it as a sum of products",
            ),
            exercise(
                "psd-w06-ex-mux-function",
                "Implement a function with one MUX",
                "psd-mit-6-004-s09",
                "Synthesis of combinational logic, Problem 1, parts A through D",
                TUTOR05_PDF,
                "Compare SOP, NAND, MUX, and complemented-function implementations",
            ),
            exercise(
                "psd-w06-ex-signed-hex",
                "Signed hexadecimal arithmetic",
                "psd-mit-6-004-s17",
                "Basics of Information Worksheet, Problem 2, parts E through K",
                INFO_PDF,
                "Track sign, range, overflow, and discarded carry bits",
            ),
        ],
        "recommended": [
            recommended(
                "psd-w06-rec-mux-video",
                "Multiplexers video",
                "psd-mit-6-004-s17",
                "Chapter 4, topic video 4.2.6",
                f"{MIT_17}/pages/c4/c4s2/c4s2v6/",
                "See how a MUX realizes a truth table one selected row at a time",
            ),
        ],
    },
    "psd-w07-arithmetic-functions-and-review": {
        "readings": [
            reading(
                "psd-w07-read-adders",
                "Half-adders and full-adders",
                "psd-kuphaldt-digital-circuits",
                'Chapter 9, "A Half-Adder" and "A Full-Adder"',
                f"{KU_4}/DIGI_9.html#xtocid92141",
                "Build multi-bit addition from sum and carry truth tables",
            ),
            reading(
                "psd-w07-read-fast-adders",
                "Carry-select and carry-lookahead adders",
                "psd-mit-6-004-s17",
                "Chapter 8, sections 8 through 15",
                f"{MIT_17}/pages/c8/c8s1/#8",
                "Compare ripple delay with logarithmic carry-generation structures",
            ),
            reading(
                "psd-w07-read-alu-lut",
                "Look-up tables and arithmetic logic units",
                "psd-kuphaldt-digital-circuits",
                'Chapter 16, "Look-up tables"',
                f"{KU_4}/DIGI_16.html#xtocid92791",
                "See how memory can implement arithmetic and function selection",
            ),
        ],
        "exercises": [
            exercise(
                "psd-w07-ex-adder-lab",
                "Four-bit ripple-carry adder lab",
                "psd-mit-6-004-s09",
                "Lab 2, mission statement and design tasks 1, 4, and 5",
                LAB02_PDF,
                "Complete the paper gate-level design. Legacy JSim checkoff is optional",
                kind="lab",
            ),
            exercise(
                "psd-w07-ex-full-subtractor",
                "Full-subtractor design and MUX realization",
                "psd-mit-6-004-s17",
                "Combinational Logic Worksheet, Problem 9, parts A through C",
                COMBINATIONAL_PDF,
                "Derive borrow logic and replace it with a single 4-to-1 MUX",
            ),
            exercise(
                "psd-w07-ex-overflow",
                "Adder range and overflow analysis",
                "psd-mit-6-004-s17",
                "Basics of Information Worksheet, Problem 2, parts I through K",
                INFO_PDF,
                "Predict 8-bit sums and distinguish carry-out from signed overflow",
            ),
        ],
        "recommended": [
            recommended(
                "psd-w07-rec-carry-select",
                "Carry-select Adders video",
                "psd-mit-6-004-s17",
                "Chapter 8, topic video 8.2.2",
                f"{MIT_17}/pages/c8/c8s2/c8s2v2/",
                "Add a speed-versus-area perspective to the adder designs",
            ),
        ],
    },
    "psd-w09-sequential-circuits-and-analysis": {
        "readings": [
            reading(
                "psd-w09-read-state-and-latch",
                "Digital state and the D latch",
                "psd-mit-6-004-s17",
                "Chapter 5, sections 2 through 9",
                f"{MIT_17}/pages/c5/c5s1/#2",
                "Explain why state requires memory and how a latch stores one bit",
            ),
            reading(
                "psd-w09-read-d-register-timing",
                "Edge-triggered D register and dynamic discipline",
                "psd-mit-6-004-s17",
                "Chapter 5, sections 11 through 19",
                f"{MIT_17}/pages/c5/c5s1/#11",
                "Relate setup, hold, contamination delay, and propagation delay",
            ),
            reading(
                "psd-w09-read-sequential-logic",
                "Sequential logic lecture notes",
                "psd-mit-6-004-s09",
                "Lecture 5, full handout",
                LEC05_PDF,
                "Compare latches, flip-flops, and clocked state transitions",
            ),
        ],
        "exercises": [
            exercise(
                "psd-w09-ex-register-timing",
                "Clock period and input timing worksheet",
                "psd-mit-6-004-s17",
                "Sequential Logic Worksheet, Problems 1 and 2",
                SEQUENTIAL_PDF,
                "Solve hold, setup, and minimum-clock-period constraints",
            ),
            exercise(
                "psd-w09-ex-latch-proof",
                "Dynamic discipline proof for a MUX-based latch",
                "psd-mit-6-004-s09",
                "Sequential logic and memory components, Problem 4, parts A through H",
                TUTOR06_PDF,
                "Justify latch behavior from lenience and signal stability",
            ),
        ],
        "recommended": [
            recommended(
                "psd-w09-rec-logisim-latch",
                "Logisim-evolution timing diagrams for latches",
                "psd-logisim-evolution",
                "README, Features section",
                f"{LOGISIM}#features",
                "Compare level-sensitive latch and edge-triggered register behavior",
            ),
        ],
    },
    "psd-w10-sequential-analysis-and-design": {
        "readings": [
            reading(
                "psd-w10-read-fsm-abstraction",
                "Finite state machine abstraction",
                "psd-mit-6-004-s17",
                "Chapter 6, sections 3 through 7",
                f"{MIT_17}/pages/c6/c6s1/#3",
                "Derive state diagrams, transition tables, and output rules",
            ),
            reading(
                "psd-w10-read-fsm-implementation",
                "Finite state machine implementation",
                "psd-kuphaldt-digital-circuits",
                'Chapter 11, "Finite State Machines"',
                f"{KU_4}/DIGI_11.html#xtocid92324",
                "Follow state coding, excitation tables, and K-map realization",
            ),
        ],
        "exercises": [
            exercise(
                "psd-w10-ex-fsm-worksheet",
                "FSM diagrams, tables, and ROM sizing",
                "psd-mit-6-004-s17",
                "Finite State Machines Worksheet, Problems 1 and 2",
                FSM_PDF,
                "Check well-formedness and translate between diagrams and tables",
            ),
            exercise(
                "psd-w10-ex-divisible-by-three",
                "Divisible-by-three sequence detector",
                "psd-mit-6-004-s09",
                "Finite state machines, Problem 2, parts A through C",
                TUTOR07_PDF,
                "Design a serial-input FSM and realize its next-state logic",
            ),
        ],
        "recommended": [
            recommended(
                "psd-w10-rec-fsm-worked-examples",
                "Finite State Machines worked examples",
                "psd-mit-6-004-s17",
                "Chapter 6, topic video 6.2.7",
                f"{MIT_17}/pages/c6/c6s2/c6s2v7/",
                "Check analysis technique against a complete instructor walkthrough",
            ),
        ],
    },
    "psd-w11-sequential-design-project": {
        "readings": [
            reading(
                "psd-w11-read-roboant",
                "RoboAnt FSM design and state reduction",
                "psd-mit-6-004-s17",
                "Chapter 6, sections 13 through 23",
                f"{MIT_17}/pages/c6/c6s1/#13",
                "Convert a behavioral specification into a minimal state machine",
            ),
            reading(
                "psd-w11-read-rom-fsm",
                "ROM-based finite state machines",
                "psd-kuphaldt-digital-circuits",
                'Chapter 16, "Finite-state machines"',
                f"{KU_4}/DIGI_16.html#xtocid92792",
                "Study feedback through registers as a programmable control method",
            ),
        ],
        "exercises": [
            exercise(
                "psd-w11-ex-padlock-fsm",
                "P3b padlock FSM completion",
                "psd-mit-6-004-s17",
                "Finite State Machines Worksheet, Problem 5, parts A and B",
                FSM_PDF,
                "Recover a combination from clues and finish the state and truth tables",
            ),
            exercise(
                "psd-w11-ex-vending-fsm",
                "Button-driven FSM and ROM contents",
                "psd-mit-6-004-s09",
                "Finite state machines, Problem 5, parts A through D",
                TUTOR07_PDF,
                "Carry a design through states, state encoding, reset, and ROM table",
            ),
        ],
        "recommended": [
            recommended(
                "psd-w11-rec-logisim-project",
                "Logisim-evolution external project examples",
                "psd-logisim-evolution",
                "Documentation, External reads section",
                f"{LOGISIM}/blob/main/docs/docs.md#external-reads",
                "Use a public circuit example set as a model for an FSM build",
            ),
        ],
    },
    "psd-w12-registers-and-register-transfers": {
        "readings": [
            reading(
                "psd-w12-read-d-register",
                "D register construction and timing",
                "psd-mit-6-004-s17",
                "Chapter 5, sections 12 through 19",
                f"{MIT_17}/pages/c5/c5s1/#12",
                "Trace master latch, slave latch, and edge-triggered behavior",
            ),
            reading(
                "psd-w12-read-register-file",
                "Multiported register file and timing",
                "psd-mit-6-004-s17",
                "Chapter 13, sections 5 and 6",
                f"{MIT_17}/pages/c13/c13s1/#5",
                "Connect read addresses, write address, and write enable to transfers",
            ),
            reading(
                "psd-w12-read-beta-datapath",
                "Unpipelined Beta datapath notes",
                "psd-mit-6-004-s09",
                "Lecture 14, full handout",
                LEC14_PDF,
                "Place registers and multiplexers in a complete datapath",
            ),
        ],
        "exercises": [
            exercise(
                "psd-w12-ex-tflipflop-timing",
                "Toggle flip-flop timing specification",
                "psd-mit-6-004-s17",
                "Sequential Logic Worksheet, Problem 5, parts A and B",
                SEQUENTIAL_PDF,
                "Derive tCD, tPD, setup, hold, and maximum clock rate",
            ),
            exercise(
                "psd-w12-ex-register-transfer",
                "Register datapath trace",
                "psd-mit-6-004-s17",
                "Beta Implementation Worksheet, Problem 1, SUB and SHLC cases",
                BETA_PDF,
                "Trace instruction fields through read ports, ALU, and write-back",
            ),
        ],
        "recommended": [
            recommended(
                "psd-w12-rec-logisim-register-file",
                "Logisim-evolution memory element notes",
                "psd-logisim-evolution",
                "Documentation, Limitations section",
                f"{LOGISIM}/blob/main/docs/docs.md#limitations",
                "Understand initialization assumptions before simulating a register file",
            ),
        ],
    },
    "psd-w13-microoperations-shift-registers-and-counters": {
        "readings": [
            reading(
                "psd-w13-read-shift-registers",
                "Shift-register organizations",
                "psd-kuphaldt-digital-circuits",
                "Chapter 12, serial and parallel input and output sections",
                f"{KU_4}/DIGI_12.html#xtocid92431",
                "Compare SISO, PISO, SIPO, and universal shifters",
            ),
            reading(
                "psd-w13-read-counters",
                "Asynchronous and synchronous counters",
                "psd-kuphaldt-digital-circuits",
                'Chapter 11, "Asynchronous counters" and "Synchronous counters"',
                f"{KU_4}/DIGI_11.html#xtocid92321",
                "Relate divide-by-two stages to ripple delay and common-clock design",
            ),
            reading(
                "psd-w13-read-fsm-hardware",
                "FSM transition table implementation",
                "psd-mit-6-004-s17",
                "Chapter 6, sections 21 through 23",
                f"{MIT_17}/pages/c6/c6s1/#21",
                "Apply state encoding and K-maps to counter-like control logic",
            ),
        ],
        "exercises": [
            exercise(
                "psd-w13-ex-down-counter",
                "Loadable down-counter timing",
                "psd-mit-6-004-s17",
                "Sequential Logic Worksheet, Problem 3, parts A through C",
                SEQUENTIAL_PDF,
                "Analyze a ripple decrementer and its register constraints",
            ),
            exercise(
                "psd-w13-ex-shifter-lab",
                "Barrel shifter design task",
                "psd-mit-6-004-s09",
                "Lab 3, ALU Design, part D",
                LAB03_PDF,
                "Complete the paper shifter design. Legacy JSim checkoff is optional",
                kind="lab",
            ),
            exercise(
                "psd-w13-ex-counter-timing",
                "Toggle flip-flop and ripple counter",
                "psd-mit-6-004-s17",
                "Sequential Logic Worksheet, Problem 5, parts A through D",
                SEQUENTIAL_PDF,
                "Compute toggle rates and the minimum period of a four-bit counter",
            ),
        ],
        "recommended": [
            recommended(
                "psd-w13-rec-logisim-sequences",
                "Logisim-evolution chronogram simulation",
                "psd-logisim-evolution",
                "README, Features section",
                f"{LOGISIM}#features",
                "Observe shift and counter bit sequences in a clocked timing diagram",
            ),
        ],
    },
    "psd-w14-counters-register-cells-and-buses": {
        "readings": [
            reading(
                "psd-w14-read-synchronous-counter",
                "Synchronous counter design",
                "psd-kuphaldt-digital-circuits",
                'Chapter 11, "Synchronous counters"',
                f"{KU_4}/DIGI_11.html#xtocid92322",
                "Use shared clocks and conditional toggle enables to avoid ripple",
            ),
            reading(
                "psd-w14-read-bus-transaction",
                "Backplane bus and transaction timing",
                "psd-mit-6-004-s17",
                "Chapter 20, sections 9 through 11",
                f"{MIT_17}/pages/c20/c20s1/#9",
                "Identify address, data, control, master, and slave signals",
            ),
            reading(
                "psd-w14-read-digital-communication",
                "Networks, busses, and data flow",
                "psd-kuphaldt-digital-circuits",
                'Chapter 14, "Networks and busses" and "Data flow"',
                f"{KU_4}/DIGI_14.html#xtocid92611",
                "Compare shared wiring, parallel transfer, and serial transfer",
            ),
        ],
        "exercises": [
            exercise(
                "psd-w14-ex-state-reduction",
                "Four-state machine reduction and table completion",
                "psd-mit-6-004-s17",
                "Finite State Machines Worksheet, Problem 6, parts A and B",
                FSM_PDF,
                "Merge equivalent states and complete a binary transition table",
            ),
            exercise(
                "psd-w14-ex-bus-transfer-trace",
                "Register and memory transfer trace",
                "psd-mit-6-004-s17",
                "Beta Implementation Worksheet, Problem 1, LD, ST, JMP, and BEQ cases",
                BETA_PDF,
                "Trace bus values, memory control, and PC updates across instructions",
            ),
        ],
        "recommended": [
            recommended(
                "psd-w14-rec-bus-videos",
                "System-level Interfaces video",
                "psd-mit-6-004-s17",
                "Chapter 20, topic video 20.2.1",
                f"{MIT_17}/pages/c20/c20s2/",
                "Extend the shared-bus model to modern point-to-point interfaces",
            ),
        ],
    },
    "psd-w15-memory-basics": {
        "readings": [
            reading(
                "psd-w15-read-memory-technology",
                "SRAM, DRAM, and non-volatile storage",
                "psd-mit-6-004-s17",
                "Chapter 14, sections 3 through 14",
                f"{MIT_17}/pages/c14/c14s1/#3",
                "Contrast bistable cells, charge storage, refresh, and flash storage",
            ),
            reading(
                "psd-w15-read-memory-concepts",
                "Digital memory terms and modern memory",
                "psd-kuphaldt-digital-circuits",
                'Chapter 15, "Digital memory terms and concepts" and '
                '"Modern nonmechanical memory"',
                f"{KU_4}/DIGI_15.html#xtocid92701",
                "Separate address, data, volatility, and random-access concepts",
            ),
        ],
        "exercises": [
            exercise(
                "psd-w15-ex-cache-timing",
                "Cache timing and address fields",
                "psd-mit-6-004-s17",
                "Memory Hierarchy and Caches Worksheet, Problem 1, parts A through C",
                CACHES_PDF,
                "Compute hit ratio, block-field changes, and a tagged address",
            ),
            exercise(
                "psd-w15-ex-reference-traces",
                "Memory reference trace analysis",
                "psd-mit-6-004-s09",
                "Memory hierarchy, Problem 1, parts A and B",
                TUTOR15_PDF,
                "Trace hits and misses for fully associative cache organizations",
            ),
        ],
        "recommended": [
            recommended(
                "psd-w15-rec-logisim-ram",
                "Logisim-evolution RAM simulation",
                "psd-logisim-evolution",
                "Documentation, Limitations section",
                f"{LOGISIM}/blob/main/docs/docs.md#limitations",
                "Test read, write, and initial-value behavior of a small memory array",
            ),
        ],
    },
}

# Public study guidance is authored link metadata. It does not copy source text.
# Legacy slide, material, and lab pointers remain unpublished pending rights review.

# Authored study guidance, not an authoritative curriculum prerequisite list.
# Each link connects an earlier teaching week to a later teaching week.
LEARNING_LINKS: tuple[tuple[int, int], ...] = (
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

EXCLUDED_ADMINISTRATIVE_KEYS = {"material:216107"}

EXPECTED_ARCHIVE_COUNTS = {
    "admin": 1,
    "materials": 2,
    "practice": 1,
    "slides": 8,
    "slides-pre-uts": 14,
}
KIND_FOLDERS = {
    "admin": "admin",
    "materials": "materials",
    "practice": "practice",
    "slides": "slides",
    "slides-pre-uts": "slides-pre-uts",
}
SESSION_FILE = re.compile(r"pre-uts-(\d{2})-\d{4}-\d{2}-\d{2}\.pdf")


def read_inventory() -> list[dict[str, str]]:
    """Read and validate the 26-document local archive inventory."""
    with FILES_CSV.open(newline="", encoding="utf-8") as handle:
        rows = list(csv.DictReader(handle))
    if len(rows) != 26:
        raise ValueError("the PSD archive inventory must contain 26 documents")
    if Counter(row["kind"] for row in rows) != Counter(EXPECTED_ARCHIVE_COUNTS):
        raise ValueError("the PSD archive inventory kinds do not match")
    if len({row["file"] for row in rows}) != len(rows):
        raise ValueError("the PSD archive inventory contains duplicate files")
    for row in rows:
        if row["course"] != "pengantar-sistem-digital":
            raise ValueError("the PSD archive inventory contains another course")
        folder = KIND_FOLDERS[row["kind"]]
        document = ARCHIVE / folder / row["file"]
        if not document.is_file():
            raise ValueError(f"missing local archive document: {row['file']}")
        if document.suffix == ".pdf" and not document.with_suffix(".txt").is_file():
            raise ValueError(f"missing local text sidecar: {row['file']}")
        if row["kind"] == "slides-pre-uts":
            if row["source_id"] or row["source_url"]:
                raise ValueError("session decks must not carry source ids or URLs")
            if not SESSION_FILE.fullmatch(row["file"]):
                raise ValueError(f"unexpected session deck name: {row['file']}")
        elif not row["source_id"]:
            raise ValueError(f"missing source id: {row['file']}")
    return rows


def read_course_links() -> dict:
    """Read and validate the activity inventory without exporting its URLs."""
    data = json.loads(COURSE_LINKS.read_text(encoding="utf-8"))
    if len(data["items"]) != sum(data["counts"].values()):
        raise ValueError("the PSD activity counts do not match the item list")
    date.fromisoformat(data["fetchedAt"][:10])
    return data


def read_course_identity() -> tuple[str, str]:
    """Read the course code and term from the local syllabus sidecar."""
    text = " ".join(SYLLABUS.read_text(encoding="utf-8").split())
    code_match = re.search(r"Pengantar Sistem Digital \((CSCM\d+)\)", text)
    term_match = re.search(r"Semester 1\s+[–-]\s+(2026/2027)", text)
    if not code_match or not term_match:
        raise ValueError("the PSD syllabus identity is missing")
    if "Sub-CPMK 1" not in text or "Sub-CPMK 10" not in text:
        raise ValueError("the PSD syllabus outcomes are missing")
    return code_match.group(1), f"Odd Semester {term_match.group(1)}"


def validate_mixed_term_sources() -> None:
    """Confirm the legacy and current terms recorded in local deck sidecars."""
    legacy = (
        ARCHIVE / "slides" / "216105-bab-0-pendahuluan.txt"
    ).read_text(encoding="utf-8")
    current = (
        ARCHIVE
        / "slides-pre-uts"
        / "pre-uts-01-2026-08-24.txt"
    ).read_text(encoding="utf-8")
    if "2022/2023" not in legacy or "2026/2027" not in current:
        raise ValueError("the mixed-term source caveat is not supported")


def read_archive_materials(rows: list[dict[str, str]]) -> dict[str, dict[str, str]]:
    """Return sanitized pointers for slide decks and supporting PDFs."""
    materials: dict[str, dict[str, str]] = {}
    for row in rows:
        if row["kind"] not in {"slides", "slides-pre-uts", "materials"}:
            continue
        if row["kind"] == "slides-pre-uts":
            match = SESSION_FILE.fullmatch(row["file"])
            if not match:
                raise ValueError(f"unexpected session deck name: {row['file']}")
            number = int(match.group(1))
            if not 1 <= number <= len(SESSION_TITLES):
                raise ValueError(f"unexpected session deck number: {number}")
            key = f"slide:psd-session-{number:02d}"
            title = SESSION_TITLES[number - 1]
            kind = "slide"
        else:
            source_id = row["source_id"]
            if source_id not in ARCHIVE_TITLES:
                raise ValueError(f"missing sanitized title for source {source_id}")
            kind = "material" if row["kind"] == "materials" else "slide"
            prefix = "material" if kind == "material" else "slide"
            key = f"{prefix}:{source_id}"
            title = ARCHIVE_TITLES[source_id]
        if key in materials:
            raise ValueError(f"duplicate material key: {key}")
        materials[key] = {"key": key, "title": title, "kind": kind}
    return materials


def read_lab_materials(items: list[dict]) -> dict[str, dict[str, str]]:
    """Return only lab assignment pointers from the activity inventory."""
    materials: dict[str, dict[str, str]] = {}
    for item in items:
        if item.get("module") != "assign":
            continue
        match = re.search(r"\bLab\s*(\d+)\b", item["name"], re.IGNORECASE)
        if not match:
            continue
        key = f"lab:{item['id']}"
        materials[key] = {
            "key": key,
            "title": f"Lab {int(match.group(1)):02d}",
            "kind": "lab",
        }
    if set(materials) != {f"lab:{source_id}" for source_id in LAB_WEEKS_BY_SOURCE_ID}:
        raise ValueError("the PSD lab activity inventory does not match")
    for source_id, week in LAB_WEEKS_BY_SOURCE_ID.items():
        if f"lab:{source_id}" not in {
            lab_key for _, _, _, _, _, lab_key in WEEK_META if lab_key
        }:
            raise ValueError(f"lab {source_id} is not mapped to its syllabus week")
        if next(row[0] for row in WEEK_META if row[5] == f"lab:{source_id}") != week:
            raise ValueError(f"lab {source_id} has the wrong syllabus week")
    return materials


def validate_material_keys(materials: dict[str, dict[str, str]]) -> None:
    """Check complete coverage, unique assignment, and unassigned disjointness."""
    assigned = [
        key
        for week, _, _, _, slide_keys, lab_key in WEEK_META
        for key in (
            *slide_keys,
            *SUPPORTING_KEYS_BY_WEEK.get(week, ()),
            *([lab_key] if lab_key else []),
        )
    ]
    if len(assigned) != len(set(assigned)):
        raise ValueError("a material is assigned more than once")
    missing = set(assigned) - set(materials)
    if missing:
        raise ValueError(f"assigned materials are missing: {sorted(missing)}")
    unassigned = set(materials) - set(assigned) - EXCLUDED_ADMINISTRATIVE_KEYS
    if unassigned:
        raise ValueError("unexpected unassigned PSD materials")


def build_learning_graph() -> tuple[
    list[dict[str, str]], dict[str, list[str]]
]:
    """Build the illustrative forward graph and its ordered incoming sources."""
    ids_by_week = {
        week: f"psd-w{week:02d}-{slug}"
        for week, slug, _, _, _, _ in WEEK_META
    }
    if len(LEARNING_LINKS) != len(set(LEARNING_LINKS)):
        raise ValueError("the PSD learning progression contains duplicate links")
    for source_week, target_week in LEARNING_LINKS:
        if source_week not in ids_by_week or target_week not in ids_by_week:
            raise ValueError("the PSD learning progression references an unknown week")
        if source_week >= target_week:
            raise ValueError("the PSD learning progression must move forward in weeks")

    edges = [
        {
            "from": ids_by_week[source_week],
            "to": ids_by_week[target_week],
            "basis": "team_proposal_illustrative",
            "audit_status": "Not Audited",
        }
        for source_week, target_week in LEARNING_LINKS
    ]
    incoming: dict[str, list[str]] = {
        topic_id: [] for topic_id in ids_by_week.values()
    }
    outgoing: dict[str, list[str]] = {
        topic_id: [] for topic_id in ids_by_week.values()
    }
    for edge in edges:
        incoming[edge["to"]].append(edge["from"])
        outgoing[edge["from"]].append(edge["to"])

    roots = [topic_id for topic_id, sources in incoming.items() if not sources]
    if roots != [ids_by_week[1]]:
        raise ValueError("the PSD learning progression must have only the week 1 root")

    reached: set[str] = set()
    pending = [ids_by_week[1]]
    while pending:
        topic_id = pending.pop()
        if topic_id in reached:
            continue
        reached.add(topic_id)
        pending.extend(outgoing[topic_id])
    if reached != set(incoming):
        raise ValueError("the PSD learning progression must be connected")

    return edges, incoming


def location_label(
    slide_keys: tuple[str, ...],
    supporting_keys: tuple[str, ...],
    lab_key: str | None,
) -> str | None:
    """Return a safe English source location label."""
    has_slides = bool(slide_keys)
    has_supporting = bool(supporting_keys)
    has_lab = lab_key is not None
    if has_slides and has_supporting and has_lab:
        return "Introduction to Digital Systems / Slides, Materials, and Labs"
    if has_slides and has_supporting:
        return "Introduction to Digital Systems / Slides and Materials"
    if has_slides and has_lab:
        return "Introduction to Digital Systems / Slides and Labs"
    if has_supporting and has_lab:
        return "Introduction to Digital Systems / Materials and Labs"
    if has_slides:
        return "Introduction to Digital Systems / Slides"
    if has_supporting:
        return "Introduction to Digital Systems / Materials"
    if has_lab:
        return "Introduction to Digital Systems / Labs"
    return None


def validate_study_content() -> None:
    """Check that every topic has locatable, public, published Study links."""
    expected_ids = {
        f"psd-w{week:02d}-{slug}" for week, slug, _, _, _, _ in WEEK_META
    }
    if set(STUDY_BY_TOPIC) != expected_ids:
        raise ValueError("the Study mappings do not match the weekly topics")

    bibliography = {entry["id"]: entry for entry in BIBLIOGRAPHY}
    if len(bibliography) < 3 or len(bibliography) != len(BIBLIOGRAPHY):
        raise ValueError("the Study bibliography needs unique public sources")
    if not all(
        entry["publication_ready"] and entry["url"].startswith("https://")
        for entry in BIBLIOGRAPHY
    ):
        raise ValueError("a bibliography entry is not public and ready")

    minimum_counts = {"readings": 2, "exercises": 2, "recommended": 1}
    seen_item_ids: set[str] = set()
    required_terms = (
        "information",
        "binary",
        "floating",
        "boolean",
        "karnaugh",
        "decoder",
        "encoder",
        "multiplexer",
        "adder",
        "subtraction",
        "latch",
        "register",
        "counter",
        "shift",
        "bus",
        "memory",
    )
    all_guidance = []

    for topic_id, study in STUDY_BY_TOPIC.items():
        for section, minimum in minimum_counts.items():
            items = study.get(section, [])
            published = [item for item in items if item["publication_ready"]]
            if len(published) < minimum:
                raise ValueError(f"{topic_id} has too few published {section}")
            for item in published:
                item_id = item["id"]
                if not item_id.startswith("psd-"):
                    raise ValueError(f"Study item id is not course scoped: {item_id}")
                if item_id in seen_item_ids:
                    raise ValueError(f"duplicate Study item id: {item_id}")
                seen_item_ids.add(item_id)
                if item["bibliography_id"] not in bibliography:
                    raise ValueError(
                        f"unknown Study bibliography entry: {item['bibliography_id']}"
                    )
                url = item["url"]
                parsed = urlsplit(url)
                if parsed.scheme != "https" or parsed.hostname in {
                    "scele.cs.ui.ac.id",
                }:
                    raise ValueError(f"Study item is not a public HTTPS URL: {url}")
                if section in {"readings", "exercises"} and not item["locator"]:
                    raise ValueError(f"Study item has no locator: {item_id}")
                all_guidance.append(
                    " ".join(
                        (
                            item["title"],
                            item.get("locator", ""),
                            item.get("note", ""),
                        )
                    ).lower()
                )

    guidance_text = " ".join(all_guidance)
    for term in required_terms:
        if term not in guidance_text:
            raise ValueError(f"Study coverage is missing the term: {term}")


def build() -> dict:
    """Return the complete draft dataset."""
    rows = read_inventory()
    links = read_course_links()
    code, term = read_course_identity()
    validate_mixed_term_sources()
    archive_materials = read_archive_materials(rows)
    lab_materials = read_lab_materials(links["items"])
    materials = {**archive_materials, **lab_materials}
    validate_material_keys(materials)
    validate_study_content()
    edges, incoming = build_learning_graph()

    nodes = []
    for week, slug, sub_cpmk, title, slide_keys, lab_key in WEEK_META:
        supporting_keys = SUPPORTING_KEYS_BY_WEEK.get(week, ())
        material_keys = [
            *slide_keys,
            *supporting_keys,
            *([lab_key] if lab_key else []),
        ]
        topic_id = f"psd-w{week:02d}-{slug}"
        study_content = STUDY_BY_TOPIC[topic_id]
        study = {
            "readings": study_content["readings"],
            "exercises": study_content["exercises"],
            "recommended": study_content["recommended"],
            "materials": [
                {"key": key, "publication_ready": False}
                for key in material_keys
            ],
        }
        nodes.append(
            {
                "id": topic_id,
                "week": week,
                "sub_cpmk": sub_cpmk,
                "title": title,
                "prerequisites": incoming[topic_id],
                "reference": {
                    "availability": "present" if material_keys else "none",
                    "audit_status": "Not Audited",
                    "slide_file_titles": [
                        archive_materials[key]["title"] for key in slide_keys
                    ],
                    # Local sidecars do not establish topic-level page ranges.
                    "slide_numbers_by_key": {},
                    "lab_topic": (
                        lab_materials[lab_key]["title"] if lab_key else None
                    ),
                    "location_label": location_label(
                        slide_keys,
                        supporting_keys,
                        lab_key,
                    ),
                    "question_codes": [],
                    "provenance": PROVENANCE,
                    "publication_ready": False,
                    "material_keys": material_keys,
                    "supporting_materials": [
                        dict(materials[key]) for key in supporting_keys
                    ],
                },
                "study": study,
            }
        )

    assigned = {
        key
        for week, _, _, _, slide_keys, lab_key in WEEK_META
        for key in (
            *slide_keys,
            *SUPPORTING_KEYS_BY_WEEK.get(week, ()),
            *([lab_key] if lab_key else []),
        )
    }
    unassigned_materials = [
        dict(material)
        for key, material in materials.items()
        if key not in assigned and key not in EXCLUDED_ADMINISTRATIVE_KEYS
    ]

    return {
        "schema_version": "1.0",
        "course": {
            "id": "psd",
            "code": code,
            "name": "Introduction to Digital Systems",
            "term": term,
            "reviewed_on": links["fetchedAt"][:10],
            "source_scope_label": SOURCE_SCOPE_LABEL,
            "audit_status": "Not Audited",
            "publication_status": "pending_confirmation",
            "data_tier": "development_unverified",
            "unassigned_materials": unassigned_materials,
            "bibliography": list(BIBLIOGRAPHY),
        },
        "nodes": nodes,
        "edges": edges,
    }


def main() -> None:
    dataset = build()
    write_course(OUTPUT, dataset)
    assigned = sum(len(node["reference"]["material_keys"]) for node in dataset["nodes"])
    readings = sum(len(node["study"]["readings"]) for node in dataset["nodes"])
    exercises = sum(len(node["study"]["exercises"]) for node in dataset["nodes"])
    recommendations = sum(
        len(node["study"]["recommended"]) for node in dataset["nodes"]
    )
    print(
        f"wrote {OUTPUT} with {len(dataset['nodes'])} topics, "
        f"{assigned} assigned materials, "
        f"{len(dataset['course']['unassigned_materials'])} unassigned materials, "
        f"{readings} readings, {exercises} exercises, and "
        f"{recommendations} recommendations"
    )


if __name__ == "__main__":
    main()
