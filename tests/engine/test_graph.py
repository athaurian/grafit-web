"""Dependency graph helper tests."""

from grafit_engine import ancestors, dependents, labels, load_course, prerequisites
from helpers import course, edge, topic
from paths import ROOT

DATASET = ROOT / "data" / "courses" / "ddp1.json"


def test_labels_use_week_and_title():
    course = load_course(DATASET)
    result = labels(course)
    first = course.topics[0]
    assert result[first.id] == f"Week {first.week}, {first.title}"


def test_direct_prerequisites_follow_edges():
    course = load_course(DATASET)
    result = prerequisites(course)
    for item in course.edges:
        assert item.source in result[item.target]


def test_direct_dependents_follow_edges():
    course = load_course(DATASET)
    result = dependents(course)
    for item in course.edges:
        assert item.target in result[item.source]


def test_every_topic_has_an_entry_in_each_graph_map():
    course = load_course(DATASET)
    ids = {item.id for item in course.topics}
    assert set(labels(course)) == ids
    assert set(prerequisites(course)) == ids
    assert set(dependents(course)) == ids


def test_ancestors_measure_transitive_distance():
    sample = course(
        [topic("a", 1), topic("b", 2), topic("c", 3)],
        [edge("a", "b"), edge("b", "c")],
    )
    assert ancestors(sample, "c") == {"b": 1, "a": 2}
    assert ancestors(sample, "a") == {}
