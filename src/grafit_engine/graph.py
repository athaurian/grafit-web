"""Pure logic for Grafit: graph checks and next-topic ordering."""

from __future__ import annotations

from dataclasses import dataclass

from grafit_engine.course.model import Course


@dataclass(frozen=True)
class Warning:
    topic_id: str
    prerequisite_id: str


@dataclass(frozen=True)
class Recommendation:
    eligible: tuple[str, ...]
    next_topic: str | None
    blocking: tuple[str, ...]
    warnings: tuple[Warning, ...]


def prerequisites(course: Course) -> dict[str, tuple[str, ...]]:
    """Map each topic to the sources of its incoming edges."""
    return {
        topic.id: tuple(edge.source for edge in course.edges if edge.target == topic.id)
        for topic in course.topics
    }


def dependents(course: Course) -> dict[str, tuple[str, ...]]:
    """Map each topic to the targets of its outgoing edges."""
    return {
        topic.id: tuple(edge.target for edge in course.edges if edge.source == topic.id)
        for topic in course.topics
    }


def ancestors(course: Course, topic_id: str) -> dict[str, int]:
    """Return all transitive prerequisites with their distance from the topic."""
    prereqs = prerequisites(course)
    result: dict[str, int] = {}
    seen = {topic_id}
    queue: list[tuple[str, int]] = [(topic_id, 0)]
    while queue:
        current, distance = queue.pop(0)
        for item in prereqs.get(current, ()):
            if item in seen:
                continue
            seen.add(item)
            result[item] = distance + 1
            queue.append((item, distance + 1))
    return result


def labels(course: Course) -> dict[str, str]:
    """Return a display label for every topic."""
    return {topic.id: f"Week {topic.week}, {topic.title}" for topic in course.topics}


def recommend(course: Course, statuses: dict[str, str]) -> Recommendation:
    """Return eligible topics, the next one, blockers, and warnings."""
    prereqs = prerequisites(course)
    weeks = {topic.id: topic.week for topic in course.topics}

    eligible = [
        topic.id
        for topic in course.topics
        if statuses.get(topic.id, "Missing") != "Covered"
        and all(
            statuses.get(item, "Missing") == "Covered" for item in prereqs[topic.id]
        )
    ]
    eligible.sort(
        key=lambda topic_id: (
            0 if statuses.get(topic_id) == "Partial" else 1,
            weeks[topic_id],
            topic_id,
        )
    )

    warnings: list[Warning] = []
    for topic in course.topics:
        if statuses.get(topic.id) != "Covered":
            continue
        for item in prereqs[topic.id]:
            if statuses.get(item, "Missing") != "Covered":
                warnings.append(Warning(topic.id, item))

    if eligible:
        return Recommendation(tuple(eligible), eligible[0], (), tuple(warnings))

    blocked = []
    for topic in course.topics:
        if statuses.get(topic.id) == "Covered":
            continue
        unmet = tuple(
            item
            for item in prereqs[topic.id]
            if statuses.get(item, "Missing") != "Covered"
        )
        if unmet:
            blocked.append((len(unmet), weeks[topic.id], topic.id, unmet))
    if not blocked:
        return Recommendation((), None, (), tuple(warnings))

    _, _, _, unmet = min(blocked)
    return Recommendation((), None, unmet, tuple(warnings))
