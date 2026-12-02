"""Build the Calculus 1 course file from local metadata and public Study sources.

The weekly mapping is curated in English. Protected source text and source URLs
stay in the ignored research archive. Published Study items link to verified
public OpenStax and MIT OpenCourseWare resources.
"""

from __future__ import annotations

import csv
import json
import re
import sys
from collections import Counter, defaultdict
from functools import partial
from pathlib import Path

SCRIPTS_DIR = str(Path(__file__).resolve().parent)
if SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, SCRIPTS_DIR)

from _study_items import (
    exercise as _exercise,
    reading as _reading,
    recommended as _recommended,
    write_course,
)

ROOT = Path(__file__).resolve().parents[1]
RESEARCH = ROOT / "research"
ARCHIVE = RESEARCH / "scele" / "kalkulus-1"
FILES_CSV = RESEARCH / "inventories" / "kalkulus-1-files.csv"
COURSE_LINKS = RESEARCH / "inventories" / "kalkulus-1-course-links.json"
SYLLABUS = ARCHIVE / "admin" / "218726-silabus-kalkulus-1-gasal-2026-2027-revisi.txt"
OUTPUT = ROOT / "data" / "courses" / "calc1.json"

REVIEWED_ON = "2026-11-28"
SUB_CPMK = "Unmapped"
PROVENANCE = "Syllabus weekly matrix with local file and folder metadata"
NO_MATERIAL_PROVENANCE = (
    "Syllabus weekly matrix with no topic-specific local material mapping"
)

EXPECTED_FILE_COUNTS = {
    "admin": 1,
    "exams": 2,
    "materials": 21,
    "practice": 5,
    "slides": 15,
}
EXPECTED_LINK_COUNTS = {
    "assign": 14,
    "feedback": 1,
    "folder": 7,
    "forum": 7,
    "resource": 22,
    "url": 7,
}

MATERIAL_TITLES = {
    "slide:calc1-218729": "00 The Number System and Functions",
    "slide:calc1-218730": "1. Review of Number Systems and Functions",
    "slide:calc1-218733": "01 Limits and Continuity",
    "slide:calc1-218734": "2. Limits and Continuity",
    "slide:calc1-218737": "02 The Derivative",
    "slide:calc1-218738": "3. Derivatives",
    "slide:calc1-218741": "03 Applications of the Derivative",
    "slide:calc1-218742": "4. Applications of Derivatives",
    "slide:calc1-218745": "5. Indefinite Integrals",
    "slide:calc1-218746": "05 Techniques of Integration",
    "slide:calc1-218747": "6. Integration Techniques",
    "slide:calc1-218751": "06 The Definite Integral",
    "slide:calc1-218752": "7. Definite Integrals",
    "slide:calc1-218753": "07 Applications of the Integral",
    "slide:calc1-218754": "8. Applications of Integrals",
    "practice:calc1-218731-01": "Worksheet 1",
    "material:calc1-218735-01": (
        "Calculus 1 Lecture Notes: Infinite Limits, Limits at Infinity, and Asymptotes"
    ),
    "material:calc1-218735-02": "Calculus 1 Lecture Notes: Limits",
    "practice:calc1-218735-03": "Worksheet 2",
    "practice:calc1-218735-04": "Worksheet 3 (2024)",
    "material:calc1-218739-01": "Calculus 1 Lecture Notes: Derivatives 1",
    "material:calc1-218739-02": "Calculus 1 Lecture Notes: Derivatives 2",
    "practice:calc1-218739-03": "Worksheet 4",
    "practice:calc1-218739-04": "Worksheet 5 (2024)",
    "practice:calc1-218739-05": "Worksheet 6 (2024)",
    "material:calc1-218743-01": (
        "Calculus 1 Lecture Notes: Applications of Derivatives"
    ),
    "practice:calc1-218743-02": "Worksheet 7 (2024)",
    "practice:calc1-218750-01": "Worksheet 11",
    "practice:calc1-218750-02": "Worksheet 12 (2026)",
    "material:calc1-223108": "Mathematics Around Us",
    "material:calc1-224488": "Supplementary Material: Parametric Derivatives",
    "material:calc1-224489": "Supplementary Material: Partial Derivatives",
    "material:calc1-225276-01": (
        "Lecture Notes: Indefinite Integrals and Integration Techniques"
    ),
    "practice:calc1-225276-02": "Worksheet 8",
    "practice:calc1-225276-03": "Worksheet 9",
    "practice:calc1-225276-04": "Worksheet 10",
    "practice:calc1-223570": (
        "Class G Practice: Limit Definitions Through Trigonometric Limits"
    ),
    "practice:calc1-224598-01": "Previous Quiz Practice, Version A",
    "practice:calc1-224598-02": "Previous Quiz Practice, Version B",
    "practice:calc1-227486": "Integral Applications Practice, Class E",
    "practice:calc1-227497": "Integral Applications Practice, Class C",
}

TOPIC_META: tuple[tuple[int, str, str, tuple[str, ...], tuple[str, ...]], ...] = (
    (
        1,
        "real-number-system-and-functions",
        "Real Number System and Functions",
        ("slide:calc1-218729",),
        ("practice:calc1-218731-01",),
    ),
    (
        2,
        "function-algebra-and-inverses",
        "Function Algebra and Inverse Functions",
        ("slide:calc1-218730",),
        (),
    ),
    (
        2,
        "limit-definitions-and-theorems",
        "Limit Definitions and Theorems",
        ("slide:calc1-218733",),
        ("material:calc1-218735-02", "practice:calc1-218735-03"),
    ),
    (
        3,
        "continuity-and-transcendental-limits",
        "Continuity and Limits of Transcendental Functions",
        ("slide:calc1-218734",),
        ("practice:calc1-218735-04",),
    ),
    (
        4,
        "infinite-limits-and-asymptotes",
        "Infinite Limits and Asymptotes",
        (),
        ("material:calc1-218735-01",),
    ),
    (
        5,
        "derivative-fundamentals",
        "Derivative Fundamentals and Differentiation Rules",
        ("slide:calc1-218737",),
        ("material:calc1-218739-01", "practice:calc1-218739-04"),
    ),
    (
        6,
        "advanced-derivative-techniques",
        "Advanced Derivative Techniques",
        ("slide:calc1-218738",),
        (
            "material:calc1-218739-02",
            "practice:calc1-218739-05",
            "material:calc1-224488",
            "material:calc1-224489",
            "practice:calc1-224598-01",
            "practice:calc1-224598-02",
        ),
    ),
    (
        7,
        "applications-of-derivatives",
        "Applications of Derivatives",
        ("slide:calc1-218741", "slide:calc1-218742"),
        ("material:calc1-218743-01", "practice:calc1-218743-02"),
    ),
    (
        9,
        "indefinite-integrals",
        "Indefinite Integrals",
        ("slide:calc1-218745",),
        (),
    ),
    (
        10,
        "integration-techniques-basic",
        "Integration Techniques: Substitution, Parts, and Trigonometric Integrals",
        ("slide:calc1-218746",),
        ("practice:calc1-225276-02", "practice:calc1-225276-03"),
    ),
    (
        11,
        "integration-techniques-advanced",
        "Integration Techniques: Trigonometric Substitution and Partial Fractions",
        ("slide:calc1-218747",),
        ("practice:calc1-225276-04",),
    ),
    (
        12,
        "definite-integrals",
        "Definite Integrals and the Fundamental Theorem of Calculus",
        ("slide:calc1-218751", "slide:calc1-218752"),
        ("practice:calc1-218750-01",),
    ),
    (
        13,
        "integral-average-value-and-improper-integrals",
        "Average Value and Improper Integrals",
        (),
        (),
    ),
    (
        13,
        "integral-applications-area-and-volume",
        "Integral Applications: Area and Volume",
        ("slide:calc1-218753",),
        (
            "practice:calc1-218750-02",
            "practice:calc1-227486",
            "practice:calc1-227497",
        ),
    ),
    (
        14,
        "curve-length-and-surface-area",
        "Curve Length and Surface Area of Revolution",
        ("slide:calc1-218754",),
        (),
    ),
)

