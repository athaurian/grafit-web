import { describe, expect, test } from "bun:test";
import {
  buildExportRequest,
  combineCourseProgress,
  countStatusChanges,
  statusesForTopics,
  summarizeCourseProgress,
  summarizeProgress,
} from "../src/lib/progress";
import type { CourseMeta, Status } from "../src/types";

function course(id: string, topicIds: string[]): CourseMeta {
  return {
    id,
    code: id.toUpperCase(),
    name: `${id} course`,
    term: "Test term",
    topic_count: topicIds.length,
    topic_ids: topicIds,
    topic_labels: Object.fromEntries(topicIds.map((id) => [id, id])),
    audit_status: "Audited",
  };
}

describe("summarizeProgress", () => {
  test("counts only authoritative topic ids and defaults absent topics to Missing", () => {
    const counts = summarizeProgress(["one", "two", "three"], {
      one: "Covered",
      two: "Partial",
      stale: "Covered",
    });

    expect(counts).toEqual({
      total: 3,
      covered: 1,
      partial: 1,
      missing: 1,
      percent: 33,
    });
  });

  test("does not count Partial topics as Covered", () => {
    expect(summarizeProgress(["one", "two"], { one: "Partial" })).toEqual({
      total: 2,
      covered: 0,
      partial: 1,
      missing: 1,
      percent: 0,
    });
  });

  test("caps coverage at 99 until every topic is Covered", () => {
    const topicIds = Array.from({ length: 200 }, (_, index) => `topic-${index}`);
    const statuses = Object.fromEntries(
      topicIds.slice(0, 199).map((topicId) => [topicId, "Covered"]),
    ) as Record<string, Status>;

    expect(summarizeProgress(topicIds, statuses).percent).toBe(99);
    statuses["topic-199"] = "Covered";
    expect(summarizeProgress(topicIds, statuses).percent).toBe(100);
  });

  test("handles a course without topics", () => {
    expect(summarizeProgress([])).toEqual({
      total: 0,
      covered: 0,
      partial: 0,
      missing: 0,
      percent: 0,
    });
  });
});

describe("statusesForTopics", () => {
  test("keeps authoritative topics and defaults absent statuses to Missing", () => {
    expect(
      statusesForTopics(["one", "two"], { one: "Covered", stale: "Partial" }),
    ).toEqual({ one: "Covered", two: "Missing" });
  });
});

describe("buildExportRequest", () => {
  test("builds a full status map for every course", () => {
    const courses = [
      course("first", ["one", "two"]),
      course("second", ["three"]),
    ];

    expect(
      buildExportRequest(courses, {
        first: { one: "Covered", stale: "Partial" },
      }),
    ).toEqual({
      first: { statuses: { one: "Covered", two: "Missing" } },
      second: { statuses: { three: "Missing" } },
    });
  });
});

describe("countStatusChanges", () => {
  test("counts changed statuses across courses", () => {
    expect(
      countStatusChanges(
        {
          first: { one: "Covered", two: "Partial" },
          second: { three: "Missing" },
        },
        {
          first: { statuses: { one: "Covered", two: "Covered" } },
          second: { statuses: { three: "Missing" } },
        },
      ),
    ).toBe(1);
  });

  test("treats absent previous statuses as Missing", () => {
    expect(
      countStatusChanges(
        {},
        { first: { statuses: { one: "Covered" } } },
      ),
    ).toBe(1);
  });
});

describe("combineCourseProgress", () => {
  test("weights the combined percentage by topic count", () => {
    const courses = [
      course("small", ["small-one"]),
      course("large", ["large-one", "large-two", "large-three"]),
    ];
    const progress = summarizeCourseProgress(courses, {
      small: { "small-one": "Covered" },
      large: {},
    });

    expect(combineCourseProgress(progress)).toEqual({
      total: 4,
      covered: 1,
      partial: 0,
      missing: 3,
      percent: 25,
    });
  });

  test("combines status counts across every course", () => {
    const courses = [
      course("first", ["one", "two"]),
      course("second", ["three", "four", "five"]),
    ];
    const progress = summarizeCourseProgress(courses, {
      first: { one: "Covered", two: "Partial" },
      second: { three: "Covered", four: "Missing", five: "Partial" },
    });

    expect(combineCourseProgress(progress)).toEqual({
      total: 5,
      covered: 2,
      partial: 2,
      missing: 1,
      percent: 40,
    });
  });
});
