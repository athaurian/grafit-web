import { readFileSync } from "node:fs";
import { describe, expect, test } from "bun:test";
import { act } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SummaryAlerts } from "../src/components/SummaryAlerts";
import type { ViewData } from "../src/types";
import { createRuntimeDom } from "./runtimeDom";

function viewWithWarnings(count: number): ViewData {
  const warnings = Array.from({ length: count }, (_, index) => ({
    topic_id: `topic-${index}`,
    prerequisite_id: `prerequisite-${index}`,
  }));
  const labels = Object.fromEntries(
    warnings.flatMap((warning) => [
      [warning.topic_id, `Topic ${warning.topic_id}`],
      [warning.prerequisite_id, `Prerequisite ${warning.prerequisite_id}`],
    ]),
  );

  return {
    labels,
    prerequisites: {},
    dependents: {},
    chain: {},
    statuses: {},
    recommendation: {
      eligible: [],
      next_topic: "topic-0",
      blocking: [],
      warnings,
    },
    errors: [],
    counts: {
      topics: count * 2,
      edges: 0,
      covered: count,
      partial: 0,
      missing: count,
    },
  };
}

function renderBanner(count: number): string {
  const view = viewWithWarnings(count);
  return renderToStaticMarkup(
    <SummaryAlerts view={view} onInspect={() => {}} />,
  );
}

describe("SummaryAlerts prerequisite warnings", () => {
  test("collapses multiple warnings into one expandable summary", () => {
    const markup = renderBanner(2);

    expect(markup).toContain('<div class="gf-warning-group">');
    expect(markup).toContain('class="gf-warning gf-warning-summary"');
    expect(markup).toContain('aria-expanded="false"');
    expect(markup).toContain(
      '<span class="gf-warning-text" aria-live="polite">2 prerequisite chain warnings</span>',
    );
    expect(markup).toContain("Review");
    expect(markup).not.toContain("gf-warning-body");
    expect(markup).not.toContain("gf-warning-list");
  });

  test("expands the warning group to show each warning", async () => {
    const runtime = await createRuntimeDom();

    try {
      await runtime.render(
        <SummaryAlerts view={viewWithWarnings(2)} onInspect={() => {}} />,
      );
      const toggle = runtime.query<HTMLButtonElement>(".gf-warning-summary");
      expect(toggle.getAttribute("aria-expanded")).toBe("false");
      expect(runtime.container.querySelector(".gf-warning-body")).toBeNull();

      await act(async () => {
        toggle.click();
      });

      expect(toggle.getAttribute("aria-expanded")).toBe("true");
      expect(
        toggle
          .querySelector(".gf-warning-chevron")
          ?.classList.contains("is-open"),
      ).toBe(true);

      const body = runtime.query(".gf-warning-body");
      expect(body.classList.contains("is-open")).toBe(true);
      expect(body.querySelectorAll(".gf-warning-bullet")).toHaveLength(2);
      expect(body.querySelectorAll("svg")).toHaveLength(0);
      expect(body.querySelectorAll('[role="status"]')).toHaveLength(0);
      expect(body.textContent).toContain(
        "Topic topic-0 is marked Covered, but Prerequisite prerequisite-0 is not Covered.",
      );
      expect(body.textContent).toContain(
        "Topic topic-1 is marked Covered, but Prerequisite prerequisite-1 is not Covered.",
      );
      const inspectLabels = Array.from(
        body.querySelectorAll(".gf-warning-action"),
      ).map((button) => button.getAttribute("aria-label"));
      expect(inspectLabels).toEqual([
        "Inspect Prerequisite prerequisite-0",
        "Inspect Prerequisite prerequisite-1",
      ]);
    } finally {
      await runtime.cleanup();
    }
  });

  test("keeps a single warning as one standalone row", () => {
    const markup = renderBanner(1);

    expect(markup).not.toContain("gf-warning-group");
    expect(markup).toContain(
      "Topic topic-0 is marked Covered, but Prerequisite prerequisite-0 is not Covered.",
    );
    expect(markup.match(/class="gf-warning"/g)).toHaveLength(1);
    expect(markup).toContain('class="gf-warning" role="status"><svg');
    expect(markup).not.toContain("gf-warning-bullet");
  });

  test("uses polished topic labels in warning copy and inspect names", () => {
    const view = viewWithWarnings(1);
    view.labels["ddp1-w06-functions"] =
      "Week 6, Functions, Parameters, and Type Hints";
    view.labels["ddp1-w05-text-files"] =
      "Week 5, Text Files and Exception Handling";
    view.recommendation.warnings = [
      {
        topic_id: "ddp1-w06-functions",
        prerequisite_id: "ddp1-w05-text-files",
      },
    ];
    const markup = renderToStaticMarkup(
      <SummaryAlerts view={view} onInspect={() => {}} />,
    );

    expect(markup).toContain(
      "Functions, parameter passing, and type hints is marked Covered, but Text files and exception handling is not Covered.",
    );
    expect(markup).toContain(
      'aria-label="Inspect Text files and exception handling"',
    );
    expect(markup).not.toContain("Functions, Parameters, and Type Hints");
    expect(markup).not.toContain("Text Files and Exception Handling");
  });
});

describe("SummaryAlerts actions", () => {
  test("invokes inspect for a warning control", async () => {
    const runtime = await createRuntimeDom();
    const inspected: string[] = [];

    try {
      await runtime.render(
        <SummaryAlerts
          view={viewWithWarnings(1)}
          onInspect={(id) => inspected.push(id)}
        />,
      );
      await act(async () => {
        runtime
          .query(".gf-warning-action")
          .dispatchEvent(
            new runtime.window.MouseEvent("click", { bubbles: true }),
          );
      });

      expect(inspected).toEqual(["prerequisite-0"]);
    } finally {
      await runtime.cleanup();
    }
  });
});

describe("SummaryAlerts marker", () => {
  test("aligns the bullet with the first line of warning text", () => {
    const css = readFileSync(
      new URL("../src/index.css", import.meta.url),
      "utf8",
    );
    const bullet = css.match(/\.gf-warning-bullet \{([\s\S]*?)\n\}/)?.[1] ?? "";
    const text = css.match(/\.gf-warning-text \{([\s\S]*?)\n\}/)?.[1] ?? "";
    const icon = css.match(/\.gf-warning svg \{([\s\S]*?)\n\}/)?.[1] ?? "";
    const warning = css.match(/\.gf-warning \{([\s\S]*?)\n\}/)?.[1] ?? "";

    expect(bullet).toContain("width: 16px");
    expect(bullet).toContain("font-size: 14px");
    expect(bullet).toContain("line-height: 20px");
    expect(bullet).not.toContain("margin-top");
    expect(text).toContain("flex: 1");
    expect(warning).toContain("gap: var(--gf-space-16)");
    expect(css).toContain(
      ".gf-warning {\n  display: flex;\n  align-items: flex-start;",
    );
    expect(css).toContain("font-size: 14px;\n  line-height: 20px;");
    expect(icon).toContain("margin-top: var(--gf-space-2)");
  });
});