ILLUSTRATIVE_EDGES = (
    (
        "calc1-w01-real-number-system-and-functions",
        "calc1-w02-function-algebra-and-inverses",
    ),
    (
        "calc1-w01-real-number-system-and-functions",
        "calc1-w02-limit-definitions-and-theorems",
    ),
    (
        "calc1-w02-function-algebra-and-inverses",
        "calc1-w03-continuity-and-transcendental-limits",
    ),
    (
        "calc1-w02-limit-definitions-and-theorems",
        "calc1-w03-continuity-and-transcendental-limits",
    ),
    (
        "calc1-w03-continuity-and-transcendental-limits",
        "calc1-w04-infinite-limits-and-asymptotes",
    ),
    (
        "calc1-w02-limit-definitions-and-theorems",
        "calc1-w05-derivative-fundamentals",
    ),
    (
        "calc1-w03-continuity-and-transcendental-limits",
        "calc1-w05-derivative-fundamentals",
    ),
    (
        "calc1-w05-derivative-fundamentals",
        "calc1-w06-advanced-derivative-techniques",
    ),
    (
        "calc1-w06-advanced-derivative-techniques",
        "calc1-w07-applications-of-derivatives",
    ),
    (
        "calc1-w05-derivative-fundamentals",
        "calc1-w09-indefinite-integrals",
    ),
    (
        "calc1-w09-indefinite-integrals",
        "calc1-w10-integration-techniques-basic",
    ),
    (
        "calc1-w10-integration-techniques-basic",
        "calc1-w11-integration-techniques-advanced",
    ),
    (
        "calc1-w09-indefinite-integrals",
        "calc1-w12-definite-integrals",
    ),
    (
        "calc1-w10-integration-techniques-basic",
        "calc1-w12-definite-integrals",
    ),
    (
        "calc1-w11-integration-techniques-advanced",
        "calc1-w12-definite-integrals",
    ),
    (
        "calc1-w12-definite-integrals",
        "calc1-w13-integral-average-value-and-improper-integrals",
    ),
    (
        "calc1-w12-definite-integrals",
        "calc1-w13-integral-applications-area-and-volume",
    ),
    (
        "calc1-w07-applications-of-derivatives",
        "calc1-w13-integral-applications-area-and-volume",
    ),
    (
        "calc1-w12-definite-integrals",
        "calc1-w14-curve-length-and-surface-area",
    ),
    (
        "calc1-w13-integral-applications-area-and-volume",
        "calc1-w14-curve-length-and-surface-area",
    ),
)

STUDY_VERIFIED_ON = "2026-11-30"
OPENSTAX_BOOK = "https://openstax.org/details/books/calculus-volume-1"
OPENSTAX = "https://openstax.org/books/calculus-volume-1/pages"
MIT_18_01 = "https://ocw.mit.edu/courses/18-01-single-variable-calculus-fall-2006"
MIT_18_01SC = "https://ocw.mit.edu/courses/18-01sc-single-variable-calculus-fall-2010"

BIBLIOGRAPHY = (
    {
        "id": "calc1-openstax-calculus-volume-1",
        "kind": "open_textbook",
        "title": "Calculus Volume 1",
        "authors": [
            "Gilbert Strang",
            "Edwin Herman",
            "Joseph Lakey",
            "Elaine A. Terry",
            "Alfred K. Mulzet",
            "Sheri J. Boyd",
            "Joyati Debnath",
            "Michelle Merriweather",
            "David Smith",
            "Nicoleta Virginia Bila",
            "Valeree Falduto",
            "Kirsten R. Messer",
            "William Radulovich",
            "Erica M. Rutter",
            "David Torain",
            "Catherine Abbott",
            "Julie Levandosky",
            "David McCune",
        ],
        "edition": "Web edition updated July 15, 2026",
        "year": 2016,
        "publisher": "OpenStax, Rice University",
        "url": OPENSTAX_BOOK,
        "publication_ready": True,
    },
    {
        "id": "calc1-mit-18-01-fall-2006",
        "kind": "course_notes",
        "title": "18.01 Single Variable Calculus, Fall 2006",
        "authors": ["David Jerison", "Arthur Mattuck"],
        "year": 2006,
        "publisher": "MIT OpenCourseWare",
        "url": MIT_18_01,
        "publication_ready": True,
    },
    {
        "id": "calc1-mit-18-01sc-fall-2010",
        "kind": "course_notes",
        "title": "18.01SC Single Variable Calculus, Fall 2010",
        "authors": [
            "David Jerison",
            "Arthur Mattuck",
            "Haynes Miller",
            "Benjamin Brubaker",
            "Jeremy Orloff",
            "Heidi Burgiel",
            "Christine Breiner",
            "David Jordan",
            "Joel Lewis",
        ],
        "year": 2010,
        "publisher": "MIT OpenCourseWare",
        "url": MIT_18_01SC,
        "publication_ready": True,
    },
)


reading = partial(_reading, style="full")
exercise = partial(_exercise, style="full")
recommended = partial(_recommended, style="full")


UNASSIGNED_KEYS = (
    "practice:calc1-218739-03",
    "material:calc1-223108",
    "material:calc1-225276-01",
    "practice:calc1-223570",
)

