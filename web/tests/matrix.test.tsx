import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { Matrix } from "../src/components/Matrix";
import type { Course, Topic, ViewData } from "../src/types";

function topic(id: string, title: string): Topic {
  return {
    id,
    week: 1,
    sub_cpmk: "Test learning outcome",
    title,
    prerequisites: [],
    reference: {
      availability: "none",
      slide_file_titles: [],
      slide_numbers_by_key: {},
      lab_topic: null,
      location_label: null,
      question_codes: [],
      provenance: "Test fixture",
      publication_ready: false,
      material_keys: [],
      supporting_materials: [],
    },
    study: {
      readings: [],
      exercises: [],
      recommended: [],
      materials: [],
    },
  };
}

function renderMatrix(
  topics: Topic[],
  statuses: Record<string, "Covered" | "Partial" | "Missing"> = {},
): string {
  const course: Course = {
    id: "test-course",
    code: "TEST",
    name: "Test course",
    term: "Test term",
    reviewed_on: "2026-11-28",
    source_scope_label: "Test fixture",
    audit_status: "Audited",
    topics,
    edges: [],
    unassigned_materials: [],
    bibliography: [],
  };
  const view: ViewData = {
    labels: Object.fromEntries(topics.map((item) => [item.id, item.title])),
    prerequisites: {},
    dependents: {},
    chain: {},
    statuses: {},
    recommendation: {
      eligible: [],
      next_topic: null,
      blocking: [],
      warnings: [],
    },
    errors: [],
    counts: {
      topics: topics.length,
      edges: 0,
      covered: 0,
      partial: 0,
      missing: topics.length,
    },
  };
  return renderToStaticMarkup(
    <Matrix
      course={course}
      view={view}
      statuses={statuses}
      selectedTopic={topics[0]?.id ?? ""}
      chainOnly={false}
      onSelectTopic={() => {}}
      onInspect={() => {}}
    />,
  );
}

describe("Matrix header", () => {
  test("shows the title and subtitle without a next action or progress summary", () => {
    const markup = renderMatrix([topic("custom-topic", "Custom topic")]);
    const header = markup.slice(
      markup.indexOf('class="gf-matrix-head"'),
      markup.indexOf("<table"),
    );

    expect(header).toContain("Weekly matrix");
    expect(header).toContain(
      '<p class="gf-matrix-subtitle">Select a topic, then use Details to update its status.</p>',
    );
    expect(header).not.toContain("Up next");
    expect(header).not.toContain("gf-compact-next");
    expect(header).not.toContain("gf-next-icon");
    expect(header.match(/<p(?:\s|>)/g)).toHaveLength(1);
    expect(header).not.toContain("gf-progress");
    expect(markup).not.toContain("gf-overview");
  });
});

describe("Matrix term break", () => {
  test("uses a concise label for gaps between teaching weeks", () => {
    const first = topic("first", "First topic");
    const later = { ...topic("later", "Later topic"), week: 4 };
    const markup = renderMatrix([first, later]);

    expect(markup).toContain('class="gf-break-row"');
    expect(markup).toContain("Midterm break");
    expect(markup).not.toContain("Midterm exam period and review");
  });
});

describe("Matrix status icons", () => {
  test("shows only the status icon with an accessible label", () => {
    const covered = renderMatrix([topic("covered", "Covered topic")], {
      covered: "Covered",
    });
    const partial = renderMatrix([topic("partial", "Partial topic")], {
      partial: "Partial",
    });
    const missing = renderMatrix([topic("missing", "Missing topic")]);

    expect(covered).toContain('class="gf-matrix-status is-covered"');
    expect(covered).toContain('aria-label="Status: Covered"');
    expect(partial).toContain('aria-label="Status: Partial"');
    expect(missing).toContain('aria-label="Status: Missing"');
    expect(covered).not.toContain("gf-matrix-status-label");
    expect(partial).not.toContain("gf-matrix-status-label");
    expect(missing).not.toContain("gf-matrix-status-label");
  });
});

describe("Matrix topic labels", () => {
  test("uses the graph's polished title for curated topics", () => {
    const markup = renderMatrix([
      topic(
        "ddp1-w06-functions",
        "Functions, Parameters, and Type Hints",
      ),
    ]);

    expect(markup).toContain(
      '<span class="gf-topic">Functions, parameter passing, and type hints',
    );
    expect(markup).not.toContain("Functions, Parameters, and Type Hints");
  });

  test("retains original titles for uncurated topic ids", () => {
    const markup = renderMatrix([topic("custom-topic", "Original Custom Title")]);

    expect(markup).toContain(
      '<span class="gf-topic">Original Custom Title',
    );
  });
});

describe("Matrix highlight styling", () => {
  test("uses Adwaita Sans week numbers and a tonal selected row", () => {
    const css = readFileSync(
      new URL("../src/index.css", import.meta.url),
      "utf8",
    );
    const week = css.match(/\n\.gf-week \{([\s\S]*?)\n\}/)?.[1] ?? "";
    const hover =
      css.match(/\n\.gf-table tbody tr:hover \{([\s\S]*?)\n\}/)?.[1] ?? "";
    const selected =
      css.match(/\n\.gf-table tbody tr\.is-selected \{([\s\S]*?)\n\}/)?.[1] ??
      "";
    const weekAlignment =
      css.match(
        /\n\.gf-table thead th:first-child,\n\.gf-table tbody td:first-child \{([\s\S]*?)\n\}/,
      )?.[1] ?? "";
    const statusAlignment =
      css.match(
        /\n\.gf-table thead th:last-child,\n\.gf-table tbody td:last-child \{([\s\S]*?)\n\}/,
      )?.[1] ?? "";

    expect(week).toContain("font-family: var(--font-sans)");
    expect(week).toContain("font-variant-numeric: tabular-nums");
    expect(week).not.toContain("--font-mono");
    expect(weekAlignment).toContain("text-align: center");
    expect(statusAlignment).toContain("text-align: center");
    expect(hover).toContain("var(--md-sys-color-on-surface) 8%");
    expect(selected).toContain(
      "background: var(--md-sys-color-primary-container)",
    );
    expect(selected).toContain(
      "color: var(--md-sys-color-on-primary-container)",
    );
    expect(selected).not.toContain("box-shadow");
  });
});

describe("Matrix type scale", () => {
  test("sizes header labels and week numbers against topic names", () => {
    const css = readFileSync(
      new URL("../src/index.css", import.meta.url),
      "utf8",
    );
    const head = css.match(/\.gf-table thead th \{([\s\S]*?)\n\}/)?.[1] ?? "";
    const week = css.match(/\.gf-week \{([\s\S]*?)\n\}/)?.[1] ?? "";
    const topic = css.match(/\.gf-topic \{([\s\S]*?)\n\}/)?.[1] ?? "";

    expect(head).toContain("font-size: 12px");
    expect(head).toContain("line-height: 16px");
    expect(week).toContain("font-size: 14px");
    expect(week).toContain("line-height: 20px");
    expect(topic).toContain("font-size: 14px");
    expect(topic).toContain("line-height: 20px");
  });
});
