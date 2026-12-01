"""Build the committed DDP 1 course JSON from local research metadata.

The script runs offline from the repository root. The generated JSON file is
read by the FastAPI application, which serves it to the React frontend.
"""

from __future__ import annotations

import csv
import json
import re
import sys
from functools import partial
from pathlib import Path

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
OUTPUT = ROOT / "data" / "courses" / "ddp1.json"

FILES_CSV = RESEARCH / "inventories" / "ddp1-files.csv"
COURSE_LINKS = RESEARCH / "inventories" / "ddp1-course-links.json"
DECK_METADATA = RESEARCH / "deck" / "ddp1-101" / "ddp1-101-metadata.json"
JADWAL = RESEARCH / "scele" / "ddp1" / "admin" / "221198-jadwal-perkuliahan.txt"

WEEK_META: tuple[tuple[int, str, str, int], ...] = (
    (1, "introduction", "Sub-CPMK 1", 0),
    (2, "variables", "Sub-CPMK 2", 0),
    (3, "control", "Sub-CPMK 3", 0),
    (4, "strings", "Sub-CPMK 4", 0),
    (5, "text-files", "Sub-CPMK 5", 0),
    (6, "functions", "Sub-CPMK 6", 0),
    (7, "collections", "Sub-CPMK 7", 0),
    (10, "sets-dictionaries", "Sub-CPMK 7", 0),
    (11, "recursion", "Sub-CPMK 8", 0),
    (12, "oop-classes", "Sub-CPMK 9", 0),
    (13, "oop-design", "Sub-CPMK 10", 0),
    (14, "inheritance", "Sub-CPMK 10", 0),
    (15, "advanced", "Sub-CPMK 12", 0),
    (15, "functional", "Sub-CPMK 13", 1),
    (16, "advanced-topics", "Sub-CPMK 13", 0),
)

SLIDE_KEYS_BY_WEEK: dict[int, tuple[str, ...]] = {
    1: ("slide:221212",),
    2: ("slide:222761", "slide:223062"),
    3: ("slide:223063", "slide:223064"),
    4: ("slide:224119", "slide:224120"),
    5: ("slide:224426", "slide:224428"),
    6: ("slide:224429",),
    7: ("slide:224430", "slide:224431"),
    10: ("slide:225558",),
    11: ("slide:225778",),
    12: ("slide:226273", "slide:226327"),
    13: ("slide:226795", "slide:226796", "slide:226797"),
    14: ("slide:226790", "slide:226793"),
}

LAB_KEYS_BY_WEEK: dict[int, str] = {
    1: "lab:222440",
    2: "lab:223006",
    3: "lab:223592",
    4: "lab:223988",
    5: "lab:224295",
    6: "lab:224619",
    10: "lab:225661",
    11: "lab:226542",
    12: "lab:227314",
    13: "lab:227596",
}

SLIDE_TITLE_TRANSLATIONS = {
    "02.2 - Sistem Bilangan": "02.2 - Number Systems",
    "Tambahan Classes & Objects -AFW": "Additional Classes & Objects -AFW",
    "Tambahan OOP": "Additional OOP",
    "Tambahan GUI -AFW": "Additional GUI -AFW",
    "Tambahan Inheritance -AFW": "Additional Inheritance -AFW",
    "Tambahan Operator Overloading -AFW": "Additional Operator Overloading -AFW",
}

VERIFIED_DECK_TITLE_ALIASES = {
    "02.2 - Sistem Bilangan": "Number Systems",
    "Text Files": "Text files use strings",
    "Exception Handling": "Exception Handling General Form (1)",
    "Function": "Function",
    "Recursion_AFW": "Recursion",
}

