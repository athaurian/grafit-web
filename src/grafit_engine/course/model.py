"""Course model for Grafit.

Status is deliberately absent from the course model. It belongs only to the
client's progress state. The loader reads any course file in the data directory
so a new course can be added without changing code.
"""

from __future__ import annotations

from dataclasses import dataclass

STATUSES = ("Covered", "Partial", "Missing")
DEFAULT_STATUS = "Missing"


class CourseError(ValueError):
    """Raised when a course file does not match the expected schema."""


@dataclass(frozen=True)
class Reference:
    availability: str
    slide_file_titles: tuple[str, ...]
    slide_numbers_by_key: tuple[tuple[str, tuple[int, ...]], ...]
    lab_topic: str | None
    location_label: str | None
    question_codes: tuple[str, ...]
    provenance: str
    publication_ready: bool
    material_keys: tuple[str, ...] = ()
    supporting_materials: tuple[MaterialPointer, ...] = ()


@dataclass(frozen=True)
class MaterialPointer:
    key: str
    title: str
    kind: str


@dataclass(frozen=True)
class BibliographyEntry:
    id: str
    kind: str
    title: str
    publication_ready: bool
    authors: tuple[str, ...] = ()
    edition: str | None = None
    year: int | None = None
    publisher: str | None = None
    url: str | None = None


@dataclass(frozen=True)
class StudyItem:
    id: str
    title: str
    kind: str | None
    bibliography_id: str | None
    source: str | None
    locator: str | None
    url: str | None
    note: str | None
    publication_ready: bool


@dataclass(frozen=True)
class StudyMaterial:
    key: str
    publication_ready: bool


@dataclass(frozen=True)
class TopicStudy:
    readings: tuple[StudyItem, ...] = ()
    exercises: tuple[StudyItem, ...] = ()
    recommended: tuple[StudyItem, ...] = ()
    materials: tuple[StudyMaterial, ...] = ()


@dataclass(frozen=True)
class Topic:
    id: str
    week: int
    sub_cpmk: str
    title: str
    prerequisites: tuple[str, ...]
    reference: Reference
    study: TopicStudy | None = None


@dataclass(frozen=True)
class Edge:
    source: str
    target: str
    basis: str
    audit_status: str


@dataclass(frozen=True)
class Course:
    id: str
    code: str
    name: str
    term: str
    reviewed_on: str
    source_scope_label: str
    audit_status: str
    topics: tuple[Topic, ...]
    edges: tuple[Edge, ...]
    unassigned_materials: tuple[MaterialPointer, ...] = ()
    bibliography: tuple[BibliographyEntry, ...] = ()