STUDY_BY_TOPIC: dict[str, dict] = {
    "calc1-w01-real-number-system-and-functions": {
        "readings": [
            reading(
                "calc1-w01-read-functions",
                "Functions, domains, and graphs",
                "calc1-openstax-calculus-volume-1",
                "Section 1.1, Functions through Graphs",
                f"{OPENSTAX}/1-1-review-of-functions",
                "Review function notation, domain, range, intercepts, and the vertical line test",
            ),
            reading(
                "calc1-w01-read-function-classes",
                "Basic classes of functions",
                "calc1-openstax-calculus-volume-1",
                "Section 1.2",
                f"{OPENSTAX}/1-2-basic-classes-of-functions",
                "Recognize linear, polynomial, rational, piecewise, and absolute value functions",
            ),
        ],
        "exercises": [
            exercise(
                "calc1-w01-ex-function-fundamentals",
                "Function and graph fundamentals",
                "calc1-openstax-calculus-volume-1",
                "Section 1.1, Exercises 1-35",
                f"{OPENSTAX}/1-1-review-of-functions",
                "Determine domains and ranges, evaluate functions, and interpret graphs",
                kind="textbook",
            ),
            exercise(
                "calc1-w01-ex-mit-graphing",
                "MIT graphing practice",
                "calc1-mit-18-01sc-fall-2010",
                "Section 1A, exercises 1b, 2b, 3a, 3b, 3e, 6b, and 7b",
                f"{MIT_18_01SC}/pages/1.-differentiation/"
                "part-a-definition-and-basic-rules/problem-set-1/",
                "Sketch and transform function graphs while explaining domain restrictions",
            ),
        ],
        "recommended": [
            recommended(
                "calc1-w01-rec-graphing-notes",
                "Graphing functions notes",
                "calc1-mit-18-01-fall-2006",
                f"{MIT_18_01}/resources/g_graphng_fnctns/",
                "Use the course reader as a graphical checklist for intercepts, symmetry, and asymptotes",
            ),
        ],
    },
    "calc1-w02-function-algebra-and-inverses": {
        "readings": [
            reading(
                "calc1-w02-read-composition",
                "Combining and composing functions",
                "calc1-openstax-calculus-volume-1",
                "Section 1.1, Combining Functions and Function Composition",
                f"{OPENSTAX}/1-1-review-of-functions",
                "Form sums, differences, products, quotients, and compositions with careful domain tracking",
            ),
            reading(
                "calc1-w02-read-inverses",
                "Inverse functions",
                "calc1-openstax-calculus-volume-1",
                "Section 1.4, Existence of an Inverse Function through Restricting Domains",
                f"{OPENSTAX}/1-4-inverse-functions",
                "Use one-to-one tests, solve for inverses, and interpret reflection across the line y equals x",
            ),
        ],
        "exercises": [
            exercise(
                "calc1-w02-ex-function-algebra",
                "Function algebra and composition",
                "calc1-openstax-calculus-volume-1",
                "Section 1.1, Exercises 36-48",
                f"{OPENSTAX}/1-1-review-of-functions",
                "Combine functions and compute compositions in both orders with their domains",
                kind="textbook",
            ),
            exercise(
                "calc1-w02-ex-inverse-verification",
                "Inverse function verification",
                "calc1-openstax-calculus-volume-1",
                "Section 1.4, Exercises 183-206",
                f"{OPENSTAX}/1-4-inverse-functions",
                "Find inverses, restrict domains, and verify inverse pairs by composition",
                kind="textbook",
            ),
        ],
        "recommended": [
            recommended(
                "calc1-w02-rec-inverse-derivatives",
                "Implicit differentiation and inverse functions",
                "calc1-mit-18-01sc-fall-2010",
                f"{MIT_18_01SC}/pages/1.-differentiation/"
                "part-b-implicit-differentiation-and-inverse-functions/"
                "session-15-implicit-differentiation-and-inverse-functions/",
                "Connect inverse functions to reflected graphs and reciprocal derivatives before formal differentiation",
            ),
        ],
    },
    "calc1-w02-limit-definitions-and-theorems": {
        "readings": [
            reading(
                "calc1-w03-read-limit-function",
                "The limit of a function",
                "calc1-openstax-calculus-volume-1",
                "Section 2.2",
                f"{OPENSTAX}/2-2-the-limit-of-a-function",
                "Distinguish two-sided and one-sided limits and recognize when a limit does not exist",
            ),
            reading(
                "calc1-w03-read-precise-limit",
                "The precise definition of a limit",
                "calc1-openstax-calculus-volume-1",
                "Section 2.5",
                f"{OPENSTAX}/2-5-the-precise-definition-of-a-limit",
                "Translate epsilon-delta statements into graphical and algebraic proofs",
            ),
        ],
        "exercises": [
            exercise(
                "calc1-w03-ex-limit-laws",
                "Limit laws and the squeeze theorem",
                "calc1-openstax-calculus-volume-1",
                "Section 2.3, Exercises",
                f"{OPENSTAX}/2-3-the-limit-laws",
                "Apply limit laws and the squeeze theorem to algebraic and trigonometric expressions",
                kind="textbook",
            ),
            exercise(
                "calc1-w03-ex-mit-limits",
                "MIT limits and continuity practice",
                "calc1-mit-18-01sc-fall-2010",
                "Section 1D, exercises 1a, 1c, 1d, 1f, 1g, 3a, 3c, 3d, 3e, 6a, and 8a",
                f"{MIT_18_01SC}/pages/1.-differentiation/"
                "part-a-definition-and-basic-rules/problem-set-1/",
                "Compute one-sided limits, classify discontinuities, and determine constants for continuity",
            ),
        ],
        "recommended": [
            recommended(
                "calc1-w03-rec-limit-intuition",
                "Lecture 2: Limits",
                "calc1-mit-18-01-fall-2006",
                f"{MIT_18_01}/resources/lecture-2-limits/",
                "Build numerical and geometric intuition for two-sided limits before formal proofs",
            ),
        ],
    },
    "calc1-w03-continuity-and-transcendental-limits": {
        "readings": [
            reading(
                "calc1-w04-read-continuity",
                "Continuity",
                "calc1-openstax-calculus-volume-1",
                "Section 2.4",
                f"{OPENSTAX}/2-4-continuity",
                "Classify discontinuities and use continuity to extend functions and apply the intermediate value theorem",
            ),
            reading(
                "calc1-w04-read-trig-limits",
                "Limits of sine and cosine",
                "calc1-mit-18-01sc-fall-2010",
                "Session 8, video excerpts 1-2",
                f"{MIT_18_01SC}/pages/1.-differentiation/"
                "part-a-definition-and-basic-rules/session-8-limits-of-sine-and-cosine/",
                "Derive the fundamental trigonometric limits from the unit circle and linear approximation",
            ),
        ],
        "exercises": [
            exercise(
                "calc1-w04-ex-continuity",
                "Continuity and discontinuity",
                "calc1-openstax-calculus-volume-1",
                "Section 2.4, Exercises",
                f"{OPENSTAX}/2-4-continuity",
                "Test continuity at a point, remove discontinuities, and reason with the intermediate value theorem",
                kind="textbook",
            ),
            exercise(
                "calc1-w04-ex-trig-limit",
                "Trigonometric limit practice",
                "calc1-mit-18-01sc-fall-2010",
                "Section 1J, exercise 2",
                f"{MIT_18_01SC}/pages/1.-differentiation/"
                "part-a-definition-and-basic-rules/problem-set-1/",
                "Derive a trigonometric limit by relating it to the derivative of cosine",
            ),
        ],
        "recommended": [
            recommended(
                "calc1-w04-rec-sinc-retrieval",
                "The function sinc as a retrieval check",
                "calc1-mit-18-01sc-fall-2010",
                f"{MIT_18_01SC}/resources/mit18_01scf10_ex08prb/",
                "Attempt the worked sinc problem before comparing it with the official solution",
            ),
        ],
    },
    "calc1-w04-infinite-limits-and-asymptotes": {
        "readings": [
            reading(
                "calc1-w05-read-limits-infinity",
                "Limits at infinity and asymptotes",
                "calc1-openstax-calculus-volume-1",
                "Section 4.6",
                f"{OPENSTAX}/4-6-limits-at-infinity-and-asymptotes",
                "Analyze end behavior and identify horizontal, vertical, and oblique asymptotes",
            ),
            reading(
                "calc1-w05-read-rational-graphs",
                "Sketching graphs of polynomials and rational functions",
                "calc1-mit-18-01sc-fall-2010",
                "Session 27",
                f"{MIT_18_01SC}/pages/unit-2-applications-of-differentiation/"
                "part-a-approximation-and-curve-sketching/"
                "session-27-sketching-graphs-i-polynomials-and-rational-functions/",
                "Use intercepts, sign charts, and vertical asymptotes to organize a rational graph",
            ),
        ],
        "exercises": [
            exercise(
                "calc1-w05-ex-asymptotes",
                "Asymptotes and end behavior",
                "calc1-openstax-calculus-volume-1",
                "Section 4.6, Exercises 251-293",
                f"{OPENSTAX}/4-6-limits-at-infinity-and-asymptotes",
                "Evaluate limits at infinity and construct or identify vertical and horizontal asymptotes",
                kind="textbook",
            ),
            exercise(
                "calc1-w05-ex-mit-curve-sketching",
                "MIT curve sketching practice",
                "calc1-mit-18-01sc-fall-2010",
                "Section 2B, exercises 2a, 2e, 2h, 4, 6a, 6b, 7a, and 7b",
                f"{MIT_18_01SC}/pages/unit-2-applications-of-differentiation/"
                "part-a-approximation-and-curve-sketching/problem-set-3/",
                "Produce complete rational-function sketches that explain asymptotic behavior",
            ),
        ],
        "recommended": [
            recommended(
                "calc1-w05-rec-curve-sketching-video",
                "Lecture 10: Curve Sketching",
                "calc1-mit-18-01-fall-2006",
                f"{MIT_18_01}/resources/lecture-10-curve-sketching/",
                "Watch a complete graph analysis to connect asymptotes with derivative sign information",
            ),
        ],
    },
    "calc1-w05-derivative-fundamentals": {
        "readings": [
            reading(
                "calc1-w06-read-derivative-definition",
                "Defining the derivative",
                "calc1-openstax-calculus-volume-1",
                "Section 3.1",
                f"{OPENSTAX}/3-1-defining-the-derivative",
                "Move from average rate of change to the derivative as a limit and tangent-line slope",
            ),
            reading(
                "calc1-w06-read-differentiation-rules",
                "Differentiation rules",
                "calc1-openstax-calculus-volume-1",
                "Section 3.3",
                f"{OPENSTAX}/3-3-differentiation-rules",
                "Apply the power, constant multiple, sum, product, and quotient rules",
            ),
        ],
        "exercises": [
            exercise(
                "calc1-w06-ex-derivative-definition",
                "Derivatives from the limit definition",
                "calc1-openstax-calculus-volume-1",
                "Section 3.1, Exercises",
                f"{OPENSTAX}/3-1-defining-the-derivative",
                "Compute derivatives from first principles and interpret tangent-line behavior",
                kind="textbook",
            ),
            exercise(
                "calc1-w06-ex-mit-derivative-rules",
                "MIT slope and differentiation practice",
                "calc1-mit-18-01sc-fall-2010",
                "Sections 1C and 1E, exercises 1C-1a, 1C-3a, 1C-3b, 1E-1a, 1E-1c, 1E-3, and 1E-4b",
                f"{MIT_18_01SC}/pages/1.-differentiation/"
                "part-a-definition-and-basic-rules/problem-set-1/",
                "Combine limit-definition reasoning with polynomial, product, and quotient rules",
            ),
        ],
        "recommended": [
            recommended(
                "calc1-w06-rec-derivative-video",
                "Lecture 3: Derivatives",
                "calc1-mit-18-01-fall-2006",
                f"{MIT_18_01}/resources/lecture-3-derivatives/",
                "See secant lines become tangent lines and connect the limit definition to the power rule",
            ),
        ],
    },
    "calc1-w06-advanced-derivative-techniques": {
        "readings": [
            reading(
                "calc1-w07-read-chain-rule",
                "The chain rule",
                "calc1-openstax-calculus-volume-1",
                "Section 3.6",
                f"{OPENSTAX}/3-6-the-chain-rule",
                "Differentiate nested functions and combine the chain rule with product and quotient rules",
            ),
            reading(
                "calc1-w07-read-inverse-derivatives",
                "Derivatives of inverse functions",
                "calc1-openstax-calculus-volume-1",
                "Section 3.7",
                f"{OPENSTAX}/3-7-derivatives-of-inverse-functions",
                "Differentiate inverse trigonometric functions and use the reciprocal derivative relationship",
            ),
            reading(
                "calc1-w07-read-implicit-differentiation",
                "Implicit differentiation",
                "calc1-openstax-calculus-volume-1",
                "Section 3.8",
                f"{OPENSTAX}/3-8-implicit-differentiation",
                "Find tangent slopes for curves defined by equations rather than explicit functions",
            ),
            reading(
                "calc1-w07-read-exponential-log-derivatives",
                "Derivatives of exponential and logarithmic functions",
                "calc1-openstax-calculus-volume-1",
                "Section 3.9",
                f"{OPENSTAX}/3-9-derivatives-of-exponential-and-logarithmic-functions",
                "Apply logarithmic differentiation and derivative rules for general bases",
            ),
        ],
        "exercises": [
            exercise(
                "calc1-w07-ex-chain-rule",
                "Chain rule practice",
                "calc1-openstax-calculus-volume-1",
                "Section 3.6, Exercises",
                f"{OPENSTAX}/3-6-the-chain-rule",
                "Differentiate composite algebraic, trigonometric, exponential, and logarithmic functions",
                kind="textbook",
            ),
            exercise(
                "calc1-w07-ex-implicit-differentiation",
                "Implicit differentiation practice",
                "calc1-openstax-calculus-volume-1",
                "Section 3.8, Exercises",
                f"{OPENSTAX}/3-8-implicit-differentiation",
                "Compute first and second derivatives for implicitly defined curves",
                kind="textbook",
            ),
            exercise(
                "calc1-w07-ex-mit-advanced-derivatives",
                "MIT advanced differentiation practice",
                "calc1-mit-18-01sc-fall-2010",
                "Sections 1F and 1I, exercises 1F-3, 1F-5, 1F-8a, 1F-8c, 1I-1c, 1I-1d, 1I-1e, 1I-1f, 1I-1m, and 1I-4a",
                f"{MIT_18_01SC}/pages/1.-differentiation/"
                "part-b-implicit-differentiation-and-inverse-functions/problem-set-2/",
                "Mix chain-rule, implicit, exponential, and logarithmic differentiation in one set",
            ),
        ],
        "recommended": [
            recommended(
                "calc1-w07-rec-implicit-video",
                "Session 13: Implicit differentiation",
                "calc1-mit-18-01sc-fall-2010",
                f"{MIT_18_01SC}/pages/1.-differentiation/"
                "part-b-implicit-differentiation-and-inverse-functions/"
                "session-13-implicit-differentiation/",
                "Watch worked implicit-curve examples to choose dy/dx steps without solving for y",
            ),
        ],
    },
    "calc1-w07-applications-of-derivatives": {
        "readings": [
            reading(
                "calc1-w08-read-related-rates",
                "Related rates",
                "calc1-openstax-calculus-volume-1",
                "Section 4.1",
                f"{OPENSTAX}/4-1-related-rates",
                "Model changing quantities with implicit equations and differentiate with respect to time",
            ),
            reading(
                "calc1-w08-read-maxima-minima",
                "Maxima and minima",
                "calc1-openstax-calculus-volume-1",
                "Section 4.3",
                f"{OPENSTAX}/4-3-maxima-and-minima",
                "Locate local and absolute extrema using critical points and endpoint analysis",
            ),
            reading(
                "calc1-w08-read-optimization",
                "Applied optimization problems",
                "calc1-openstax-calculus-volume-1",
                "Section 4.7",
                f"{OPENSTAX}/4-7-applied-optimization-problems",
                "Build an objective function, impose constraints, and verify the optimal solution in context",
            ),
        ],
        "exercises": [
            exercise(
                "calc1-w08-ex-mit-related-rates",
                "MIT related rates practice",
                "calc1-mit-18-01sc-fall-2010",
                "Section 2E, exercises 2, 3, 5, and 7",
                f"{MIT_18_01SC}/pages/unit-2-applications-of-differentiation/"
                "part-b-optimization-related-rates-and-newtons-method/problem-set-4/",
                "Differentiate geometric and physical models and interpret the resulting rates",
            ),
            exercise(
                "calc1-w08-ex-mit-max-min",
                "MIT max-min practice",
                "calc1-mit-18-01sc-fall-2010",
                "Section 2C, exercises 1, 2, 4, 10, and 13",
                f"{MIT_18_01SC}/pages/unit-2-applications-of-differentiation/"
                "part-b-optimization-related-rates-and-newtons-method/problem-set-4/",
                "Find extrema on closed intervals and justify classifications with derivative tests",
            ),
            exercise(
                "calc1-w08-ex-graph-shape",
                "Derivatives and the shape of a graph",
                "calc1-openstax-calculus-volume-1",
                "Section 4.5, Exercises",
                f"{OPENSTAX}/4-5-derivatives-and-the-shape-of-a-graph",
                "Use first and second derivative tests to identify extrema and inflection points",
                kind="textbook",
            ),
        ],
        "recommended": [
            recommended(
                "calc1-w08-rec-related-rates-video",
                "Lecture 12: Related Rates",
                "calc1-mit-18-01-fall-2006",
                f"{MIT_18_01}/resources/lecture-12-related-rates/",
                "Watch the full modeling workflow from a geometric relationship to a rate equation",
            ),
            recommended(
                "calc1-w08-rec-optimization-video",
                "Session 29: Optimization Problems",
                "calc1-mit-18-01sc-fall-2010",
                f"{MIT_18_01SC}/pages/unit-2-applications-of-differentiation/"
                "part-b-optimization-related-rates-and-newtons-method/"
                "session-29-optimization-problems/",
                "Practice identifying the objective, constraint, and feasible domain before differentiating",
            ),
        ],
    },
    "calc1-w09-indefinite-integrals": {
        "readings": [
            reading(
                "calc1-w09-read-antiderivatives",
                "Antiderivatives",
                "calc1-openstax-calculus-volume-1",
                "Section 4.10",
                f"{OPENSTAX}/4-10-antiderivatives",
                "Reverse differentiation rules and account for the arbitrary constant in every antiderivative",
            ),
            reading(
                "calc1-w09-read-integration-formulas",
                "Integration formulas and the net change theorem",
                "calc1-openstax-calculus-volume-1",
                "Section 5.4",
                f"{OPENSTAX}/5-4-integration-formulas-and-the-net-change-theorem",
                "Organize standard antiderivatives and connect rates of change to accumulated change",
            ),
        ],
        "exercises": [
            exercise(
                "calc1-w09-ex-antiderivatives",
                "Indefinite integration practice",
                "calc1-openstax-calculus-volume-1",
                "Section 4.10, Exercises",
                f"{OPENSTAX}/4-10-antiderivatives",
                "Find families of antiderivatives and check results by differentiation",
                kind="textbook",
            ),
            exercise(
                "calc1-w09-ex-mit-indefinite",
                "MIT indefinite integration practice",
                "calc1-mit-18-01sc-fall-2010",
                "Section 3A, exercises 1d, 1e, 2a, 2c, 2e, 2g, 2i, 2k, 3a, 3c, 3e, and 3g",
                f"{MIT_18_01SC}/pages/unit-2-applications-of-differentiation/"
                "part-c-mean-value-theorem-antiderivatives-and-differential-equations/"
                "problem-set-5/",
                "Integrate elementary functions and solve simple initial-value problems",
            ),
        ],
        "recommended": [
            recommended(
                "calc1-w09-rec-antiderivative-video",
                "Lecture 15: Antiderivatives",
                "calc1-mit-18-01-fall-2006",
                f"{MIT_18_01}/resources/lecture-15-antiderivatives/",
                "Practice reversing derivative rules and checking each antiderivative by differentiation",
            ),
        ],
    },
    "calc1-w10-integration-techniques-basic": {
        "readings": [
            reading(
                "calc1-w10-read-substitution",
                "Substitution",
                "calc1-openstax-calculus-volume-1",
                "Section 5.5",
                f"{OPENSTAX}/5-5-substitution",
                "Recognize chain-rule patterns and change variables for indefinite and definite integrals",
            ),
            reading(
                "calc1-w10-read-trig-powers",
                "Trigonometric powers with odd exponents",
                "calc1-mit-18-01sc-fall-2010",
                "Session 68",
                f"{MIT_18_01SC}/pages/unit-4-techniques-of-integration/"
                "part-a-trigonometric-powers-trigonometric-substitution-and-completing-the-square/"
                "session-68-integral-of-sin-n-x-cos-m-x-odd-exponents/",
                "Choose a substitution by inspecting the parity of sine and cosine powers",
            ),
            reading(
                "calc1-w10-read-parts",
                "Integration by parts",
                "calc1-mit-18-01sc-fall-2010",
                "Session 76",
                f"{MIT_18_01SC}/pages/unit-4-techniques-of-integration/"
                "part-b-partial-fractions-integration-by-parts-arc-length-and-surface-area/"
                "session-76-integration-by-parts/",
                "Select u and dv strategically and recognize when repeated parts or reduction formulas help",
            ),
        ],
        "exercises": [
            exercise(
                "calc1-w10-ex-substitution",
                "Substitution practice",
                "calc1-openstax-calculus-volume-1",
                "Section 5.5, Exercises 261-287",
                f"{OPENSTAX}/5-5-substitution",
                "Choose and execute substitutions for algebraic and trigonometric integrands",
                kind="textbook",
            ),
            exercise(
                "calc1-w10-ex-mit-trig-substitution",
                "MIT substitution and trigonometric integrals",
                "calc1-mit-18-01sc-fall-2010",
                "Sections 5B and 5C, exercises 5B-9, 5B-11, 5B-13, 5B-16, 5C-5, 5C-7, 5C-9, and 5C-11",
                f"{MIT_18_01SC}/pages/unit-4-techniques-of-integration/"
                "part-a-trigonometric-powers-trigonometric-substitution-and-completing-the-square/"
                "problem-set-9/",
                "Combine direct substitution with parity and power-reduction strategies",
            ),
            exercise(
                "calc1-w10-ex-mit-parts",
                "MIT integration by parts practice",
                "calc1-mit-18-01sc-fall-2010",
                "Section 5F, exercises 1a, 2d, 2b, and 3",
                f"{MIT_18_01SC}/pages/unit-4-techniques-of-integration/"
                "part-b-partial-fractions-integration-by-parts-arc-length-and-surface-area/"
                "problem-set-10/",
                "Apply integration by parts and a reduction formula to cyclic integrals",
            ),
        ],
        "recommended": [
            recommended(
                "calc1-w10-rec-trig-strategy-video",
                "Lecture 27: Trig Integrals",
                "calc1-mit-18-01-fall-2006",
                f"{MIT_18_01}/resources/lecture-27-trig-integrals/",
                "Compare parity and power-reduction strategies before committing to a substitution",
            ),
        ],
    },
    "calc1-w11-integration-techniques-advanced": {
        "readings": [
            reading(
                "calc1-w11-read-trig-substitution",
                "Trigonometric substitution",
                "calc1-mit-18-01sc-fall-2010",
                "Session 72",
                f"{MIT_18_01SC}/pages/unit-4-techniques-of-integration/"
                "part-a-trigonometric-powers-trigonometric-substitution-and-completing-the-square/"
                "session-72-trig-substitution/",
                "Match radical forms to sine, tangent, or secant substitutions and simplify the resulting integral",
            ),
            reading(
                "calc1-w11-read-partial-fractions",
                "Integration by partial fractions",
                "calc1-mit-18-01sc-fall-2010",
                "Session 74",
                f"{MIT_18_01SC}/pages/unit-4-techniques-of-integration/"
                "part-b-partial-fractions-integration-by-parts-arc-length-and-surface-area/"
                "session-74-integration-by-partial-fractions/",
                "Decompose proper rational functions into linear and irreducible quadratic factors",
            ),
        ],
        "exercises": [
            exercise(
                "calc1-w11-ex-mit-inverse-substitution",
                "MIT inverse substitution practice",
                "calc1-mit-18-01sc-fall-2010",
                "Section 5D, exercises 1, 2, 7, and 10",
                f"{MIT_18_01SC}/pages/unit-4-techniques-of-integration/"
                "part-a-trigonometric-powers-trigonometric-substitution-and-completing-the-square/"
                "problem-set-9/",
                "Select trigonometric substitutions and rewrite limits when the integrals are definite",
            ),
            exercise(
                "calc1-w11-ex-mit-partial-fractions",
                "MIT partial fractions practice",
                "calc1-mit-18-01sc-fall-2010",
                "Section 5E, exercises 2, 3, 5, 6, and 10h",
                f"{MIT_18_01SC}/pages/unit-4-techniques-of-integration/"
                "part-b-partial-fractions-integration-by-parts-arc-length-and-surface-area/"
                "problem-set-10/",
                "Use polynomial division, factor matching, and completing the square before integration",
            ),
        ],
        "recommended": [
            recommended(
                "calc1-w11-rec-partial-fractions-video",
                "Lecture 29: Partial Fractions",
                "calc1-mit-18-01-fall-2006",
                f"{MIT_18_01}/resources/lecture-29-partial-fractions/",
                "See how factoring and coefficient matching turn a rational integrand into simpler terms",
            ),
        ],
    },
    "calc1-w12-definite-integrals": {
        "readings": [
            reading(
                "calc1-w12-read-riemann-sums",
                "Approximating areas",
                "calc1-openstax-calculus-volume-1",
                "Section 5.1",
                f"{OPENSTAX}/5-1-approximating-areas",
                "Approximate signed area with left, right, midpoint, and other Riemann sums",
            ),
            reading(
                "calc1-w12-read-definite-integral",
                "The definite integral",
                "calc1-openstax-calculus-volume-1",
                "Section 5.2",
                f"{OPENSTAX}/5-2-the-definite-integral",
                "Define the definite integral as a limit of sums and apply its geometric properties",
            ),
            reading(
                "calc1-w12-read-fundamental-theorem",
                "The fundamental theorem of calculus",
                "calc1-openstax-calculus-volume-1",
                "Section 5.3",
                f"{OPENSTAX}/5-3-the-fundamental-theorem-of-calculus",
                "Connect accumulation functions with antiderivatives and evaluate definite integrals",
            ),
        ],
        "exercises": [
            exercise(
                "calc1-w12-ex-definite-integral",
                "Definite integral properties",
                "calc1-openstax-calculus-volume-1",
                "Section 5.2, Exercises",
                f"{OPENSTAX}/5-2-the-definite-integral",
                "Compute signed area and use additivity, comparison, and symmetry properties",
                kind="textbook",
            ),
            exercise(
                "calc1-w12-ex-mit-definite",
                "MIT definite integral practice",
                "calc1-mit-18-01sc-fall-2010",
                "Section 3B, exercises 2a, 2b, 3b, 4a, and 5",
                f"{MIT_18_01SC}/pages/unit-3-the-definite-integral-and-its-applications/"
                "part-a-definition-of-the-definite-integral-and-first-fundamental-theorem/"
                "problem-set-6/",
                "Evaluate definite integrals from sums, geometry, and antiderivatives",
            ),
            exercise(
                "calc1-w12-ex-mit-ftc",
                "MIT fundamental theorem practice",
                "calc1-mit-18-01sc-fall-2010",
                "Section 3C, exercises 1, 2a, 3a, and 5a",
                f"{MIT_18_01SC}/pages/unit-3-the-definite-integral-and-its-applications/"
                "part-a-definition-of-the-definite-integral-and-first-fundamental-theorem/"
                "problem-set-6/",
                "Differentiate accumulation functions and apply the second fundamental theorem",
            ),
        ],
        "recommended": [
            recommended(
                "calc1-w12-rec-definite-video",
                "Lecture 18: Definite Integrals",
                "calc1-mit-18-01-fall-2006",
                f"{MIT_18_01}/resources/lecture-18-definite-integrals/",
                "Connect Riemann sums to signed area before applying antiderivatives",
            ),
        ],
    },
    "calc1-w13-integral-average-value-and-improper-integrals": {
        "readings": [
            reading(
                "calc1-w13-read-average-value",
                "Average value of a function",
                "calc1-openstax-calculus-volume-1",
                "Section 5.2, Average Value of a Function",
                f"{OPENSTAX}/5-2-the-definite-integral",
                "Interpret the average value as total signed area divided by interval length",
            ),
            reading(
                "calc1-w13-read-improper-integrals",
                "Improper integrals",
                "calc1-mit-18-01sc-fall-2010",
                "Session 91, video excerpts 1-4",
                f"{MIT_18_01SC}/pages/unit-5-exploring-the-infinite/"
                "part-a-lhospitals-rule-and-improper-integrals/session-91-improper-integrals/",
                "Set convergence tests for infinite intervals and integrable singularities",
            ),
            reading(
                "calc1-w13-read-integral-comparison",
                "Integral comparison",
                "calc1-mit-18-01sc-fall-2010",
                "Session 92",
                f"{MIT_18_01SC}/pages/unit-5-exploring-the-infinite/"
                "part-a-lhospitals-rule-and-improper-integrals/session-92-integral-comparison/",
                "Use direct and limit comparison to decide convergence without evaluating the integral",
            ),
        ],
        "exercises": [
            exercise(
                "calc1-w13-ex-mit-average-value",
                "MIT average value practice",
                "calc1-mit-18-01sc-fall-2010",
                "Section 4D, exercises 2, 3, and 5",
                f"{MIT_18_01SC}/pages/unit-3-the-definite-integral-and-its-applications/"
                "part-c-average-value-probability-and-numerical-integration/problem-set-8/",
                "Compute average values and locate points guaranteed by the mean value theorem for integrals",
            ),
            exercise(
                "calc1-w13-ex-mit-improper",
                "MIT improper integral convergence practice",
                "calc1-mit-18-01-fall-2006",
                "Problem Set 8B, Part II, problem 1b-1e",
                f"{MIT_18_01}/ps8b.pdf",
                "Use limit comparison and integration by parts to establish convergence and evaluate a family of improper integrals",
            ),
        ],
        "recommended": [
            recommended(
                "calc1-w13-rec-average-value-video",
                "Session 60: Integrals and Averages",
                "calc1-mit-18-01sc-fall-2010",
                f"{MIT_18_01SC}/pages/unit-3-the-definite-integral-and-its-applications/"
                "part-c-average-value-probability-and-numerical-integration/"
                "session-60-integrals-and-averages/",
                "Interpret average value as a rectangle with the same signed area on the same interval",
            ),
            recommended(
                "calc1-w13-rec-improper-video",
                "Lecture 36: Improper Integrals",
                "calc1-mit-18-01-fall-2006",
                f"{MIT_18_01}/resources/lecture-36-improper-integrals/",
                "Watch convergence tests applied to infinite intervals and singularities",
            ),
        ],
    },
    "calc1-w13-integral-applications-area-and-volume": {
        "readings": [
            reading(
                "calc1-w14-read-area-between-curves",
                "Areas between curves",
                "calc1-openstax-calculus-volume-1",
                "Section 6.1",
                f"{OPENSTAX}/6-1-areas-between-curves",
                "Set up integrals for regions bounded by curves in x or y and account for changing boundaries",
            ),
            reading(
                "calc1-w14-read-volumes-slicing",
                "Determining volumes by slicing",
                "calc1-openstax-calculus-volume-1",
                "Section 6.2",
                f"{OPENSTAX}/6-2-determining-volumes-by-slicing",
                "Integrate cross-sectional areas and distinguish disks from washers",
            ),
            reading(
                "calc1-w14-read-cylindrical-shells",
                "Volumes of revolution by cylindrical shells",
                "calc1-openstax-calculus-volume-1",
                "Section 6.3",
                f"{OPENSTAX}/6-3-volumes-of-revolution-cylindrical-shells",
                "Choose shells when they simplify the integral and compare them with slicing methods",
            ),
        ],
        "exercises": [
            exercise(
                "calc1-w14-ex-area-between-curves",
                "Area between curves practice",
                "calc1-openstax-calculus-volume-1",
                "Section 6.1, Exercises",
                f"{OPENSTAX}/6-1-areas-between-curves",
                "Find bounded areas and decide when the region must be split at intersection points",
                kind="textbook",
            ),
            exercise(
                "calc1-w14-ex-mit-slicing",
                "MIT slicing and revolution practice",
                "calc1-mit-18-01sc-fall-2010",
                "Section 4B, exercise 2 parts 1e and 1g, and exercise 5",
                f"{MIT_18_01SC}/pages/unit-3-the-definite-integral-and-its-applications/"
                "part-b-second-fundamental-theorem-areas-volumes/problem-set-7/",
                "Build cross-sectional models and compute volumes of revolution",
            ),
            exercise(
                "calc1-w14-ex-mit-shells",
                "MIT cylindrical shells practice",
                "calc1-mit-18-01sc-fall-2010",
                "Section 4C, exercises 2 and 3",
                f"{MIT_18_01SC}/pages/unit-3-the-definite-integral-and-its-applications/"
                "part-b-second-fundamental-theorem-areas-volumes/problem-set-7/",
                "Set up shell integrals around horizontal and vertical axes",
            ),
        ],
        "recommended": [
            recommended(
                "calc1-w14-rec-volume-video",
                "Lecture 22: Volumes",
                "calc1-mit-18-01-fall-2006",
                f"{MIT_18_01}/resources/lecture-22-volumes/",
                "Visualize disks, washers, and shells before choosing an integration variable",
            ),
        ],
    },
    "calc1-w14-curve-length-and-surface-area": {
        "readings": [
            reading(
                "calc1-w15-read-arc-length-surface-area",
                "Arc length of a curve and surface area",
                "calc1-openstax-calculus-volume-1",
                "Section 6.4",
                f"{OPENSTAX}/6-4-arc-length-of-a-curve-and-surface-area",
                "Derive and apply arc-length and surface-area integrals for smooth curves",
            ),
            reading(
                "calc1-w15-read-mit-arc-length",
                "Computing the length of a curve",
                "calc1-mit-18-01sc-fall-2010",
                "Session 78",
                f"{MIT_18_01SC}/pages/unit-4-techniques-of-integration/"
                "part-b-partial-fractions-integration-by-parts-arc-length-and-surface-area/"
                "session-78-computing-the-length-of-a-curve/",
                "Connect polygonal approximation to the arc-length integrand",
            ),
            reading(
                "calc1-w15-read-mit-surface-area",
                "Surface area",
                "calc1-mit-18-01sc-fall-2010",
                "Session 79",
                f"{MIT_18_01SC}/pages/unit-4-techniques-of-integration/"
                "part-b-partial-fractions-integration-by-parts-arc-length-and-surface-area/"
                "session-79-surface-area/",
                "Rotate curve elements to derive the surface-area formula and compare axes of revolution",
            ),
        ],
        "exercises": [
            exercise(
                "calc1-w15-ex-arc-length-surface-area",
                "Arc length and surface area practice",
                "calc1-openstax-calculus-volume-1",
                "Section 6.4, Exercises",
                f"{OPENSTAX}/6-4-arc-length-of-a-curve-and-surface-area",
                "Compute curve lengths and surface areas for functions of x and y",
                kind="textbook",
            ),
            exercise(
                "calc1-w15-ex-mit-final-arc-length",
                "MIT practice final arc length problem",
                "calc1-mit-18-01-fall-2006",
                "Practice Final Exam, Problem 11a",
                f"{MIT_18_01}/prfinal.pdf",
                "Set up the arc-length integral for a parabolic suspension cable",
                kind="past_exam",
            ),
            exercise(
                "calc1-w15-ex-mit-cap-surface-area",
                "MIT spherical cap surface area problem",
                "calc1-mit-18-01-fall-2006",
                "Problem Set 8B, Part II, problem 2b",
                f"{MIT_18_01}/ps8b.pdf",
                "Derive a surface-area formula and check the empty, hemisphere, and full-sphere cases",
            ),
        ],
        "recommended": [
            recommended(
                "calc1-w15-rec-parametric-video",
                "Lecture 31: Parametric Equations",
                "calc1-mit-18-01-fall-2006",
                f"{MIT_18_01}/resources/lecture-31-parametric-equations/",
                "Watch the parametric perspective to understand the arc-length integrand before rotating a curve",
            ),
        ],
    },
}

