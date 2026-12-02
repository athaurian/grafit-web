import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { act } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  hasMoreAbove,
  hasMoreBelow,
  QuickSwitcher,
} from "../src/components/QuickSwitcher";
import type { CourseMeta, Status } from "../src/types";
import { createRuntimeDom } from "./runtimeDom";

const firstCourse: CourseMeta = {
  id: "first-course",
  code: "FIRST",
  name: "First course",
  term: "First term",
  topic_count: 2,
  topic_ids: ["ddp1-w06-functions", "custom-topic"],
  topic_labels: {
    "ddp1-w06-functions": "Functions, Parameters, and Type Hints",
    "custom-topic": "Original Custom Title",
  },
  audit_status: "Not Audited",
};

const secondCourse: CourseMeta = {
  id: "second-course",
  code: "SECOND",
  name: "Second course",
  term: "Second term",
  topic_count: 1,
  topic_ids: ["calc1-w05-derivative-fundamentals"],
  topic_labels: {
    "calc1-w05-derivative-fundamentals": "Derivative fundamentals",
  },
  audit_status: "Audited",
};

const statusesByCourse: Record<string, Record<string, Status>> = {
  [firstCourse.id]: {
    "ddp1-w06-functions": "Partial",
    "custom-topic": "Missing",
  },
  [secondCourse.id]: {
    "calc1-w05-derivative-fundamentals": "Covered",
  },
};

function rect(top: number, bottom: number): DOMRect {
  return {
    top,
    bottom,
    left: 0,
    right: 400,
    width: 400,
    height: bottom - top,
    x: 0,
    y: top,
    toJSON() {
      return {};
    },
  } as DOMRect;
}

describe("QuickSwitcher scrim", () => {
  test("uses the shared modal scrim while open", async () => {
    const runtime = await createRuntimeDom();

    try {
      await runtime.render(
        <QuickSwitcher
          open
          courses={[firstCourse]}
          statusesByCourse={statusesByCourse}
          onClose={() => {}}
          onSelect={() => {}}
        />,
      );
      const scrim = runtime.window.document.querySelector(".gf-scrim.is-modal");
      expect(scrim).not.toBeNull();
      expect(scrim!.classList.contains("is-open")).toBe(true);

      await runtime.render(
        <QuickSwitcher
          open={false}
          courses={[firstCourse]}
          statusesByCourse={statusesByCourse}
          onClose={() => {}}
          onSelect={() => {}}
        />,
      );
      expect(scrim!.classList.contains("is-open")).toBe(false);
    } finally {
      await runtime.cleanup();
    }
  });
});

describe("QuickSwitcher row spacing", () => {
  test("matches the leading icon gap to the row inset", () => {
    const css = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
    const row = css.match(/\n\.gf-switch-row \{([\s\S]*?)\n\}/)?.[1] ?? "";

    expect(row).toContain("gap: var(--gf-space-12)");
    expect(row).toContain("padding: var(--gf-space-8) var(--gf-space-12)");
  });
});

