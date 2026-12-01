import { describe, expect, test } from "bun:test";
import { act, type ComponentProps } from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { OverviewView } from "../src/components/OverviewView";
import type { CourseMeta, Status } from "../src/types";
import { createRuntimeDom } from "./runtimeDom";

const course: CourseMeta = {
  id: "test-course",
  code: "TEST",
  name: "Test course",
  term: "Test term",
  topic_count: 2,
  topic_ids: ["one", "two"],
  topic_labels: { one: "One", two: "Two" },
  audit_status: "Audited",
};

const secondCourse: CourseMeta = {
  id: "second-course",
  code: "SECOND",
  name: "Second course",
  term: "Second term",
  topic_count: 2,
  topic_ids: ["three", "four"],
  topic_labels: { three: "Three", four: "Four" },
  audit_status: "Audited",
};

const statuses = { one: "Covered", two: "Partial" } as const;

const baseProps: ComponentProps<typeof OverviewView> = {
  courses: [course, secondCourse],
  course,
  statusesByCourse: {
    [course.id]: statuses,
    [secondCourse.id]: { three: "Covered", four: "Covered" },
  },
  onOpenCourse: () => {},
  onImported: () => {},
  onReset: () => {},
  onClose: () => {},
};

function renderOverview(
  overrides: Partial<ComponentProps<typeof OverviewView>> = {},
): string {
  return renderToStaticMarkup(<OverviewView {...baseProps} {...overrides} />);
}