FILE_IDENTITY = re.compile(r"(?P<id>\d+)(?:-(?P<position>\d{2}))?-.+")


def pointer_kind(row: dict[str, str]) -> str:
    """Classify slides, worksheets, practice sets, notes, and other documents."""
    if row["kind"] == "slides":
        return "slide"
    if row["kind"] == "practice":
        return "practice"
    if row["kind"] == "materials":
        if re.search(r"\bworksheet\b", row["source_name"], flags=re.IGNORECASE):
            return "practice"
        return "material"
    raise ValueError(f"unsupported material category: {row['kind']}")


def material_key(row: dict[str, str]) -> str:
    """Return a stable opaque key without copying a source title or URL."""
    match = FILE_IDENTITY.fullmatch(row["file"])
    if match is None:
        raise ValueError(f"unrecognized archive filename: {row['file']}")
    source_id = match.group("id")
    position = match.group("position")
    if row["module"] == "folder":
        if position is None:
            raise ValueError(f"folder member has no position: {row['file']}")
        source_id = f"{source_id}-{position}"
    return f"{pointer_kind(row)}:calc1-{source_id}"


def read_inventory() -> tuple[list[dict[str, str]], dict[str, dict[str, str]]]:
    """Read and verify every local document and its text sidecar."""
    with FILES_CSV.open(newline="", encoding="utf-8") as handle:
        rows = list(csv.DictReader(handle))
    counts = Counter(row["kind"] for row in rows)
    if dict(counts) != EXPECTED_FILE_COUNTS:
        raise ValueError(f"unexpected archive counts: {dict(counts)}")
    if any(row["course"] != "kalkulus-1" for row in rows):
        raise ValueError("file inventory contains another course")

    materials: dict[str, dict[str, str]] = {}
    for row in rows:
        relative = Path(row["kind"]) / row["file"]
        if relative.is_absolute() or ".." in relative.parts:
            raise ValueError(f"unsafe archive path: {relative}")
        source = ARCHIVE / relative
        sidecar = source.with_suffix(".txt")
        if not source.is_file() or not sidecar.is_file() or sidecar.stat().st_size == 0:
            raise ValueError(f"missing local document or sidecar: {relative}")
        if row["kind"] not in {"slides", "materials", "practice"}:
            continue
        key = material_key(row)
        if key in materials:
            raise ValueError(f"duplicate material key: {key}")
        materials[key] = row
    return rows, materials