describe("QuickSwitcher topic labels", () => {
  test("shows polished labels for curated topics and original labels otherwise", () => {
    const markup = renderToStaticMarkup(
      <QuickSwitcher
        open={false}
        courses={[firstCourse]}
        statusesByCourse={statusesByCourse}
        onClose={() => {}}
        onSelect={() => {}}
      />,
    );

    expect(markup).toContain(
      '<span class="gf-switch-label">Functions, parameter passing, and type hints</span>',
    );
    expect(markup).toContain(
      '<span class="gf-switch-label">Original Custom Title</span>',
    );
    expect(markup).not.toContain("Functions, Parameters, and Type Hints");
  });

  test("searches the polished topic wording", async () => {
    const runtime = await createRuntimeDom();

    try {
      await runtime.render(
        <QuickSwitcher
          open={false}
          courses={[firstCourse]}
          statusesByCourse={statusesByCourse}
          onClose={() => {}}
          onSelect={() => {}}
        />,
      );
      const field = runtime.query<HTMLInputElement>(".gf-switch-field");
      field.value = "parameter passing";
      await act(async () => {
        field.dispatchEvent(new runtime.window.Event("input", { bubbles: true }));
      });

      expect(
        Array.from(runtime.container.querySelectorAll(".gf-switch-label")).map(
          (label) => label.textContent,
        ),
      ).toEqual(["Functions, parameter passing, and type hints"]);
    } finally {
      await runtime.cleanup();
    }
  });

  test("spans courses with each course code and its own status", () => {
    const markup = renderToStaticMarkup(
      <QuickSwitcher
        open={false}
        courses={[firstCourse, secondCourse]}
        statusesByCourse={statusesByCourse}
        onClose={() => {}}
        onSelect={() => {}}
      />,
    );
    const rows = Array.from(
      markup.matchAll(
        /<button[^>]*class="gf-switch-row[^"]*"[^>]*>([\s\S]*?)<\/button>/g,
      ),
      (match) => match[1],
    );

    expect(rows).toHaveLength(3);
    expect(rows[0]).toContain(
      '<span class="gf-switch-label">Functions, parameter passing, and type hints</span>',
    );
    expect(rows[0]).toContain('<span class="gf-switch-course">FIRST</span>');
    expect(rows[0]).toContain("is-partial");
    expect(rows[1]).toContain(
      '<span class="gf-switch-label">Original Custom Title</span>',
    );
    expect(rows[1]).toContain('<span class="gf-switch-course">FIRST</span>');
    expect(rows[1]).toContain("is-missing");
    expect(rows[2]).toContain(
      '<span class="gf-switch-label">Derivatives and differentiation rules</span>',
    );
    expect(rows[2]).toContain('<span class="gf-switch-course">SECOND</span>');
    expect(rows[2]).toContain("is-covered");
  });

  test("selects the next result with the keyboard", async () => {
    const runtime = await createRuntimeDom();
    const selected: string[] = [];

    try {
      await runtime.render(
        <QuickSwitcher
          open={false}
          courses={[firstCourse, secondCourse]}
          statusesByCourse={statusesByCourse}
          onClose={() => {}}
          onSelect={(id) => selected.push(id)}
        />,
      );
      const field = runtime.query<HTMLInputElement>(".gf-switch-field");
      await act(async () => {
        field.dispatchEvent(
          new runtime.window.KeyboardEvent("keydown", {
            key: "ArrowDown",
            bubbles: true,
          }),
        );
      });
      await act(async () => {
        field.dispatchEvent(
          new runtime.window.KeyboardEvent("keydown", {
            key: "Enter",
            bubbles: true,
          }),
        );
      });

      expect(selected).toEqual(["custom-topic"]);
    } finally {
      await runtime.cleanup();
    }
  });

  test("uses the shared empty class when no topic matches", () => {
    const markup = renderToStaticMarkup(
      <QuickSwitcher
        open={false}
        courses={[]}
        statusesByCourse={{}}
        onClose={() => {}}
        onSelect={() => {}}
      />,
    );

    expect(markup).toContain('<p class="gf-empty">No matching topics.</p>');
  });

  test("uses sticky edge dividers for scrollable results", () => {
    const markup = renderToStaticMarkup(
      <QuickSwitcher
        open={false}
        courses={[firstCourse, secondCourse]}
        statusesByCourse={statusesByCourse}
        onClose={() => {}}
        onSelect={() => {}}
      />,
    );
    const css = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
    const edge =
      css.match(
        /\n\.gf-switch-list::before,\n\.gf-switch-list::after \{([\s\S]*?)\n\}/,
      )?.[1] ?? "";
    const active =
      css.match(
        /\n\.gf-switch-list\.has-more-above::before,\n\.gf-switch-list\.has-more-below::after \{([\s\S]*?)\n\}/,
      )?.[1] ?? "";

    expect(markup).toContain('class="gf-switch-list"');
    expect(markup).not.toContain("gf-switch-sentinel");
    expect(edge).toContain("position: sticky");
    expect(edge).toContain("height: 1px");
    expect(edge).toContain("--md-sys-color-outline-variant");
    expect(edge).not.toContain("linear-gradient");
    expect(active).toContain("opacity: 1");
  });

  test("measures the dividers against the true scroll edges", () => {
    expect(hasMoreAbove(0)).toBe(false);
    expect(hasMoreAbove(0.5)).toBe(false);
    expect(hasMoreAbove(1)).toBe(true);
    expect(hasMoreBelow(136, 440, 576)).toBe(false);
    expect(hasMoreBelow(135, 440, 576)).toBe(true);
    expect(hasMoreBelow(128, 440, 576)).toBe(true);
    expect(hasMoreBelow(0, 440, 576)).toBe(true);
    expect(hasMoreBelow(0, 440, 400)).toBe(false);
  });

  test("lets the mobile result list fill the visible viewport", () => {
    const css = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
    const mobileList =
      css.match(
        /\n {2}\.gf-command-dialog \.gf-switch-list \{([\s\S]*?)\n {2}\}/,
      )?.[1] ?? "";

    expect(mobileList).toContain("flex: 1 1 auto");
    expect(mobileList).toContain("min-height: 0");
    expect(mobileList).toContain("max-height: none");
    expect(mobileList).not.toContain("220px");
  });

  test("caps the compact dialog at half the viewport", () => {
    const css = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
    const capped =
      css.match(
        /@media \(max-width: 599px\) \{\n {2}md-dialog\.gf-command-dialog,[\s\S]*?\n\}/,
      )?.[0] ?? "";

    expect(capped).toContain("50dvh");
    expect(capped).toContain("var(--gf-visible-height, 100dvh)");
  });

  test("leads with the active course on an empty query", () => {
    const markup = renderToStaticMarkup(
      <QuickSwitcher
        open={false}
        courses={[firstCourse, secondCourse]}
        statusesByCourse={statusesByCourse}
        activeCourseId={secondCourse.id}
        onClose={() => {}}
        onSelect={() => {}}
      />,
    );
    const courses = Array.from(
      markup.matchAll(/<span class="gf-switch-course">([^<]+)<\/span>/g),
      (match) => match[1],
    );

    expect(courses).toEqual(["SECOND", "FIRST", "FIRST"]);
  });

  test("lets a stronger match in another course outrank the active course", async () => {
    const runtime = await createRuntimeDom();

    try {
      await runtime.render(
        <QuickSwitcher
          open={false}
          courses={[firstCourse, secondCourse]}
          statusesByCourse={statusesByCourse}
          activeCourseId={firstCourse.id}
          onClose={() => {}}
          onSelect={() => {}}
        />,
      );
      const field = runtime.query<HTMLInputElement>(".gf-switch-field");
      field.value = "d";
      await act(async () => {
        field.dispatchEvent(new runtime.window.Event("input", { bubbles: true }));
      });

      expect(
        Array.from(runtime.container.querySelectorAll(".gf-switch-course")).map(
          (course) => course.textContent,
        ),
      ).toEqual(["SECOND", "FIRST"]);
    } finally {
      await runtime.cleanup();
    }
  });

  test("fuzzily matches a topic label with a typo", async () => {
    const runtime = await createRuntimeDom();

    try {
      await runtime.render(
        <QuickSwitcher
          open={false}
          courses={[firstCourse, secondCourse]}
          statusesByCourse={statusesByCourse}
          onClose={() => {}}
          onSelect={() => {}}
        />,
      );
      const field = runtime.query<HTMLInputElement>(".gf-switch-field");
      field.value = "paramter";
      await act(async () => {
        field.dispatchEvent(new runtime.window.Event("input", { bubbles: true }));
      });

      expect(
        Array.from(runtime.container.querySelectorAll(".gf-switch-label")).map(
          (label) => label.textContent,
        ),
      ).toEqual(["Functions, parameter passing, and type hints"]);
    } finally {
      await runtime.cleanup();
    }
  });

  test("marks the matched characters without changing the label text", async () => {
    const runtime = await createRuntimeDom();

    try {
      await runtime.render(
        <QuickSwitcher
          open={false}
          courses={[firstCourse]}
          statusesByCourse={statusesByCourse}
          onClose={() => {}}
          onSelect={() => {}}
        />,
      );
      const field = runtime.query<HTMLInputElement>(".gf-switch-field");
      field.value = "parameter";
      await act(async () => {
        field.dispatchEvent(new runtime.window.Event("input", { bubbles: true }));
      });

      const label = runtime.query<HTMLElement>(".gf-switch-label");
      expect(label.innerHTML).toBe(
        'Functions, <mark class="gf-switch-match">parameter</mark> passing, and type hints',
      );
      expect(label.textContent).toBe("Functions, parameter passing, and type hints");

      const css = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
      const mark = css.match(/\n\.gf-switch-match \{([\s\S]*?)\n\}/)?.[1] ?? "";
      expect(mark).toContain("--md-sys-color-tertiary-container");
      expect(mark).toContain("--md-sys-color-on-tertiary-container");
    } finally {
      await runtime.cleanup();
    }
  });

  test("scrolls a keyboard-selected result into view by the nearest edge", async () => {
    const runtime = await createRuntimeDom();

    try {
      await runtime.render(
        <QuickSwitcher
          open={false}
          courses={[firstCourse, secondCourse]}
          statusesByCourse={statusesByCourse}
          onClose={() => {}}
          onSelect={() => {}}
        />,
      );
      const list = runtime.query<HTMLDivElement>(".gf-switch-list");
      const rows = Array.from(list.querySelectorAll<HTMLElement>('[role="option"]'));
      expect(rows).toHaveLength(3);

      runtime.mockProperty(list, "scrollTop", 0);
      runtime.mockProperty(list, "getBoundingClientRect", () => rect(0, 100));
      rows.forEach((row, position) => {
        runtime.mockProperty(row, "getBoundingClientRect", () => {
          const top = position * 48 - list.scrollTop;
          return rect(top, top + 48);
        });
      });

      const field = runtime.query<HTMLInputElement>(".gf-switch-field");
      const press = async (key: string) => {
        await act(async () => {
          field.dispatchEvent(
            new runtime.window.KeyboardEvent("keydown", {
              key,
              bubbles: true,
            }),
          );
        });
      };

      await press("ArrowDown");
      expect(list.scrollTop).toBe(0);

      await press("ArrowDown");
      expect(list.scrollTop).toBe(44);

      await press("ArrowDown");
      expect(list.scrollTop).toBe(0);
    } finally {
      await runtime.cleanup();
    }
  });
});