describe("OverviewView portfolio", () => {
  test("shows combined coverage and course cards", () => {
    const markup = renderOverview();

    expect(markup).toContain('class="gf-page gf-progress-page"');
    expect(markup).toContain('id="progress-overall-title"');
    expect(markup).toContain("Overall coverage");
    expect(markup).toContain('class="gf-course-progress-grid"');
    expect(markup).toContain("3 of 4 topics covered");
    expect(markup).toContain(
      '<span class="gf-progress-number">75<span>%</span></span>',
    );
    expect(markup).toContain('class="gf-progress-count-label">Covered</span>');
    expect(markup).toContain('class="gf-progress-count-label">Partial</span>');
    expect(markup).toContain('class="gf-progress-count-label">Missing</span>');
    expect(markup).toContain("2 of 2 started");
    expect(markup).toContain('class="gf-course-progress-card is-current"');
    expect(markup).toContain('aria-current="true"');
    expect(markup).toContain(
      'aria-label="Open Test course, Current course, 50% covered"',
    );
    expect(markup).toContain(
      'aria-label="Open Second course, 100% covered"',
    );
    expect(markup).not.toContain("gf-course-progress-header");
    expect(markup).not.toContain("gf-course-progress-code");
    expect(markup).not.toContain("gf-course-progress-current");
    expect(markup).not.toContain("gf-course-progress-row");
    expect(markup).not.toContain("gf-reading-page");
    expect(markup).not.toContain("gf-progress-notes");
  });

  test("uses a two-column card body with the meter across the bottom", () => {
    const markup = renderOverview();
    const cards =
      markup.match(
        /<button[^>]*class="gf-course-progress-card[^"]*"[^>]*>[\s\S]*?<\/button>/g,
      ) ?? [];

    expect(cards).toHaveLength(2);
    for (const card of cards) {
      expect(card).toMatch(
        /^<button[^>]*><svg class="gf-course-progress-open"[^>]*aria-hidden="true"[^>]*focusable="false">/,
      );
      expect(card).not.toContain("gf-course-progress-header");
      expect(card).not.toContain("gf-course-progress-coverage");
      expect(card).not.toContain("gf-course-progress-metrics");

      const identityClass = 'class="gf-course-progress-identity"';
      const countsClass = 'class="gf-course-progress-counts"';
      const percentClass = 'class="gf-course-progress-percent"';
      const meterClass = 'class="gf-meter"';

      expect(card.indexOf(identityClass)).toBeLessThan(
        card.indexOf(countsClass),
      );
      expect(card.indexOf(countsClass)).toBeLessThan(
        card.indexOf(percentClass),
      );
      expect(card.indexOf(percentClass)).toBeLessThan(
        card.indexOf(meterClass),
      );

      const counts = card.slice(
        card.indexOf(countsClass),
        card.indexOf(percentClass),
      );
      const coveredIndex = counts.indexOf(
        'class="gf-course-progress-count is-covered"',
      );
      const partialIndex = counts.indexOf(
        'class="gf-course-progress-count is-partial"',
      );
      const missingIndex = counts.indexOf(
        'class="gf-course-progress-count is-missing"',
      );
      expect(coveredIndex).toBeLessThan(partialIndex);
      expect(partialIndex).toBeLessThan(missingIndex);
      expect(counts).toMatch(/aria-label="Covered: \d+"/);
      expect(counts).toMatch(/aria-label="Partial: \d+"/);
      expect(counts).toMatch(/aria-label="Missing: \d+"/);
      expect(counts).toContain(
        'class="gf-course-progress-count-label" aria-hidden="true"',
      );
    }
  });

  test("keeps the overall summary details left and the percentage right", () => {
    const css = readFileSync(
      new URL("../src/index.css", import.meta.url),
      "utf8",
    );
    const summary = [...css.matchAll(
      /\.gf-progress-page-summary \{([\s\S]*?)\n\}/g,
    )]
      .map((match) => match[1])
      .find((block) => block.includes("grid-template-areas"));
    expect(summary).toBeDefined();
    expect(summary).toContain('grid-template-areas:\n    "counts percent"');
    expect(summary).toContain("grid-template-columns: minmax(0, 1fr) auto");
    expect(css).toContain(
      ".gf-progress-page-summary .gf-progress-counts {\n  justify-self: start;",
    );
    expect(summary).toContain("--gf-meter-height: 10px");
    expect(summary).toContain(
      "--gf-meter-gap: calc(var(--gf-meter-height) * 4 / 3)",
    );
    expect(summary).toContain("row-gap: var(--gf-meter-gap)");
    expect(css).toContain(
      ".gf-progress-page-summary .gf-meter {\n  height: var(--gf-meter-height);",
    );
    expect(css).toContain(
      ".gf-progress-number {\n  flex: none;\n  display: inline-flex;",
    );
    expect(css).toContain(
      ".gf-progress-number > span {\n  margin-left: var(--gf-space-2);",
    );
    expect(css).toContain("line-height: 1;");
    const progressHead = css.match(
      /\.gf-progress-section-head \{([\s\S]*?)\n\}/,
    )?.[1];
    expect(progressHead).toBeDefined();
    expect(progressHead).toContain("margin-bottom: var(--gf-heading-gap)");
  });

  test("uses compact grid spacing and hides card labels at narrow widths", () => {
    const css = readFileSync(
      new URL("../src/index.css", import.meta.url),
      "utf8",
    );
    const card = css.match(
      /\.gf-course-progress-card \{([\s\S]*?)\n\}/,
    )?.[1];
    const narrow = css.match(
      /@media \(max-width: 359px\) \{([\s\S]*?)\n\}/,
    )?.[1];
    expect(card).toBeDefined();
    expect(card).toContain("display: grid");
    expect(card).toContain('"identity action"');
    expect(card).toContain('"counts percent"');
    expect(card).toContain('"meter meter"');
    expect(card).toContain("--gf-meter-height: var(--gf-space-6)");
    expect(card).toContain(
      "--gf-meter-gap: calc(var(--gf-meter-height) * 4 / 3)",
    );
    expect(card).toContain("row-gap: 0");
    expect(css).toContain(".gf-course-progress-card > .gf-meter");
    expect(css).toContain("height: var(--gf-meter-height)");
    expect(css).toContain("margin-top: var(--gf-meter-gap)");
    expect(css).toContain(
      ".gf-course-progress-percent {\n  grid-area: percent;",
    );
    expect(css).toContain("line-height: 24px");
    expect(css).toContain(
      ".gf-course-progress-count-label {\n  display: none;",
    );
    const grid = css.match(/\.gf-course-progress-grid \{([\s\S]*?)\n\}/)?.[1];
    expect(grid).toBeDefined();
    expect(grid).toContain("gap: var(--gf-space-8)");
    expect(narrow).toBeDefined();
    expect(narrow).toContain("padding: var(--gf-space-12)");
    expect(narrow).toContain("column-gap: var(--gf-space-8)");
  });

  test("lifts hovered cards above the page instead of matching it", () => {
    const css = readFileSync(
      new URL("../src/index.css", import.meta.url),
      "utf8",
    );
    const hover = css.match(
      /\.gf-course-progress-card:hover \{([\s\S]*?)\n\}/,
    )?.[1];
    const body = css.match(/body \{([\s\S]*?)\n\}/)?.[1];

    expect(hover).toBeDefined();
    expect(body).toContain("background: var(--md-sys-color-surface)");
    expect(hover).toContain(
      "background: var(--md-sys-color-surface-container-high)",
    );
    expect(hover).not.toContain(
      "background: var(--md-sys-color-surface-container);",
    );
    expect(hover).toContain(
      "border-color: var(--md-sys-color-outline-variant)",
    );
  });

  test("shows app-wide data controls", () => {
    const markup = renderOverview();

    expect(markup).toContain(
      '<section class="gf-progress-manage" aria-labelledby="progress-manage-title">',
    );
    expect(markup).toContain('class="gf-progress-manage-summary"');
    expect(markup).toContain(
      '<h2 id="progress-manage-title" class="gf-progress-manage-label">Manage data</h2>',
    );
    expect(markup).not.toContain("<details");
    expect(markup).not.toContain("gf-progress-manage-chevron");
    expect(markup).not.toContain("gf-progress-manage-scope");
    expect(markup).not.toContain("All courses");
    expect(markup).toContain(
      "Export, import, and reset apply to every course.",
    );
    expect(markup).toContain("Download JSON");
    expect(markup).toContain("Load JSON");
    expect(markup).toContain("Reset all progress");
    expect(markup).toContain("Progress is stored only in this browser.");
    expect(markup).toContain('id="progress-confirm-dialog"');
  });

  test("keeps the Manage data heading on the section rhythm", () => {
    const css = readFileSync(
      new URL("../src/index.css", import.meta.url),
      "utf8",
    );
    const summary = css.match(
      /\.gf-progress-manage-summary \{([\s\S]*?)\n\}/,
    )?.[1];
    const scope = css.match(
      /\.gf-progress-data-scope \{([\s\S]*?)\n\}/,
    )?.[1];

    expect(summary).toContain("padding: var(--gf-space-16) 0 0");
    expect(scope).toContain("margin: var(--gf-heading-gap) 0 0");
  });

  test("opens the chosen course by activating its progress card", async () => {
    const runtime = await createRuntimeDom();
    const opened: string[] = [];

    try {
      await runtime.render(
        <OverviewView
          {...baseProps}
          onOpenCourse={(id) => opened.push(id)}
        />,
      );
      const card = Array.from(
        runtime.container.querySelectorAll<HTMLElement>(
          ".gf-course-progress-card",
        ),
      ).find((item) => item.textContent?.includes("Second course"));
      if (!card) throw new Error("Missing Second course card");
      expect(card.tagName.toLowerCase()).toBe("button");
      expect(card.getAttribute("aria-label")).toBe(
        "Open Second course, 100% covered",
      );
      expect(card.getAttribute("aria-current")).toBeNull();
      const icon = card.querySelector(".gf-course-progress-open");
      expect(icon?.parentElement).toBe(card);
      expect(icon?.tagName.toLowerCase()).toBe("svg");
      expect(icon?.getAttribute("aria-hidden")).toBe("true");
      expect(card.querySelector(".gf-course-progress-header")).toBeNull();
      expect(card.querySelector(".gf-course-progress-code")).toBeNull();
      expect(card.querySelector(".gf-course-progress-current")).toBeNull();
      expect(card.textContent).not.toContain("Open");
      expect(card.textContent).not.toContain("SECOND");
      expect(card.textContent).not.toContain("Current");

      await act(async () => {
        card.click();
      });

      expect(opened).toEqual([secondCourse.id]);
    } finally {
      await runtime.cleanup();
    }
  });

  test("caps the percentage at 99 until every topic is covered", () => {
    const topicIds = Array.from({ length: 200 }, (_, index) => `topic-${index}`);
    const largeCourse: CourseMeta = {
      ...course,
      topic_count: topicIds.length,
      topic_ids: topicIds,
    };
    const largeStatuses = Object.fromEntries(
      topicIds.slice(0, 199).map((topicId) => [topicId, "Covered"]),
    ) as Record<string, Status>;
    const markup = renderOverview({
      courses: [largeCourse],
      course: largeCourse,
      statusesByCourse: { [largeCourse.id]: largeStatuses },
    });

    expect(markup).toContain(
      '<span class="gf-progress-number">99<span>%</span></span>',
    );
    expect(markup).toContain("199 of 200 topics covered");
  });

  test("shows 100 percent when every topic is covered", () => {
    const markup = renderOverview({
      courses: [course],
      statusesByCourse: {
        [course.id]: { one: "Covered", two: "Covered" },
      },
    });

    expect(markup).toContain(
      '<span class="gf-progress-number">100<span>%</span></span>',
    );
  });
});