def validate_link_inventory(rows: list[dict[str, str]]) -> None:
    """Match archived resources, folder members, and attachments to link items."""
    data = json.loads(COURSE_LINKS.read_text(encoding="utf-8"))
    items = data["items"]
    counts = Counter(item["module"] for item in items)
    if dict(counts) != EXPECTED_LINK_COUNTS or data["counts"] != EXPECTED_LINK_COUNTS:
        raise ValueError("course-link inventory counts do not match the reviewed scope")
    by_id = {item["id"]: item for item in items}
    if len(by_id) != len(items):
        raise ValueError("course-link inventory contains duplicate item ids")

    resource_rows = [row for row in rows if row["module"] == "resource"]
    resource_ids = {item["id"] for item in items if item["module"] == "resource"}
    if {row["source_id"] for row in resource_rows} != resource_ids:
        raise ValueError("local resources do not match the course-link inventory")
    for row in resource_rows:
        item = by_id[row["source_id"]]
        if item["name"] != f"{row['source_name']} File":
            raise ValueError(f"resource label mismatch for {row['source_id']}")

    folder_rows: dict[str, list[dict[str, str]]] = defaultdict(list)
    for row in rows:
        if row["module"] == "folder":
            folder_rows[row["source_id"]].append(row)
    folder_ids = {item["id"] for item in items if item["module"] == "folder"}
    if set(folder_rows) != folder_ids:
        raise ValueError("local folders do not match the course-link inventory")
    for source_id, members in folder_rows.items():
        local_names = [row["source_name"] for row in members]
        link_names = [item["name"] for item in by_id[source_id]["files"]]
        if local_names != link_names:
            raise ValueError(f"folder member mismatch for {source_id}")

    assignment_ids = {item["id"] for item in items if item["module"] == "assign"}
    attachments = [row for row in rows if row["module"] == "assign"]
    if len(attachments) != 2 or any(
        row["source_id"] not in assignment_ids for row in attachments
    ):
        raise ValueError("local assignment attachments do not match the inventory")


