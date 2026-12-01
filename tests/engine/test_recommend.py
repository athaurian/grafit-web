"""Recommendation and warning tests."""

from grafit_engine import recommend
from helpers import course, edge, statuses, topic


def test_topics_without_prerequisites_are_eligible():
    sample = course([topic("a", 1), topic("b", 2)])
    result = recommend(sample, statuses(sample))
    assert result.eligible == ("a", "b")
    assert result.next_topic == "a"


def test_prerequisite_must_be_covered():
    sample = course(
        [topic("a", 1), topic("b", 2)],
        [edge("a", "b")],
    )
    result = recommend(sample, statuses(sample, a="Partial"))
    assert "b" not in result.eligible
    assert result.next_topic == "a"
    assert result.blocking == ()


def test_partial_eligible_topic_sorts_before_others():
    sample = course([topic("a", 3), topic("b", 2), topic("c", 1)])
    assert recommend(sample, statuses(sample, b="Partial")).next_topic == "b"


def test_covered_topic_with_unmet_prerequisite_warns():
    sample = course(
        [topic("a", 1), topic("b", 2)],
        [edge("a", "b")],
    )
    result = recommend(sample, statuses(sample, a="Partial", b="Covered"))
    assert len(result.warnings) == 1
    assert result.warnings[0].topic_id == "b"
    assert result.warnings[0].prerequisite_id == "a"


def test_eligible_result_has_no_blocking_prerequisites():
    sample = course(
        [topic("a", 1), topic("b", 2)],
        [edge("a", "b")],
    )
    result = recommend(sample, statuses(sample))
    assert result.next_topic == "a"
    assert result.blocking == ()


def test_covered_topic_is_not_recommended():
    sample = course([topic("a", 1), topic("b", 2)])
    result = recommend(sample, statuses(sample, a="Covered"))
    assert result.eligible == ("b",)
    assert result.next_topic == "b"


def test_all_covered_returns_no_next_topic():
    sample = course([topic("a", 1), topic("b", 2)])
    result = recommend(sample, statuses(sample, a="Covered", b="Covered"))
    assert result.eligible == ()
    assert result.next_topic is None
    assert result.blocking == ()


def test_blocking_prerequisites_are_reported_when_nothing_is_eligible():
    sample = course(
        [topic("a", 1), topic("b", 2)],
        [edge("a", "b"), edge("b", "a")],
    )
    result = recommend(sample, statuses(sample))
    assert result.eligible == ()
    assert result.next_topic is None
    assert result.blocking == ("b",)
