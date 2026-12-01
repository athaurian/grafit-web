"""Small builders for unit tests."""

from grafit_engine import Course, Edge, Reference, Topic


def reference() -> Reference:
    return Reference(
        availability="none",
        slide_file_titles=(),
        slide_numbers_by_key=(),
        lab_topic=None,
        location_label=None,
        question_codes=(),
        provenance="synthetic",
        publication_ready=False,
    )


def topic(topic_id: str, week: int, prerequisites=()) -> Topic:
    return Topic(
        id=topic_id,
        week=week,
        sub_cpmk="Sub-CPMK",
        title=topic_id,
        prerequisites=tuple(prerequisites),
        reference=reference(),
    )


def edge(source: str, target: str) -> Edge:
    return Edge(source, target, "fixture", "Not Audited")


def course(topics, edges=()) -> Course:
    return Course(
        id="test",
        code="TEST",
        name="Test",
        term="Test",
        reviewed_on="2026-11-24",
        source_scope_label="synthetic",
        audit_status="Not Audited",
        topics=tuple(topics),
        edges=tuple(edges),
    )


def statuses(sample: Course, **overrides: str) -> dict[str, str]:
    result = {item.id: "Missing" for item in sample.topics}
    result.update(overrides)
    return result