def validate_syllabus() -> None:
    """Confirm that the reviewed syllabus is present and identifies this course."""
    text = SYLLABUS.read_text(encoding="utf-8")
    if "CSGE601012" not in text or "2026/2027" not in text:
        raise ValueError("local syllabus does not match the curated course metadata")


def validate_material_keys(materials: dict[str, dict[str, str]]) -> None:
    """Require complete, unique, and disjoint assigned and unassigned coverage."""
    assigned = [
        key
        for _, _, _, slide_keys, supporting_keys in TOPIC_META
        for key in (*slide_keys, *supporting_keys)
    ]
    if len(assigned) != len(set(assigned)):
        raise ValueError("a material is assigned more than once")
    if len(UNASSIGNED_KEYS) != len(set(UNASSIGNED_KEYS)):
        raise ValueError("an unassigned material is listed more than once")
    if set(assigned) & set(UNASSIGNED_KEYS):
        raise ValueError("assigned and unassigned materials overlap")
    if set(assigned) | set(UNASSIGNED_KEYS) != set(materials):
        raise ValueError("material coverage does not match the local inventory")
    if set(MATERIAL_TITLES) != set(materials):
        raise ValueError("sanitized material titles do not match the local inventory")
    for key, row in materials.items():
        if not key.startswith(f"{pointer_kind(row)}:"):
            raise ValueError(f"material key has the wrong category: {key}")


