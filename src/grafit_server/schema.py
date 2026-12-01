"""Request and response contracts for the Grafit API."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel

StatusValue = Literal["Covered", "Partial", "Missing"]
MaterialKind = Literal["slide", "lab", "material", "practice"]


class StatusesRequest(BaseModel):
    statuses: dict[str, StatusValue]


class AllStatusesRequest(BaseModel):
    courses: dict[str, StatusesRequest]


class ViewRequest(StatusesRequest):
    selected_topic: str | None = None


class ImportRequest(BaseModel):
    document: Any


class MaterialPointerOut(BaseModel):
    key: str
    title: str
    kind: MaterialKind


class ReferenceOut(BaseModel):
    availability: str
    slide_file_titles: list[str]
    slide_numbers_by_key: dict[str, list[int]]
    lab_topic: str | None
    location_label: str | None
    question_codes: list[str]
    provenance: str
    publication_ready: bool
    material_keys: list[str]
    supporting_materials: list[MaterialPointerOut]


class BibliographyEntryOut(BaseModel):
    id: str
    kind: str
    title: str
    authors: list[str]
    edition: str | None
    year: int | None
    publisher: str | None
    url: str | None


class StudyItemOut(BaseModel):
    id: str
    title: str
    kind: str | None
    source: str | None
    locator: str | None
    url: str | None
    note: str | None


class StudyMaterialOut(BaseModel):
    key: str
    title: str
    kind: MaterialKind
    slide_numbers: list[int]


class TopicStudyOut(BaseModel):
    readings: list[StudyItemOut]
    exercises: list[StudyItemOut]
    recommended: list[StudyItemOut]
    materials: list[StudyMaterialOut]


class TopicOut(BaseModel):
    id: str
    week: int
    sub_cpmk: str
    title: str
    prerequisites: list[str]
    reference: ReferenceOut
    study: TopicStudyOut


class EdgeOut(BaseModel):
    source: str
    target: str
    basis: str
    audit_status: str


class CourseSummary(BaseModel):
    id: str
    code: str
    name: str
    term: str
    topic_count: int
    topic_ids: list[str]
    topic_labels: dict[str, str]
    audit_status: str


class CourseList(BaseModel):
    courses: list[CourseSummary]


class CourseDetail(BaseModel):
    id: str
    code: str
    name: str
    term: str
    reviewed_on: str
    source_scope_label: str
    audit_status: str
    topics: list[TopicOut]
    edges: list[EdgeOut]
    unassigned_materials: list[MaterialPointerOut]
    bibliography: list[BibliographyEntryOut]


class WarningOut(BaseModel):
    topic_id: str
    prerequisite_id: str


class RecommendationOut(BaseModel):
    eligible: list[str]
    next_topic: str | None
    blocking: list[str]
    warnings: list[WarningOut]


class Counts(BaseModel):
    topics: int
    edges: int
    covered: int
    partial: int
    missing: int


class ViewResponse(BaseModel):
    labels: dict[str, str]
    prerequisites: dict[str, list[str]]
    dependents: dict[str, list[str]]
    chain: dict[str, int]
    statuses: dict[str, StatusValue]
    recommendation: RecommendationOut
    errors: list[str]
    counts: Counts


class CourseStatusesOut(BaseModel):
    statuses: dict[str, str]


class ExportAllResponse(BaseModel):
    schema_version: str
    courses: dict[str, CourseStatusesOut]


class ImportAllResponse(BaseModel):
    courses: dict[str, CourseStatusesOut]