ILLUSTRATIVE_EDGES = (
    ("ddp1-w02-variables", "ddp1-w06-functions"),
    ("ddp1-w03-control", "ddp1-w06-functions"),
    ("ddp1-w06-functions", "ddp1-w11-recursion"),
    ("ddp1-w07-collections", "ddp1-w10-sets-dictionaries"),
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

BIBLIOGRAPHY = (
    {
        "id": "think-python-3e",
        "kind": "open_textbook",
        "title": "Think Python",
        "authors": ["Allen B. Downey"],
        "edition": "3rd",
        "year": 2023,
        "publisher": "Green Tea Press",
        "url": "https://allendowney.github.io/ThinkPython/",
        "publication_ready": True,
    },
    {
        "id": "python-tutorial",
        "kind": "documentation",
        "title": "The Python Tutorial",
        "authors": ["Python Software Foundation"],
        "publisher": "Python Software Foundation",
        "url": "https://docs.python.org/3/tutorial/",
        "publication_ready": True,
    },
    {
        "id": "python-functional-howto",
        "kind": "documentation",
        "title": "Functional Programming HOWTO",
        "authors": ["A. M. Kuchling"],
        "publisher": "Python Software Foundation",
        "url": "https://docs.python.org/3/howto/functional.html",
        "publication_ready": True,
    },
    {
        "id": "snakify",
        "kind": "website",
        "title": "Snakify Python 3 course",
        "publisher": "Snakify",
        "url": "https://snakify.org/en/",
        "publication_ready": True,
    },
    {
        "id": "ddp1-mooc",
        "kind": "video",
        "title": "DDP 1 MOOC UI video course",
        "authors": ["Fariz Darari"],
        "publisher": "YouTube",
        "url": (
            "https://www.youtube.com/playlist"
            "?list=PLvkbIcjwo0qwModeUU2JyUi2RQcI6Nfc-"
        ),
        "publication_ready": True,
    },
    {
        "id": "ddp1-classes-practice",
        "kind": "tool",
        "title": "DDP 1 Classes and Objects practice",
        "publisher": "Hugging Face",
        "url": (
            "https://huggingface.co/spaces/"
            "ilma-mannix/latihan-object-classes"
        ),
        "publication_ready": True,
    },
    {
        "id": "ddp1-install-guide",
        "kind": "course_notes",
        "title": "Python and Visual Studio Code installation guide",
        "publisher": "DDP 1 teaching team",
        "publication_ready": False,
    },
    {
        "id": "python-setup",
        "kind": "documentation",
        "title": "Python Setup and Usage",
        "authors": ["Python Software Foundation"],
        "publisher": "Python Software Foundation",
        "url": "https://docs.python.org/3/using/index.html",
        "publication_ready": True,
    },
    {
        "id": "python-standard-library",
        "kind": "documentation",
        "title": "The Python Standard Library",
        "authors": ["Python Software Foundation"],
        "publisher": "Python Software Foundation",
        "url": "https://docs.python.org/3/library/index.html",
        "publication_ready": True,
    },
    {
        "id": "py4e",
        "kind": "open_textbook",
        "title": "Python for Everybody",
        "authors": ["Charles R. Severance"],
        "publisher": "Python for Everybody",
        "url": "https://www.py4e.com/",
        "publication_ready": True,
    },
    {
        "id": "runestone-fopp",
        "kind": "open_textbook",
        "title": "Foundations of Python Programming",
        "authors": [
            "Brad Miller",
            "Paul Resnick",
            "Lauren Murphy",
            "Jeffrey Elkner",
            "Peter Wentworth",
            "Allen B. Downey",
            "Chris Meyers",
            "Dario Mitchell",
        ],
        "year": 2017,
        "publisher": "Runestone Academy",
        "url": "https://runestone.academy/ns/books/published/fopp/index.html",
        "publication_ready": True,
    },
    {
        "id": "composing-programs-3e",
        "kind": "open_textbook",
        "title": "Composing Programs",
        "authors": ["John DeNero"],
        "edition": "3rd",
        "publisher": "University of California, Berkeley",
        "url": "https://www.composingprograms.com/3ed/",
        "publication_ready": True,
    },
)


reading = partial(_reading, style="compact")
exercise = partial(_exercise, style="compact")
recommended = partial(_recommended, style="compact")


STUDY_BY_TOPIC: dict[str, dict] = {
    "ddp1-w01-introduction": {
        "readings": [
            reading(
                "ddp1-w01-read-think-python-1",
                "Programming as a way of thinking",
                "think-python-3e",
                "Chapter 1",
                "https://allendowney.github.io/ThinkPython/chap01.html",
            ),
            reading(
                "ddp1-w01-read-python-interpreter",
                "Using the Python interpreter",
                "python-tutorial",
                "Chapter 2",
                "https://docs.python.org/3/tutorial/interpreter.html",
            ),
        ],
        "exercises": [
            exercise(
                "ddp1-w01-ex-think-python-1",
                "Programming and debugging exercises",
                "think-python-3e",
                "Chapter 1, Section 1.9 Exercises",
                "https://allendowney.github.io/ThinkPython/chap01.html#exercises",
            ),
            exercise(
                "ddp1-w01-ex-runestone-intro",
                "Write and test a first program",
                "runestone-fopp",
                "Section 1.12 Chapter Assessment",
                (
                    "https://runestone.academy/ns/books/published/fopp/"
                    "GeneralIntro/Exercises.html"
                ),
            ),
        ],
        "recommended": [
            recommended(
                "ddp1-w01-rec-mooc",
                "Watch the course overview",
                "ddp1-mooc",
                note="Orient to the course sequence through Fariz Darari's videos.",
            ),
            recommended(
                "ddp1-w01-rec-install",
                "Install Python with the official setup guide",
                "python-setup",
                "https://docs.python.org/3/using/index.html",
                note="Select the setup page for Windows, macOS, or Unix before the first lab.",
            ),
        ],
    },
    "ddp1-w02-variables": {
        "readings": [
            reading(
                "ddp1-w02-read-think-python-2",
                "Variables and statements",
                "think-python-3e",
                "Chapter 2",
                "https://allendowney.github.io/ThinkPython/chap02.html",
            ),
            reading(
                "ddp1-w02-read-python-numbers",
                "Numbers",
                "python-tutorial",
                "3.1.1",
                "https://docs.python.org/3/tutorial/introduction.html#numbers",
            ),
        ],
        "exercises": [
            exercise(
                "ddp1-w02-ex-snakify-1",
                "Input, print, and numbers",
                "snakify",
                "Lesson 1",
                "https://snakify.org/en/lessons/print_input_numbers/",
            ),
            exercise(
                "ddp1-w02-ex-snakify-2",
                "Integer and float numbers",
                "snakify",
                "Lesson 2",
                "https://snakify.org/en/lessons/integer_float_numbers/",
            ),
        ],
        "recommended": [
            recommended(
                "ddp1-w02-rec-reassignment",
                "Visualize assignment and reassignment",
                "runestone-fopp",
                (
                    "https://runestone.academy/ns/books/published/fopp/"
                    "SimplePythonData/Reassignment.html"
                    "#developing-your-mental-model-of-how-python-evaluates"
                ),
                note="Step through reference diagrams to distinguish assignment from equality.",
            ),
        ],
    },
    "ddp1-w03-control": {
        "readings": [
            reading(
                "ddp1-w03-read-think-python-5",
                "Conditionals and recursion",
                "think-python-3e",
                "Chapter 5",
                "https://allendowney.github.io/ThinkPython/chap05.html",
            ),
            reading(
                "ddp1-w03-read-think-python-7",
                "Iteration and search",
                "think-python-3e",
                "Chapter 7",
                "https://allendowney.github.io/ThinkPython/chap07.html",
            ),
            reading(
                "ddp1-w03-read-python-control",
                "Control flow tools",
                "python-tutorial",
                "4.1 to 4.6",
                "https://docs.python.org/3/tutorial/controlflow.html",
            ),
        ],
        "exercises": [
            exercise(
                "ddp1-w03-ex-snakify-3",
                "Conditions",
                "snakify",
                "Lesson 3",
                "https://snakify.org/en/lessons/if_then_else_conditions/",
            ),
            exercise(
                "ddp1-w03-ex-snakify-4",
                "For loop with range",
                "snakify",
                "Lesson 4",
                "https://snakify.org/en/lessons/for_loop_range/",
            ),
            exercise(
                "ddp1-w03-ex-snakify-6",
                "While loop",
                "snakify",
                "Lesson 6",
                "https://snakify.org/en/lessons/while_loop/",
            ),
        ],
        "recommended": [
            recommended(
                "ddp1-w03-rec-loop-visualizer",
                "Trace the flow of a for loop",
                "runestone-fopp",
                (
                    "https://runestone.academy/ns/books/published/fopp/"
                    "Iteration/FlowofExecutionoftheforLoop.html"
                ),
                note="Use the CodeLens activity to inspect each iteration and loop variable.",
            ),
        ],
    },
    "ddp1-w04-strings": {
        "readings": [
            reading(
                "ddp1-w04-read-think-python-8",
                "Strings and regular expressions",
                "think-python-3e",
                "Chapter 8",
                "https://allendowney.github.io/ThinkPython/chap08.html",
            ),
            reading(
                "ddp1-w04-read-python-strings",
                "Strings",
                "python-tutorial",
                "3.1.2 Strings",
                "https://docs.python.org/3/tutorial/introduction.html#tut-strings",
            ),
        ],
        "exercises": [
            exercise(
                "ddp1-w04-ex-snakify-5",
                "Strings",
                "snakify",
                "Lesson 5",
                "https://snakify.org/en/lessons/strings_str/",
            ),
            exercise(
                "ddp1-w04-ex-think-python-8",
                "String and regular expression exercises",
                "think-python-3e",
                "Chapter 8, Section 8.12 Exercises",
                "https://allendowney.github.io/ThinkPython/chap08.html#exercises",
            ),
        ],
        "recommended": [
            recommended(
                "ddp1-w04-rec-split-join",
                "Practice splitting and joining strings",
                "runestone-fopp",
                (
                    "https://runestone.academy/ns/books/published/fopp/"
                    "Sequences/SplitandJoin.html"
                ),
                note="Use the animated examples to connect delimiters, lists, and separators.",
            ),
        ],
    },
    "ddp1-w05-text-files": {
        "readings": [
            reading(
                "ddp1-w05-read-think-python-13",
                "Files and databases",
                "think-python-3e",
                "Chapter 13",
                "https://allendowney.github.io/ThinkPython/chap13.html",
            ),
            reading(
                "ddp1-w05-read-python-files",
                "Reading and writing files",
                "python-tutorial",
                "7.2",
                (
                    "https://docs.python.org/3/tutorial/"
                    "inputoutput.html#reading-and-writing-files"
                ),
            ),
            reading(
                "ddp1-w05-read-python-errors",
                "Errors and exceptions",
                "python-tutorial",
                "Chapter 8",
                "https://docs.python.org/3/tutorial/errors.html",
            ),
        ],
        "exercises": [
            exercise(
                "ddp1-w05-ex-think-python-13",
                "File persistence exercises",
                "think-python-3e",
                "Chapter 13, Section 13.10 Exercises",
                "https://allendowney.github.io/ThinkPython/chap13.html#exercises",
            ),
            exercise(
                "ddp1-w05-ex-runestone-files",
                "Read and filter text files",
                "runestone-fopp",
                "Section 10.14 Exercises 1-3",
                (
                    "https://runestone.academy/ns/books/published/fopp/"
                    "Files/Exercises.html#exercises"
                ),
            ),
        ],
        "recommended": [
            recommended(
                "ddp1-w05-rec-context-managers",
                "Use context managers for file cleanup",
                "runestone-fopp",
                (
                    "https://runestone.academy/ns/books/published/fopp/"
                    "Files/With.html"
                ),
                note="Compare explicit close calls with with blocks for deterministic cleanup.",
            ),
        ],
    },
    "ddp1-w06-functions": {
        "readings": [
            reading(
                "ddp1-w06-read-think-python-3",
                "Functions",
                "think-python-3e",
                "Chapter 3",
                "https://allendowney.github.io/ThinkPython/chap03.html",
            ),
            reading(
                "ddp1-w06-read-think-python-6",
                "Return values",
                "think-python-3e",
                "Chapter 6",
                "https://allendowney.github.io/ThinkPython/chap06.html",
            ),
            reading(
                "ddp1-w06-read-python-functions",
                "Defining functions",
                "python-tutorial",
                "4.8 to 4.9",
                (
                    "https://docs.python.org/3/tutorial/"
                    "controlflow.html#defining-functions"
                ),
            ),
            reading(
                "ddp1-w06-read-python-typing",
                "Support for type hints",
                "python-standard-library",
                "typing module introduction",
                "https://docs.python.org/3/library/typing.html",
            ),
        ],
        "exercises": [
            exercise(
                "ddp1-w06-ex-snakify-8",
                "Functions and recursion",
                "snakify",
                "Lesson 8",
                "https://snakify.org/en/lessons/functions/",
            ),
            exercise(
                "ddp1-w06-ex-runestone-functions",
                "Function definitions, parameters, and returns",
                "runestone-fopp",
                "Section 12.17 Exercises 1-16",
                (
                    "https://runestone.academy/ns/books/published/fopp/"
                    "Functions/Exercises.html#exercises"
                ),
            ),
        ],
        "recommended": [
            recommended(
                "ddp1-w06-rec-function-flow",
                "Follow nested function calls",
                "runestone-fopp",
                (
                    "https://runestone.academy/ns/books/published/fopp/"
                    "Functions/FlowofExecutionSummary.html"
                ),
                note="Trace call and return order before debugging parameter behavior.",
            ),
        ],
    },
    "ddp1-w07-collections": {
        "readings": [
            reading(
                "ddp1-w07-read-think-python-9",
                "Lists",
                "think-python-3e",
                "Chapter 9",
                "https://allendowney.github.io/ThinkPython/chap09.html",
            ),
            reading(
                "ddp1-w07-read-think-python-11",
                "Tuples",
                "think-python-3e",
                "Chapter 11",
                "https://allendowney.github.io/ThinkPython/chap11.html",
            ),
            reading(
                "ddp1-w07-read-python-lists",
                "Lists and tuples",
                "python-tutorial",
                "3.1.3, 5.1, 5.3",
                "https://docs.python.org/3/tutorial/datastructures.html",
            ),
        ],
        "exercises": [
            exercise(
                "ddp1-w07-ex-snakify-7",
                "Lists",
                "snakify",
                "Lesson 7",
                "https://snakify.org/en/lessons/lists/",
            ),
            exercise(
                "ddp1-w07-ex-think-python-11",
                "Tuple and immutability exercises",
                "think-python-3e",
                "Chapter 11, Section 11.11 Exercises",
                "https://allendowney.github.io/ThinkPython/chap11.html#exercises",
            ),
        ],
        "recommended": [
            recommended(
                "ddp1-w07-rec-aliasing",
                "Inspect aliasing and mutable references",
                "runestone-fopp",
                (
                    "https://runestone.academy/ns/books/published/fopp/"
                    "TransformingSequences/Aliasing.html"
                ),
                note="Use CodeLens to predict when a mutation changes another variable.",
            ),
        ],
    },
    "ddp1-w10-sets-dictionaries": {
        "readings": [
            reading(
                "ddp1-w10-read-think-python-10",
                "Dictionaries",
                "think-python-3e",
                "Chapter 10",
                "https://allendowney.github.io/ThinkPython/chap10.html",
            ),
            reading(
                "ddp1-w10-read-python-sets",
                "Sets and dictionaries",
                "python-tutorial",
                "5.4 to 5.5",
                "https://docs.python.org/3/tutorial/datastructures.html#sets",
            ),
            reading(
                "ddp1-w10-read-python-random",
                "Generate pseudo-random numbers",
                "python-standard-library",
                "random module, functions for integers and sequences",
                "https://docs.python.org/3/library/random.html",
            ),
        ],
        "exercises": [
            exercise(
                "ddp1-w10-ex-snakify-10",
                "Sets",
                "snakify",
                "Lesson 10",
                "https://snakify.org/en/lessons/sets/",
            ),
            exercise(
                "ddp1-w10-ex-snakify-11",
                "Dictionaries",
                "snakify",
                "Lesson 11",
                "https://snakify.org/en/lessons/dictionaries_dicts/",
            ),
            exercise(
                "ddp1-w10-ex-runestone-random",
                "Generate random values with a module",
                "runestone-fopp",
                "Section 4.5 Exercises 1-2",
                (
                    "https://runestone.academy/ns/books/published/fopp/"
                    "PythonModules/Exercises.html#exercises"
                ),
            ),
        ],
        "recommended": [
            recommended(
                "ddp1-w10-rec-dictionary-accumulation",
                "Inspect dictionary accumulation",
                "runestone-fopp",
                (
                    "https://runestone.academy/ns/books/published/fopp/"
                    "Dictionaries/AccumulatingResultsFromaDictionary.html"
                ),
                note="Trace how repeated updates build counts and weighted totals.",
            ),
        ],
    },
    "ddp1-w11-recursion": {
        "readings": [
            reading(
                "ddp1-w11-read-think-python-5",
                "Recursion and stack diagrams",
                "think-python-3e",
                "Chapter 5, Sections 5.8 to 5.9",
                "https://allendowney.github.io/ThinkPython/chap05.html#recursion",
            ),
            reading(
                "ddp1-w11-read-composing-recursion",
                "Recursive functions and base cases",
                "composing-programs-3e",
                "Chapter 1.7 Recursive Functions",
                "https://www.composingprograms.com/3ed/recursive-functions",
            ),
        ],
        "exercises": [
            exercise(
                "ddp1-w11-ex-snakify-8",
                "Recursion and stack diagram exercises",
                "think-python-3e",
                "Chapter 5, Section 5.14 Exercises",
                "https://allendowney.github.io/ThinkPython/chap05.html#exercises",
            ),
            exercise(
                "ddp1-w11-ex-think-python-6",
                "Recursive return value exercises",
                "think-python-3e",
                "Chapter 6, Section 6.12 Exercises",
                "https://allendowney.github.io/ThinkPython/chap06.html#exercises",
            ),
        ],
        "recommended": [
            recommended(
                "ddp1-w11-rec-recursion-diagrams",
                "Visualize recursive call frames",
                "composing-programs-3e",
                (
                    "https://www.composingprograms.com/3ed/recursive-functions"
                    "#the-anatomy-of-recursive-functions"
                ),
                note="Step through environment diagrams to connect base cases with return values.",
            ),
        ],
    },
    "ddp1-w12-oop-classes": {
        "readings": [
            reading(
                "ddp1-w12-read-think-python-14",
                "Classes and functions",
                "think-python-3e",
                "Chapter 14",
                "https://allendowney.github.io/ThinkPython/chap14.html",
            ),
            reading(
                "ddp1-w12-read-think-python-15",
                "Classes and methods",
                "think-python-3e",
                "Chapter 15",
                "https://allendowney.github.io/ThinkPython/chap15.html",
            ),
            reading(
                "ddp1-w12-read-think-python-16",
                "Classes and objects",
                "think-python-3e",
                "Chapter 16",
                "https://allendowney.github.io/ThinkPython/chap16.html",
            ),
            reading(
                "ddp1-w12-read-python-classes",
                "Classes",
                "python-tutorial",
                "9.1 to 9.7",
                "https://docs.python.org/3/tutorial/classes.html",
            ),
        ],
        "exercises": [
            exercise(
                "ddp1-w12-ex-classes-practice",
                "Classes and objects practice",
                "ddp1-classes-practice",
                "Interactive space",
            ),
            exercise(
                "ddp1-w12-ex-runestone-classes",
                "Extend and test a Point class",
                "runestone-fopp",
                "Section 20.17 Exercises 2-3",
                (
                    "https://runestone.academy/ns/books/published/fopp/"
                    "Classes/Exercises.html#exercises"
                ),
            ),
        ],
        "recommended": [
            recommended(
                "ddp1-w12-rec-mooc",
                "Review the OOP video lessons",
                "ddp1-mooc",
                note="Reinforce class and object terminology through instructor demonstrations.",
            ),
        ],
    },
    "ddp1-w13-oop-design": {
        "readings": [
            reading(
                "ddp1-w13-read-think-python-16",
                "Implementing classes and objects",
                "composing-programs-3e",
                "Chapter 2.6 Implementing Classes and Objects",
                (
                    "https://www.composingprograms.com/3ed/"
                    "implementing-classes-and-objects"
                ),
            ),
            reading(
                "ddp1-w13-read-think-python-18",
                "Python extras",
                "think-python-3e",
                "Chapter 18",
                "https://allendowney.github.io/ThinkPython/chap18.html",
            ),
            reading(
                "ddp1-w13-read-python-modules",
                "Modules",
                "python-tutorial",
                "Chapter 6",
                "https://docs.python.org/3/tutorial/modules.html",
            ),
        ],
        "exercises": [
            exercise(
                "ddp1-w13-ex-think-python-16",
                "Design class and object relationships",
                "think-python-3e",
                "Chapter 16, Section 16.10 Exercises",
                "https://allendowney.github.io/ThinkPython/chap16.html#exercises",
            ),
            exercise(
                "ddp1-w13-ex-runestone-modules",
                "Practice importing and using a module",
                "runestone-fopp",
                "Section 4.5 Exercises 1-2",
                (
                    "https://runestone.academy/ns/books/published/fopp/"
                    "PythonModules/Exercises.html#exercises"
                ),
            ),
        ],
        "recommended": [
            recommended(
                "ddp1-w13-rec-dataclasses",
                "Prototype class state with dataclasses",
                "python-standard-library",
                "https://docs.python.org/3/library/dataclasses.html",
                note="Compare generated methods with hand-written classes before adding GUI code.",
            ),
        ],
    },
    "ddp1-w14-inheritance": {
        "readings": [
            reading(
                "ddp1-w14-read-think-python-17",
                "Inheritance",
                "think-python-3e",
                "Chapter 17",
                "https://allendowney.github.io/ThinkPython/chap17.html",
            ),
            reading(
                "ddp1-w14-read-python-inheritance",
                "Inheritance",
                "python-tutorial",
                "9.5",
                "https://docs.python.org/3/tutorial/classes.html#inheritance",
            ),
            reading(
                "ddp1-w14-read-composing-interfaces",
                "Object interfaces and inheritance",
                "composing-programs-3e",
                "Chapter 2.5 Object-Oriented Programming, Interfaces",
                "https://www.composingprograms.com/3ed/object-oriented-programming",
            ),
        ],
        "exercises": [
            exercise(
                "ddp1-w14-ex-think-python-17",
                "Inheritance exercises",
                "think-python-3e",
                "Chapter 17, Section 17.12 Exercises",
                "https://allendowney.github.io/ThinkPython/chap17.html#exercises",
            ),
            exercise(
                "ddp1-w14-ex-runestone-inheritance",
                "Extend a parent class in a pet simulation",
                "runestone-fopp",
                "Section 22.7 Exercises 1-5",
                (
                    "https://runestone.academy/ns/books/published/fopp/"
                    "Inheritance/Exercises.html#exercises"
                ),
            ),
        ],
        "recommended": [
            recommended(
                "ddp1-w14-rec-object-interfaces",
                "Compare inheritance with object interfaces",
                "composing-programs-3e",
                "https://www.composingprograms.com/3ed/object-oriented-programming",
                note="Study attribute-based interfaces to connect duck typing with subclass design.",
            ),
        ],
    },
    "ddp1-w15-advanced": {
        "readings": [
            reading(
                "ddp1-w15-read-python-files",
                "Interpret bytes as packed binary data",
                "python-standard-library",
                "struct module, Format Strings",
                "https://docs.python.org/3/library/struct.html",
            ),
            reading(
                "ddp1-w15-read-python-errors",
                "Raising exceptions",
                "python-tutorial",
                "8.4 Raising Exceptions",
                "https://docs.python.org/3/tutorial/errors.html#raising-exceptions",
            ),
            reading(
                "ddp1-w15-read-pathlib-bytes",
                "Read and write bytes with pathlib",
                "python-standard-library",
                "Path.read_bytes and Path.write_bytes",
                (
                    "https://docs.python.org/3/library/pathlib.html"
                    "#pathlib.Path.read_bytes"
                ),
            ),
        ],
        "exercises": [
            exercise(
                "ddp1-w15-ex-py4e-files",
                "File reading and exception handling exercises",
                "py4e",
                "Chapter 7 Files, Exercises 1-3",
                "https://www.py4e.com/html3/07-files",
            ),
            exercise(
                "ddp1-w15-ex-runestone-exceptions",
                "Add try and except to buggy loops",
                "runestone-fopp",
                "Section 19.5 Exercises 1-2",
                (
                    "https://runestone.academy/ns/books/published/fopp/"
                    "Exceptions/Exercises.html#exercises"
                ),
            ),
        ],
        "recommended": [
            recommended(
                "ddp1-w15-rec-contextlib",
                "Manage resources with contextlib",
                "python-standard-library",
                (
                    "https://docs.python.org/3/library/contextlib.html"
                    "#contextlib.AbstractContextManager"
                ),
                note="Extend with-block cleanup patterns beyond binary file handling.",
            ),
        ],
    },
    "ddp1-w15-functional": {
        "readings": [
            reading(
                "ddp1-w15-read-python-iterators",
                "Iterators and generators",
                "python-tutorial",
                "9.8 to 9.10",
                "https://docs.python.org/3/tutorial/classes.html#iterators",
            ),
            reading(
                "ddp1-w15-read-python-functional",
                "Functional programming",
                "python-functional-howto",
                "Functional Programming HOWTO",
            ),
            reading(
                "ddp1-w15-read-runestone-lambda",
                "Anonymous functions with lambda expressions",
                "runestone-fopp",
                "Section 15.3 Anonymous functions",
                (
                    "https://runestone.academy/ns/books/published/fopp/"
                    "AdvancedFunctions/Anonymousfunctionswithlambdaexpressions.html"
                ),
            ),
            reading(
                "ddp1-w15-read-runestone-decorators",
                "Function wrapping and decorators",
                "runestone-fopp",
                "Section 15.6 Function Wrapping and Decorators",
                (
                    "https://runestone.academy/ns/books/published/fopp/"
                    "AdvancedFunctions/FunctionWrappingAndDecorators.html"
                ),
            ),
        ],
        "exercises": [
            exercise(
                "ddp1-w15-ex-runestone-map-filter",
                "Map, filter, and comprehension practice",
                "runestone-fopp",
                "Section 23.6 Exercises 1-16",
                (
                    "https://runestone.academy/ns/books/published/fopp/"
                    "AdvancedAccumulation/Exercises.html#exercises"
                ),
            ),
            exercise(
                "ddp1-w15-ex-runestone-decorators",
                "Function wrapping and decorator coding examples",
                "runestone-fopp",
                "Section 15.6 compose, addLogging, and @addLogging activities",
                (
                    "https://runestone.academy/ns/books/published/fopp/"
                    "AdvancedFunctions/FunctionWrappingAndDecorators.html"
                    "#function-wrapping-and-decorators"
                ),
            ),
        ],
        "recommended": [
            recommended(
                "ddp1-w15-rec-higher-order",
                "Trace higher-order function evaluation",
                "composing-programs-3e",
                (
                    "https://www.composingprograms.com/3ed/"
                    "higher-order-functions#function-decorators"
                ),
                note="Use environment diagrams to connect lambdas, closures, and decorators.",
            ),
        ],
    },
    "ddp1-w16-advanced-topics": {
        "readings": [
            reading(
                "ddp1-w16-read-python-stdlib",
                "Brief tour of the standard library",
                "python-tutorial",
                "Chapter 10",
                "https://docs.python.org/3/tutorial/stdlib.html",
            ),
            reading(
                "ddp1-w16-read-python-venv",
                "Virtual environments and packages",
                "python-tutorial",
                "Chapter 12",
                "https://docs.python.org/3/tutorial/venv.html",
            ),
            reading(
                "ddp1-w16-read-python-json",
                "JSON encoder and decoder",
                "python-standard-library",
                "json module",
                "https://docs.python.org/3/library/json.html",
            ),
        ],
        "exercises": [
            exercise(
                "ddp1-w16-ex-runestone-nested-data",
                "Process nested lists and dictionaries",
                "runestone-fopp",
                "Section 17.8 Exercises 8-11",
                (
                    "https://runestone.academy/ns/books/published/fopp/"
                    "NestedData/Exercises.html#exercises"
                ),
            ),
            exercise(
                "ddp1-w16-ex-py4e-network",
                "Retrieve and parse public web data",
                "py4e",
                "Chapter 12 Networked Programs, Exercises 1-5",
                "https://www.py4e.com/html3/12-network",
            ),
        ],
        "recommended": [
            recommended(
                "ddp1-w16-rec-module-index",
                "Choose a standard library module for a project",
                "python-standard-library",
                "https://docs.python.org/3/py-modindex.html",
                note="Use the module index to map a project task to an official library module.",
            ),
        ],
    },
}

WEEK_LINE = re.compile(
    r"Pekan\s+(\d+)\s+\d{1,2}-[A-Z][a-z]{2}-\d{2}\s+\S+\s+(.+)$"
)


def read_week_titles() -> dict[int, list[str]]:
    titles: dict[int, list[str]] = {}
    for line in JADWAL.read_text(encoding="utf-8").replace("\f", " ").splitlines():
        match = WEEK_LINE.search(line)
        if not match:
            continue
        week = int(match.group(1))
        topic = match.group(2).split("   ")[0].strip()
        if not topic:
            continue
        lowered = topic.lower()
        if any(word in lowered for word in ("periode uts", "periode uas", "reserved space", "tutorial")):
            continue
        week_titles = titles.setdefault(week, [])
        if topic not in week_titles:
            week_titles.append(topic)
    return titles


def read_slide_materials() -> dict[str, str]:
    with FILES_CSV.open(newline="", encoding="utf-8") as handle:
        rows = csv.DictReader(handle)
        return {
            f"slide:{row['source_id']}": row["source_name"]
            for row in rows
            if row["kind"] == "slides"
        }


def read_lab_materials() -> dict[str, str]:
    data = json.loads(COURSE_LINKS.read_text(encoding="utf-8"))
    materials: dict[str, str] = {}
    for item in data["items"]:
        if item.get("module") != "assign":
            continue
        match = re.search(r"lab\s*(\d+)", item["name"], flags=re.IGNORECASE)
        if match:
            label = f"Lab {int(match.group(1)):02d}"
            materials[f"lab:{item['id']}"] = label
    return materials


def validate_material_keys(
    assignments: dict[int, tuple[str, ...]],
    materials: dict[str, str],
    label: str,
) -> None:
    seen: set[str] = set()
    for week, keys in assignments.items():
        for key in keys:
            if key not in materials:
                raise ValueError(f"{label} key {key} for week {week} is missing")
            if key in seen:
                raise ValueError(f"{label} key {key} is assigned more than once")
            seen.add(key)


def verified_slide_numbers_by_key(
    deck: dict,
    materials: dict[str, str],
) -> dict[str, list[int]]:
    """Bind reviewed source titles only when one deck title matches exactly."""
    title_indices: dict[str, list[int]] = {}
    for slide in deck.get("slides", []):
        title = " ".join(slide.get("title", "").split()).casefold()
        if title:
            title_indices.setdefault(title, []).append(slide["index"])

    numbers: dict[str, list[int]] = {}
    for key, source_title in materials.items():
        deck_title = VERIFIED_DECK_TITLE_ALIASES.get(source_title)
        if deck_title is None:
            continue
        normalized_title = " ".join(deck_title.split()).casefold()
        matches = title_indices.get(normalized_title, [])
        if len(matches) != 1:
            raise ValueError(
                f"deck title {deck_title!r} for {key} must match exactly once"
            )
        numbers[key] = matches
    return numbers


def build() -> dict:
    deck = json.loads(DECK_METADATA.read_text(encoding="utf-8"))
    week_titles = read_week_titles()
    slide_materials = read_slide_materials()
    lab_materials = read_lab_materials()
    lab_assignments = {
        week: (key,) for week, key in LAB_KEYS_BY_WEEK.items()
    }
    validate_material_keys(SLIDE_KEYS_BY_WEEK, slide_materials, "slide")
    validate_material_keys(lab_assignments, lab_materials, "lab")
    assigned_slides = {
        key for keys in SLIDE_KEYS_BY_WEEK.values() for key in keys
    }
    assigned_labs = set(LAB_KEYS_BY_WEEK.values())
    unassigned_materials = [
        {
            "key": key,
            "title": SLIDE_TITLE_TRANSLATIONS.get(title, title),
            "kind": "slide",
        }
        for key, title in slide_materials.items()
        if key not in assigned_slides
    ] + [
        {"key": key, "title": title, "kind": "lab"}
        for key, title in lab_materials.items()
        if key not in assigned_labs
    ]

    prerequisites: dict[str, list[str]] = {}
    for source, target in ILLUSTRATIVE_EDGES:
        prerequisites.setdefault(target, []).append(source)

    nodes = []
    for week, slug, sub_cpmk, title_index in WEEK_META:
        topic_id = f"ddp1-w{week:02d}-{slug}"
        scheduled_titles = week_titles.get(week, [])
        topic_title = (
            scheduled_titles[title_index]
            if title_index < len(scheduled_titles)
            else slug.replace("-", " ")
        )
        slide_keys = SLIDE_KEYS_BY_WEEK.get(week, ())
        lab_key = LAB_KEYS_BY_WEEK.get(week)
        material_keys = [*slide_keys, *([lab_key] if lab_key else [])]
        matched = [slide_materials[key] for key in slide_keys]
        if slide_keys and lab_key:
            location = "SCELE DDP 1 / Slides and Assignments"
        elif slide_keys:
            location = "SCELE DDP 1 / Slides"
        elif lab_key:
            location = "SCELE DDP 1 / Assignments"
        else:
            location = None
        reference = {
            "availability": "present" if material_keys else "none",
            "audit_status": "Not Audited",
            "slide_file_titles": [
                SLIDE_TITLE_TRANSLATIONS.get(title, title) for title in matched
            ],
            "slide_numbers_by_key": verified_slide_numbers_by_key(
                deck,
                {key: slide_materials[key] for key in slide_keys},
            ),
            "lab_topic": lab_materials[lab_key] if lab_key else None,
            "location_label": location,
            "question_codes": [],
            "provenance": "explicit inventory keys plus deck title index",
            "publication_ready": False,
            "material_keys": material_keys,
        }
        study_content = STUDY_BY_TOPIC.get(topic_id, {})
        study = {
            "readings": study_content.get("readings", []),
            "exercises": study_content.get("exercises", []),
            "recommended": study_content.get("recommended", []),
            "materials": [
                {"key": key, "publication_ready": True}
                for key in material_keys
            ],
        }
        node = {
            "id": topic_id,
            "week": week,
            "sub_cpmk": sub_cpmk,
            "title": topic_title,
            "prerequisites": prerequisites.get(topic_id, []),
            "reference": reference,
        }
        if any(study.values()):
            node["study"] = study
        nodes.append(node)

    edges = [
        {
            "from": source,
            "to": target,
            "basis": "team_proposal_illustrative",
            "audit_status": "Not Audited",
        }
        for source, target in ILLUSTRATIVE_EDGES
    ]

    return {
        "schema_version": "1.0",
        "course": {
            "id": "ddp1",
            "code": "CSGE601020",
            "name": "Fundamentals of Programming 1",
            "term": "Odd Semester 2026/2027",
            "reviewed_on": deck["fetchedOn"],
            "source_scope_label": (
                "SCELE DDP 1 inventory, DDP1_101 deck metadata, "
                "and authored Study sources."
            ),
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
    write_course(OUTPUT, build())
    print(f"wrote {OUTPUT}")


if __name__ == "__main__":
    main()