def validate_study_content() -> None:
    """Require complete, unique, and publicly linked Study coverage."""
    expected_topics = {
        f"calc1-w{week:02d}-{slug}" for week, slug, _, _, _ in TOPIC_META
    }
    if set(STUDY_BY_TOPIC) != expected_topics:
        raise ValueError("Study mappings do not match the curated topic list")

    bibliography = {entry["id"]: entry for entry in BIBLIOGRAPHY}
    if len(bibliography) != len(BIBLIOGRAPHY) or len(bibliography) < 3:
        raise ValueError("Study requires at least three unique bibliography entries")
    for entry in bibliography.values():
        if not entry["publication_ready"] or not entry["url"].startswith("https://"):
            raise ValueError(
                f"unpublished or non-HTTPS bibliography entry: {entry['id']}"
            )

    seen_ids: set[str] = set()
    minimums = {"readings": 2, "exercises": 2, "recommended": 1}
    for topic_id, study in STUDY_BY_TOPIC.items():
        for section, minimum in minimums.items():
            items = study.get(section, [])
            if len(items) < minimum:
                raise ValueError(f"{topic_id} has too few published {section}")
            for item in items:
                item_id = item["id"]
                if not item_id.startswith("calc1-") or item_id in seen_ids:
                    raise ValueError(f"invalid or duplicate Study item id: {item_id}")
                seen_ids.add(item_id)
                if not item["publication_ready"] or not item.get("note"):
                    raise ValueError(f"incomplete published Study item: {item_id}")
                source = bibliography.get(item.get("bibliography_id"))
                if source is None or not source["publication_ready"]:
                    raise ValueError(f"Study item has no published citation: {item_id}")
                url = item.get("url")
                if not url or not url.startswith("https://") or "scele" in url:
                    raise ValueError(f"Study item has no public HTTPS URL: {item_id}")
                if section in {"readings", "exercises"} and not item.get("locator"):
                    raise ValueError(f"Study item has no locator: {item_id}")
        recommendation_notes = [item["note"] for item in study["recommended"]]
        if len(recommendation_notes) != len(set(recommendation_notes)):
            raise ValueError(f"{topic_id} repeats a recommendation purpose")