describe("OverviewView confirmations", () => {
  test("confirms app-wide reset and preserves progress on cancel", async () => {
    const runtime = await createRuntimeDom();
    let reset = 0;
    let opened = 0;
    let closed = 0;

    try {
      await runtime.render(
        <OverviewView
          {...baseProps}
          onReset={() => {
            reset += 1;
          }}
        />,
      );
      const dialog = runtime.query<HTMLElement>("#progress-confirm-dialog");
      runtime.mockProperty(dialog, "show", () => {
        opened += 1;
        dialog.setAttribute("open", "");
      });
      runtime.mockProperty(dialog, "close", () => {
        closed += 1;
        dialog.removeAttribute("open");
        dialog.dispatchEvent(new runtime.window.Event("close"));
      });
      const button = runtime.query<HTMLElement>(".gf-danger-btn");

      await act(async () => {
        button.click();
      });
      expect(reset).toBe(0);
      expect(opened).toBe(1);
      expect(runtime.query("#progress-confirm-title").textContent).toBe(
        "Reset all progress?",
      );
      expect(runtime.query("#progress-confirm-body").textContent).toBe(
        "This sets every topic in every course to Missing.",
      );
      expect(runtime.query(".gf-dialog-confirm").textContent).toBe("Confirm");
      expect(button.textContent).toContain("Reset all progress");

      await act(async () => {
        runtime.query<HTMLElement>(".gf-dialog-cancel").click();
      });
      expect(reset).toBe(0);
      expect(closed).toBe(1);
      expect(runtime.container.querySelector(".gf-msg")).toBeNull();
      expect(runtime.query("#progress-confirm-title").textContent).toBe(
        "Reset all progress?",
      );

      await act(async () => {
        dialog.dispatchEvent(new runtime.window.Event("closed"));
      });
      await act(async () => {
        button.click();
      });
      await act(async () => {
        runtime.query<HTMLElement>(".gf-dialog-confirm").click();
      });
      expect(reset).toBe(1);
      expect(closed).toBe(2);
      expect(
        runtime.query<HTMLElement>('.gf-msg[role="status"]').textContent,
      ).toBe("All progress reset. Every topic is now Missing.");

      await act(async () => {
        dialog.dispatchEvent(new runtime.window.Event("closed"));
      });
    } finally {
      await runtime.cleanup();
    }
  });

  test("confirms before importing app-wide progress", async () => {
    const runtime = await createRuntimeDom();
    let pickerOpened = 0;
    let opened = 0;
    let closed = 0;

    try {
      await runtime.render(<OverviewView {...baseProps} />);
      const dialog = runtime.query<HTMLElement>("#progress-confirm-dialog");
      runtime.mockProperty(dialog, "show", () => {
        opened += 1;
        dialog.setAttribute("open", "");
      });
      runtime.mockProperty(dialog, "close", () => {
        closed += 1;
        dialog.removeAttribute("open");
        dialog.dispatchEvent(new runtime.window.Event("close"));
      });
      const fileInput = runtime.query<HTMLInputElement>(".gf-file");
      runtime.mockProperty(fileInput, "click", () => {
        pickerOpened += 1;
      });
      const loadButton = Array.from(
        runtime.container.querySelectorAll<HTMLElement>("md-outlined-button"),
      ).find((button) => button.textContent?.includes("Load JSON"));
      if (!loadButton) throw new Error("Missing Load JSON button");

      await act(async () => {
        loadButton.click();
      });
      expect(pickerOpened).toBe(0);
      expect(opened).toBe(1);
      expect(runtime.query("#progress-confirm-title").textContent).toBe(
        "Load progress JSON?",
      );
      expect(runtime.query("#progress-confirm-body").textContent).toBe(
        "Loading replaces progress for every course in the file.",
      );
      expect(runtime.query(".gf-dialog-confirm").textContent).toBe("Load JSON");

      await act(async () => {
        runtime.query<HTMLElement>(".gf-dialog-cancel").click();
      });
      expect(pickerOpened).toBe(0);
      expect(closed).toBe(1);

      await act(async () => {
        dialog.dispatchEvent(new runtime.window.Event("closed"));
      });
      await act(async () => {
        loadButton.click();
      });
      await act(async () => {
        runtime.query<HTMLElement>(".gf-dialog-confirm").click();
      });
      expect(pickerOpened).toBe(1);
      expect(opened).toBe(2);
      expect(closed).toBe(2);

      await act(async () => {
        dialog.dispatchEvent(new runtime.window.Event("closed"));
      });
    } finally {
      await runtime.cleanup();
    }
  });
});