def location_label(
    material_keys: list[str], materials: dict[str, dict[str, str]]
) -> str | None:
    """Describe the local source sections without exposing a source URL."""
    kinds = {materials[key]["kind"] for key in material_keys}
    labels = [
        label
        for kind, label in (
            ("slides", "Slides"),
            ("materials", "Materials"),
            ("practice", "Practice"),
        )
        if kind in kinds
    ]
    if not labels:
        return None
    if len(labels) == 1:
        joined = labels[0]
    elif len(labels) == 2:
        joined = " and ".join(labels)
    else:
        joined = f"{labels[0]}, {labels[1]}, and {labels[2]}"
    return f"Calculus 1 / {joined}"


def build() -> dict:
    """Return the complete course dataset with verified public Study content."""
    validate_syllabus()
    rows, materials = read_inventory()
    validate_link_inventory(rows)
    validate_material_keys(materials)
    validate_study_content()

    prerequisites: dict[str, list[str]] = {}
    for source, target in ILLUSTRATIVE_EDGES:
        prerequisites.setdefault(target, []).append(source)

    nodes = []
    for week, slug, title, slide_keys, supporting_keys in TOPIC_META:
        topic_id = f"calc1-w{week:02d}-{slug}"
        material_keys = [*slide_keys, *supporting_keys]
        nodes.append(
            {
                "id": topic_id,
                "week": week,
                "sub_cpmk": SUB_CPMK,
                "title": title,
                "prerequisites": prerequisites.get(topic_id, []),
                "reference": {
                    "availability": "present" if material_keys else "none",
                    "audit_status": "Not Audited",
                    "slide_file_titles": [MATERIAL_TITLES[key] for key in slide_keys],
                    "slide_numbers_by_key": {},
                    "lab_topic": None,
                    "location_label": location_label(material_keys, materials),
                    "question_codes": [],
                    "provenance": (
                        PROVENANCE if material_keys else NO_MATERIAL_PROVENANCE
                    ),
                    "publication_ready": False,
                    "material_keys": material_keys,
                    "supporting_materials": [
                        {
                            "key": key,
                            "title": MATERIAL_TITLES[key],
                            "kind": pointer_kind(materials[key]),
                        }
                        for key in supporting_keys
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
            "id": "calc1",
            "code": "CSGE601012",
            "name": "Calculus 1",
            "term": "Odd Semester 2026/2027",
            "reviewed_on": REVIEWED_ON,
            "source_scope_label": (
                "Local Calculus 1 syllabus, inventories, and 44-document archive. "
                "Topic and material mappings are drafts."
            ),
            "audit_status": "Not Audited",
            "publication_status": "pending_confirmation",
            "data_tier": "development_unverified",
            "unassigned_materials": [
                {
                    "key": key,
                    "title": MATERIAL_TITLES[key],
                    "kind": pointer_kind(materials[key]),
                }
                for key in UNASSIGNED_KEYS
            ],
            "bibliography": list(BIBLIOGRAPHY),
        },
        "nodes": nodes,
        "edges": [
            {
                "from": source,
                "to": target,
                "basis": "team_proposal_illustrative",
                "audit_status": "Not Audited",
            }
            for source, target in ILLUSTRATIVE_EDGES
        ],
    }


def main() -> None:
    dataset = build()
    assigned = sum(len(node["reference"]["material_keys"]) for node in dataset["nodes"])
    unassigned = len(dataset["course"]["unassigned_materials"])
    readings = sum(len(node["study"]["readings"]) for node in dataset["nodes"])
    exercises = sum(len(node["study"]["exercises"]) for node in dataset["nodes"])
    recommendations = sum(
        len(node["study"]["recommended"]) for node in dataset["nodes"]
    )
    write_course(OUTPUT, dataset)
    print(
        f"wrote {OUTPUT} with {len(dataset['nodes'])} topics, "
        f"{len(dataset['course']['bibliography'])} bibliography entries, "
        f"{readings} readings, {exercises} exercises, "
        f"{recommendations} recommendations, {assigned} unpublished materials, "
        f"and {unassigned} unassigned materials"
    )


if __name__ == "__main__":
    main()
