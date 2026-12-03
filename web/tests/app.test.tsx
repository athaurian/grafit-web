import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { act } from "react";
import App from "../src/App";
import type { Course, CourseMeta, Status, Topic, ViewData } from "../src/types";
import { createRuntimeDom } from "./runtimeDom";

type Runtime = Awaited<ReturnType<typeof createRuntimeDom>>;

interface AppRuntime extends Runtime {
  setWidth(width: number): Promise<void>;
}

function topic(
  id: string,
  week: number,
  title: string,
  prerequisites: string[],
): Topic {
  return {
    id,
    week,
    sub_cpmk: `Sub-CPMK ${week}`,
    title,
    prerequisites,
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

const topics = [
  topic("one", 1, "First topic", []),
  topic("two", 2, "Second topic", ["one"]),
];

const course: Course = {
  id: "test-course",
  code: "TEST",
  name: "Test course",
  term: "Test term",
  reviewed_on: "2026-11-30",
  source_scope_label: "Test fixture",
  audit_status: "Not Audited",
  topics,
  edges: [
    {
      source: "one",
      target: "two",
      basis: "curriculum_document",
      audit_status: "Audited",
    },
  ],
  unassigned_materials: [],
  bibliography: [],
};

const courseMeta: CourseMeta = {
  id: course.id,
  code: course.code,
  name: course.name,
  term: course.term,
  topic_count: topics.length,
  topic_ids: topics.map((topic) => topic.id),
  topic_labels: { one: "First topic", two: "Second topic" },
  audit_status: course.audit_status,
};

const secondCourseMeta: CourseMeta = {
  id: "second-course",
  code: "SECOND",
  name: "Second course",
  term: "Second term",
  topic_count: 2,
  topic_ids: ["three", "four"],
  topic_labels: { three: "Third topic", four: "Fourth topic" },
  audit_status: "Audited",
};

const secondTopics = [
  topic("three", 1, "Third topic", []),
  topic("four", 2, "Fourth topic", ["three"]),
];

const secondCourse: Course = {
  ...course,
  id: secondCourseMeta.id,
  code: secondCourseMeta.code,
  name: secondCourseMeta.name,
  term: secondCourseMeta.term,
  topics: secondTopics,
  edges: [],
};

const secondView: ViewData = {
  labels: { three: "Third topic", four: "Fourth topic" },
  prerequisites: { three: [], four: ["three"] },
  dependents: { three: ["four"], four: [] },
  chain: {},
  statuses: { three: "Missing", four: "Missing" },
  recommendation: {
    eligible: [],
    next_topic: "three",
    blocking: [],
    warnings: [],
  },
  errors: [],
  counts: { topics: 2, edges: 0, covered: 0, partial: 0, missing: 2 },
};

const statuses: Record<string, Status> = { one: "Missing", two: "Missing" };

const view: ViewData = {
  labels: { one: "First topic", two: "Second topic" },
  prerequisites: { one: [], two: ["one"] },
  dependents: { one: ["two"], two: [] },
  chain: {},
  statuses,
  recommendation: {
    eligible: [],
    next_topic: "one",
    blocking: [],
    warnings: [],
  },
  errors: [],
  counts: { topics: 2, edges: 1, covered: 0, partial: 0, missing: 2 },
};

function jsonResponse(value: unknown): Response {
  return new Response(JSON.stringify(value), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

async function settle(_runtime: Runtime): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

interface RenderAppOptions {
  courses?: CourseMeta[];
  savedProgress?: Record<string, Record<string, Status>>;
  importedCourses?: Record<string, { statuses: Record<string, Status> }>;
  failView?: boolean;
  deferView?: Promise<ViewData>;
  deferCourse?: Promise<Course>;
  failCourses?: boolean;
  hash?: string;
}

async function renderApp(
  width: number,
  options: RenderAppOptions = {},
): Promise<AppRuntime> {
  const runtime = await createRuntimeDom();
  let currentWidth = width;
  const mediaListeners = new Map<string, Set<() => void>>();
  const mediaMatches = (query: string) => {
    const minWidth = query.match(/min-width:\s*(\d+)px/);
    const maxWidth = query.match(/max-width:\s*(\d+)px/);
    return minWidth
      ? currentWidth >= Number(minWidth[1])
      : maxWidth
        ? currentWidth <= Number(maxWidth[1])
        : false;
  };
  runtime.mockProperty(globalThis, "localStorage", runtime.window.localStorage);
  for (const [courseId, saved] of Object.entries(options.savedProgress ?? {})) {
    runtime.window.localStorage.setItem(
      `grafit:progress:${courseId}`,
      JSON.stringify({
        schema_version: "1.0",
        course_id: courseId,
        statuses: saved,
      }),
    );
  }
  runtime.mockProperty(runtime.window.HTMLElement.prototype, "show", () => {});
  runtime.mockProperty(runtime.window.HTMLElement.prototype, "close", () => {});
  runtime.mockProperty(runtime.window, "innerWidth", width);
  runtime.mockProperty(runtime.window, "matchMedia", (query: string) => {
    const addListener = (listener: () => void) => {
      const listeners = mediaListeners.get(query) ?? new Set();
      listeners.add(listener);
      mediaListeners.set(query, listeners);
    };
    const removeListener = (listener: () => void) => {
      mediaListeners.get(query)?.delete(listener);
    };
    return {
      get matches() {
        return mediaMatches(query);
      },
      media: query,
      onchange: null,
      addEventListener: (type: string, listener: () => void) => {
        if (type === "change") addListener(listener);
      },
      removeEventListener: (type: string, listener: () => void) => {
        if (type === "change") removeListener(listener);
      },
      addListener,
      removeListener,
      dispatchEvent: () => false,
    };
  });
  runtime.mockProperty(globalThis, "fetch", async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url === "/api/courses") {
      if (options.failCourses) throw new Error("Courses unavailable");
      return jsonResponse({ courses: options.courses ?? [courseMeta] });
    }
    if (url === `/api/courses/${course.id}`) {
      if (options.deferCourse) return jsonResponse(await options.deferCourse);
      return jsonResponse(course);
    }
    if (url === `/api/courses/${course.id}/view`) {
      if (options.failView) throw new Error("View unavailable");
      if (options.deferView) return jsonResponse(await options.deferView);
      return jsonResponse(view);
    }
    if (url === `/api/courses/${secondCourse.id}`) {
      return jsonResponse(secondCourse);
    }
    if (url === `/api/courses/${secondCourse.id}/view`) {
      if (options.failView) throw new Error("View unavailable");
      if (options.deferView) return jsonResponse(await options.deferView);
      return jsonResponse(secondView);
    }
    if (url === "/api/progress/import") {
      return jsonResponse({ courses: options.importedCourses ?? {} });
    }
    throw new Error(`Unexpected request: ${url}`);
  });
  if (options.hash) runtime.window.location.hash = options.hash;
  await runtime.render(<App />);
  await settle(runtime);
  await settle(runtime);
  return {
    ...runtime,
    async setWidth(nextWidth: number) {
      await act(async () => {
        currentWidth = nextWidth;
        for (const listeners of mediaListeners.values()) {
          for (const listener of [...listeners]) listener();
        }
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
    },
  };
}

async function selectView(runtime: Runtime, index: number): Promise<void> {
  const tabs = runtime.query<HTMLElement>("md-tabs.gf-tabs") as HTMLElement & {
    activeTabIndex: number;
  };
  await act(async () => {
    tabs.activeTabIndex = index;
    tabs.dispatchEvent(new runtime.window.Event("change"));
  });
}

async function click(runtime: Runtime, element: Element): Promise<void> {
  await act(async () => {
    element.dispatchEvent(new runtime.window.MouseEvent("click", { bubbles: true }));
  });
}

async function escape(
  runtime: Runtime,
  target: EventTarget = runtime.window,
): Promise<KeyboardEvent> {
  const event = new runtime.window.KeyboardEvent("keydown", {
    key: "Escape",
    bubbles: true,
    cancelable: true,
  });
  await act(async () => {
    target.dispatchEvent(event);
  });
  await settle(runtime);
  return event;
}

async function openOverview(runtime: Runtime): Promise<void> {
  await click(runtime, runtime.query("button[aria-label='Overview']"));
  await settle(runtime);
}

function switcherRow(runtime: Runtime, text: string): Element {
  const row = Array.from(runtime.container.querySelectorAll(".gf-switch-row")).find(
    (item) => item.textContent?.includes(text),
  );
  if (!row) throw new Error(`Missing switcher row for ${text}`);
  return row;
}

describe("App overview portfolio", () => {
  test("shows all courses even when the active course view is unavailable", async () => {
    const runtime = await renderApp(390, {
      courses: [courseMeta, secondCourseMeta],
      savedProgress: {
        [course.id]: { one: "Covered" },
        [secondCourseMeta.id]: { three: "Covered", four: "Partial" },
      },
      failView: true,
    });

    try {
      await openOverview(runtime);

      expect(runtime.container.querySelector(".gf-course-head h1")?.textContent).toBe(
        "Overview",
      );
      expect(
        runtime.container.querySelector(".gf-main")?.classList.contains("is-overview"),
      ).toBe(true);
      expect(runtime.container.querySelector("md-tabs.gf-tabs")).toBeNull();
      expect(
        runtime.query("button[aria-label='Overview']").getAttribute("aria-pressed"),
      ).toBe("true");
      expect(runtime.query(".gf-progress-number").textContent).toBe("50%");
      expect(
        runtime.container.querySelectorAll(".gf-course-progress-card"),
      ).toHaveLength(2);
      const currentCard = runtime.query<HTMLElement>(
        ".gf-course-progress-card.is-current",
      );
      expect(currentCard.tagName.toLowerCase()).toBe("button");
      expect(currentCard.textContent).toContain("Test course");
      expect(currentCard.getAttribute("aria-current")).toBe("true");
      expect(currentCard.getAttribute("aria-label")).toBe(
        "Open Test course, Current course, 50% covered",
      );
      expect(currentCard.textContent).not.toContain("TEST");
      expect(currentCard.textContent).not.toContain("Current");
      expect(currentCard.querySelector(".gf-course-progress-code")).toBeNull();
      expect(currentCard.querySelector(".gf-course-progress-current")).toBeNull();
      expect(currentCard.querySelector(".gf-course-progress-header")).toBeNull();
      expect(currentCard.querySelector(".gf-course-progress-open")?.parentElement).toBe(
        currentCard,
      );
      const secondCard = Array.from(
        runtime.container.querySelectorAll(".gf-course-progress-card"),
      ).find((card) => card.textContent?.includes("Second course"));
      expect(secondCard?.getAttribute("aria-current")).toBeNull();
      expect(runtime.query(".gf-progress-manage").textContent).toContain("Manage data");
      expect(runtime.query(".gf-progress-manage").textContent).not.toContain(
        "All courses",
      );
      expect(runtime.query(".gf-progress-data-scope").textContent).toBe(
        "Export, import, and reset apply to every course.",
      );
      await click(runtime, runtime.query(".gf-danger-btn"));
      await click(runtime, runtime.query(".gf-dialog-confirm"));
      expect(runtime.query(".gf-progress-number").textContent).toBe("0%");
      expect(
        runtime.query(".gf-course-progress-card.is-current").getAttribute("aria-label"),
      ).toContain("0% covered");
      expect(
        Array.from(
          runtime.container.querySelectorAll(".gf-course-progress-card"),
        ).every((row) => row.getAttribute("aria-label")?.includes("0% covered")),
      ).toBe(true);
      expect(
        runtime.window.localStorage.getItem("grafit:progress:test-course"),
      ).toContain('"one":"Missing"');
      expect(
        runtime.window.localStorage.getItem("grafit:progress:second-course"),
      ).toContain('"three":"Missing"');
      expect(runtime.container.querySelector(".gf-mobile-alert")).toBeNull();
      expect(runtime.container.querySelector(".gf-statusbar-error")).toBeNull();
    } finally {
      await runtime.cleanup();
    }
  });

  test("imports progress for every course and persists each one", async () => {
    const runtime = await renderApp(390, {
      courses: [courseMeta, secondCourseMeta],
      savedProgress: {
        [course.id]: { one: "Missing", two: "Missing" },
        [secondCourseMeta.id]: { three: "Missing", four: "Missing" },
      },
      importedCourses: {
        [course.id]: { statuses: { one: "Covered", two: "Covered" } },
        [secondCourseMeta.id]: {
          statuses: { three: "Covered", four: "Partial" },
        },
      },
    });

    try {
      await openOverview(runtime);
      const fileInput = runtime.query<HTMLInputElement>(".gf-file");
      runtime.mockProperty(fileInput, "click", () => {});
      const loadButton = Array.from(
        runtime.container.querySelectorAll<HTMLElement>("md-outlined-button"),
      ).find((button) => button.textContent?.includes("Load JSON"));
      if (!loadButton) throw new Error("Missing Load JSON button");
      await click(runtime, loadButton);
      await click(runtime, runtime.query(".gf-dialog-confirm"));

      const file = new runtime.window.File(
        [
          JSON.stringify({
            schema_version: "2.0",
            courses: {
              [course.id]: {
                statuses: { one: "Covered", two: "Covered" },
              },
              [secondCourseMeta.id]: {
                statuses: { three: "Covered", four: "Partial" },
              },
            },
          }),
        ],
        "progress.json",
        { type: "application/json" },
      );
      runtime.mockProperty(fileInput, "files", [file]);
      await act(async () => {
        fileInput.dispatchEvent(new runtime.window.Event("change", { bubbles: true }));
      });
      await settle(runtime);
      await settle(runtime);

      expect(runtime.query(".gf-progress-number").textContent).toBe("75%");
      expect(runtime.query(".gf-msg").textContent).toBe(
        "Progress loaded. 4 statuses changed across 2 courses.",
      );
      expect(
        runtime.window.localStorage.getItem("grafit:progress:test-course"),
      ).toContain('"one":"Covered"');
      expect(
        runtime.window.localStorage.getItem("grafit:progress:second-course"),
      ).toContain('"four":"Partial"');
    } finally {
      await runtime.cleanup();
    }
  });
});

describe("App adaptive scaffold", () => {
  test("opens supporting panes at the M3 expanded and large thresholds", async () => {
    for (const [width, sidebarOpen, detailOpen] of [
      [600, false, false],
      [840, false, true],
      [1199, false, true],
      [1200, true, true],
    ] as const) {
      const runtime = await renderApp(width);
      try {
        const sidebarDock = runtime.container.querySelector(".gf-dock.is-start");
        const detailDock = runtime.container.querySelector(".gf-dock.is-end");
        const sidebarDrawer = runtime.container.querySelector<HTMLDialogElement>(
          "dialog.gf-drawer.is-start",
        );
        const detailDrawer = runtime.container.querySelector<HTMLDialogElement>(
          "dialog.gf-drawer.is-end",
        );
        const sidebarIsOpen = sidebarDock
          ? sidebarDock.classList.contains("is-open")
          : Boolean(sidebarDrawer?.open || sidebarDrawer?.hasAttribute("open"));
        const detailIsOpen = detailDock
          ? detailDock.classList.contains("is-open")
          : Boolean(detailDrawer?.open || detailDrawer?.hasAttribute("open"));

        expect(sidebarIsOpen).toBe(sidebarOpen);
        expect(detailIsOpen).toBe(detailOpen);
        expect(runtime.container.querySelector("#course-sidebar")).not.toBeNull();
        expect(runtime.container.querySelector("#detail-panel")).not.toBeNull();
      } finally {
        await runtime.cleanup();
      }
    }
  });

  test("toggles the docked Course list at large widths", async () => {
    const runtime = await renderApp(1200);
    try {
      const courses = runtime.query<HTMLButtonElement>("button[aria-label='Courses']");
      const dock = runtime.query(".gf-dock.is-start");
      expect(courses.disabled).toBe(false);
      expect(courses.getAttribute("aria-pressed")).toBe("true");
      expect(dock.classList.contains("is-open")).toBe(true);
      expect(dock.hasAttribute("inert")).toBe(false);
      expect(runtime.container.querySelector("dialog.gf-drawer")).toBeNull();

      await click(runtime, courses);

      expect(courses.getAttribute("aria-pressed")).toBe("false");
      expect(dock.classList.contains("is-open")).toBe(false);
      expect(dock.hasAttribute("inert")).toBe(true);
      expect(runtime.container.querySelector("#course-sidebar")).not.toBeNull();
      expect(runtime.container.querySelector("dialog.gf-drawer")).toBeNull();

      await click(runtime, courses);

      expect(dock.classList.contains("is-open")).toBe(true);
      expect(dock.hasAttribute("inert")).toBe(false);
    } finally {
      await runtime.cleanup();
    }
  });

  test("toggles the docked Details pane at large widths", async () => {
    const runtime = await renderApp(1200);
    try {
      const details = runtime.query<HTMLButtonElement>("button[aria-label='Details']");
      const dock = runtime.query(".gf-dock.is-end");
      expect(dock.classList.contains("is-open")).toBe(true);

      await click(runtime, details);

      expect(dock.classList.contains("is-open")).toBe(false);
      expect(dock.hasAttribute("inert")).toBe(true);
      expect(runtime.container.querySelector("#detail-panel")).not.toBeNull();

      await click(runtime, details);

      expect(dock.classList.contains("is-open")).toBe(true);
      expect(dock.hasAttribute("inert")).toBe(false);
    } finally {
      await runtime.cleanup();
    }
  });

  test("starts the docked sidebar with the filter field", async () => {
    const runtime = await renderApp(1200);
    try {
      const sidebar = runtime.query("#course-sidebar");
      expect(sidebar.querySelector(".gf-side-head")).toBeNull();
      expect(sidebar.firstElementChild?.className).toBe("gf-side-search-wrap");
    } finally {
      await runtime.cleanup();
    }
  });

  test("uses the shared empty class in the Course list", async () => {
    const runtime = await renderApp(1200);
    try {
      const field = runtime.query<HTMLInputElement>(".gf-field");
      field.value = "no-such-course";
      await act(async () => {
        field.dispatchEvent(new runtime.window.Event("input", { bubbles: true }));
      });

      expect(runtime.query(".gf-side-list > .gf-empty").textContent).toBe(
        "No matches.",
      );
    } finally {
      await runtime.cleanup();
    }
  });

  test("opens the Course list as a modal drawer below the large threshold", async () => {
    const runtime = await renderApp(1199);
    try {
      const drawer = runtime.query<HTMLDialogElement>("dialog.gf-drawer.is-start");
      expect(drawer.open || drawer.hasAttribute("open")).toBe(false);
      expect(drawer.querySelector("#course-sidebar")).not.toBeNull();
      const courses = runtime.query<HTMLButtonElement>("button[aria-label='Courses']");
      courses.focus();

      await click(runtime, courses);

      expect(drawer.open || drawer.hasAttribute("open")).toBe(true);
      expect(drawer.getAttribute("aria-modal")).toBe("true");
      expect(drawer.querySelector("#course-sidebar")).not.toBeNull();
      expect(drawer.querySelector(".gf-panel-close")).toBeNull();
      expect(
        drawer.querySelector("#course-sidebar")?.firstElementChild?.className,
      ).toBe("gf-side-search-wrap");
      expect(drawer.contains(runtime.window.document.activeElement)).toBe(true);
      expect(runtime.query(".gf-dock.is-end").classList.contains("is-open")).toBe(true);

      await act(async () => {
        runtime.window.dispatchEvent(
          new runtime.window.KeyboardEvent("keydown", {
            key: "Escape",
            bubbles: true,
            cancelable: true,
          }),
        );
      });

      expect(drawer.open || drawer.hasAttribute("open")).toBe(false);
      expect(drawer.querySelector("#course-sidebar")).not.toBeNull();
      expect(runtime.window.document.activeElement).toBe(courses);
      expect(runtime.query(".gf-dock.is-end").classList.contains("is-open")).toBe(true);
    } finally {
      await runtime.cleanup();
    }
  });
});

describe("App dismissal layers", () => {
  test("keeps docked panes when Escape closes quick search", async () => {
    const runtime = await renderApp(1280);
    try {
      const start = runtime.query(".gf-dock.is-start");
      const end = runtime.query(".gf-dock.is-end");
      await click(runtime, runtime.query("button[aria-label='Search']"));

      await escape(runtime);
      expect(start.classList.contains("is-open")).toBe(true);
      expect(end.classList.contains("is-open")).toBe(true);

      await escape(runtime);
      expect(start.classList.contains("is-open")).toBe(true);
      expect(end.classList.contains("is-open")).toBe(false);
    } finally {
      await runtime.cleanup();
    }
  });

  test("closes docked panes one at a time", async () => {
    const runtime = await renderApp(1280);
    try {
      const start = runtime.query(".gf-dock.is-start");
      const end = runtime.query(".gf-dock.is-end");

      await escape(runtime);
      expect(start.classList.contains("is-open")).toBe(true);
      expect(end.classList.contains("is-open")).toBe(false);

      await escape(runtime);
      expect(start.classList.contains("is-open")).toBe(false);
    } finally {
      await runtime.cleanup();
    }
  });

  test("keeps the status menu above the docked panes", async () => {
    const runtime = await renderApp(1280);
    try {
      const menu = runtime.query<HTMLElement>("md-menu");
      runtime.mockProperty(menu, "show", () => {
        menu.setAttribute("open", "");
        menu.dispatchEvent(new runtime.window.Event("opened"));
      });
      runtime.mockProperty(menu, "close", () => {
        menu.removeAttribute("open");
        menu.dispatchEvent(new runtime.window.Event("closed"));
      });

      await click(runtime, runtime.query(".gf-status-trigger"));
      expect(menu.hasAttribute("open")).toBe(true);

      await escape(runtime);

      expect(menu.hasAttribute("open")).toBe(false);
      expect(runtime.window.document.activeElement).toBe(
        runtime.query(".gf-status-trigger"),
      );
      expect(runtime.query(".gf-dock.is-start").classList.contains("is-open")).toBe(
        true,
      );
      expect(runtime.query(".gf-dock.is-end").classList.contains("is-open")).toBe(true);
    } finally {
      await runtime.cleanup();
    }
  });

  test("returns from About with Escape", async () => {
    const runtime = await renderApp(1340);
    try {
      await click(runtime, runtime.query("button[aria-label='Help']"));
      await click(runtime, runtime.query(".gf-help-about"));
      expect(runtime.query(".gf-main").classList.contains("is-about")).toBe(true);

      await escape(runtime);

      expect(runtime.query(".gf-main").classList.contains("is-about")).toBe(false);
      expect(runtime.window.document.activeElement).toBe(
        runtime.query("button[aria-label='Help']"),
      );
    } finally {
      await runtime.cleanup();
    }
  });

  test("toggles the stored theme from Help", async () => {
    const runtime = await renderApp(1340);
    try {
      await click(runtime, runtime.query("button[aria-label='Help']"));

      const control = runtime.query<HTMLElement>("md-switch.gf-help-theme-switch");
      expect(control.hasAttribute("selected")).toBe(false);

      await act(async () => {
        control.dispatchEvent(new runtime.window.Event("change", { bubbles: true }));
      });
      await settle(runtime);

      expect(runtime.window.localStorage.getItem("grafit:theme")).toBe("light");
      expect(runtime.window.document.documentElement.dataset.theme).toBe("light");
      expect(
        runtime
          .query<HTMLElement>("md-switch.gf-help-theme-switch")
          .hasAttribute("selected"),
      ).toBe(true);
    } finally {
      await runtime.cleanup();
    }
  });

  test("returns from Overview with Escape", async () => {
    const runtime = await renderApp(390);
    try {
      await openOverview(runtime);
      expect(runtime.query(".gf-main").classList.contains("is-overview")).toBe(true);

      await escape(runtime);

      expect(runtime.query(".gf-main").classList.contains("is-overview")).toBe(false);
      expect(runtime.query(".gf-main").classList.contains("is-matrix")).toBe(true);
    } finally {
      await runtime.cleanup();
    }
  });
});

describe("App view loading", () => {
  test("keeps the Study reading shell while the view request is pending", async () => {
    let resolveView!: (value: ViewData) => void;
    const pendingView = new Promise<ViewData>((resolve) => {
      resolveView = resolve;
    });
    const runtime = await renderApp(390, { deferView: pendingView });

    try {
      await selectView(runtime, 2);
      expect(runtime.query(".gf-main").classList.contains("is-study")).toBe(true);
      expect(runtime.query(".gf-study-loading")).not.toBeNull();
      expect(runtime.container.querySelector(".gf-view-loading")).toBeNull();

      await act(async () => {
        resolveView(view);
      });
      await settle(runtime);
      await settle(runtime);

      expect(runtime.container.querySelector(".gf-study-loading")).toBeNull();
      expect(runtime.query(".gf-reading-page")).not.toBeNull();
    } finally {
      await runtime.cleanup();
    }
  });
});

describe("App error actions", () => {
  test("uses a link-styled retry action in the content error pane", async () => {
    const runtime = await renderApp(1340, { failView: true });

    try {
      const action = runtime.query<HTMLButtonElement>(
        ".gf-view-loading.is-error .gf-view-retry",
      );
      expect(action.tagName).toBe("BUTTON");
      expect(action.classList.contains("gf-text-link")).toBe(true);
      expect(action.querySelector("svg")).not.toBeNull();
      expect(action.textContent).toContain("Retry");
    } finally {
      await runtime.cleanup();
    }
  });

  test("uses a link-styled retry action in the compact error banner", async () => {
    const runtime = await renderApp(390, { failView: true });

    try {
      const action = runtime.query<HTMLButtonElement>(
        ".gf-mobile-alert .gf-mobile-alert-retry",
      );
      expect(action.tagName).toBe("BUTTON");
      expect(action.classList.contains("gf-text-link")).toBe(true);
      expect(action.querySelector("svg")).not.toBeNull();
    } finally {
      await runtime.cleanup();
    }
  });
});

describe("App information navigation", () => {
  test("uses a dedicated Help page and toggles it from the rail", async () => {
    const runtime = await renderApp(1340);
    try {
      const railLabels = Array.from(
        runtime.container.querySelectorAll(".gf-rail-item"),
      ).map((item) => item.getAttribute("aria-label"));
      expect(railLabels).toEqual(["Courses", "Overview", "Search", "Details", "Help"]);
      expect(runtime.query(".gf-workspace").classList.contains("has-start-panel")).toBe(
        true,
      );
      expect(runtime.container.querySelector("button[aria-label='About']")).toBeNull();
      expect(runtime.container.querySelector("#detail-panel")).not.toBeNull();

      await click(runtime, runtime.query("#chain-toggle"));
      await click(runtime, runtime.query("button[aria-label='Help']"));

      expect(runtime.query(".gf-main").classList.contains("is-help")).toBe(true);
      expect(runtime.query(".gf-workspace").classList.contains("has-view-bar")).toBe(
        false,
      );
      expect(runtime.container.querySelector(".gf-course-head h1")?.textContent).toBe(
        "Help",
      );
      expect(runtime.query(".gf-course-meta").textContent).toBe(
        "Shortcuts and interactions",
      );
      expect(
        runtime.container.querySelector(".gf-main > .gf-scroll .gf-help-page"),
      ).not.toBeNull();
      expect(
        runtime.query("button[aria-label='Help']").getAttribute("aria-pressed"),
      ).toBe("true");
      expect(
        runtime.query("button[aria-label='Help']").classList.contains("is-active"),
      ).toBe(true);
      expect(runtime.container.querySelector("md-tabs.gf-tabs")).toBeNull();
      expect(runtime.container.querySelector("#help-dialog")).toBeNull();
      expect(runtime.container.querySelector(".gf-matrix-card")).toBeNull();
      const detailDock = runtime.query(".gf-dock.is-end");
      expect(detailDock.classList.contains("is-open")).toBe(false);
      expect(detailDock.hasAttribute("inert")).toBe(true);
      expect(
        runtime.query<HTMLButtonElement>("button[aria-label='Details']").disabled,
      ).toBe(true);

      const status = Array.from(
        runtime.container.querySelectorAll(".gf-statusbar-side:first-child .gf-stat"),
      ).find((item) => item.textContent?.trim() === "help");
      expect(status).toBeDefined();
      expect(status!.querySelector("svg")).toBeNull();
      expect(runtime.query(".gf-statusbar").textContent).not.toContain(
        "earlier topics",
      );

      await click(runtime, runtime.query("button[aria-label='Help']"));
      expect(runtime.query(".gf-main").classList.contains("is-matrix")).toBe(true);
      expect(runtime.query(".gf-workspace").classList.contains("has-view-bar")).toBe(
        true,
      );
      expect(runtime.container.querySelector(".gf-help-page")).toBeNull();
      expect(runtime.container.querySelector("md-tabs.gf-tabs")).not.toBeNull();
      expect(
        runtime.query("button[aria-label='Help']").getAttribute("aria-pressed"),
      ).toBe("false");

      await openOverview(runtime);
      await click(runtime, runtime.query("button[aria-label='Help']"));
      expect(runtime.query(".gf-main").classList.contains("is-help")).toBe(true);
      expect(runtime.query(".gf-main").classList.contains("is-overview")).toBe(false);
    } finally {
      await runtime.cleanup();
    }
  });

  test("opens About from Help and returns with the Back control", async () => {
    const runtime = await renderApp(1340);
    try {
      await click(runtime, runtime.query("button[aria-label='Help']"));
      expect(runtime.query(".gf-help-about").textContent).toContain("About Grafit");
      await click(runtime, runtime.query(".gf-help-about"));

      expect(runtime.query(".gf-main").classList.contains("is-about")).toBe(true);
      expect(runtime.container.querySelector(".gf-course-head h1")?.textContent).toBe(
        "About Grafit",
      );
      expect(runtime.container.querySelector(".gf-help-page")).toBeNull();
      expect(
        runtime.query("button[aria-label='Help']").getAttribute("aria-pressed"),
      ).toBe("false");
      expect(runtime.query(".gf-about-back").textContent).toContain("Back to app");
      expect(runtime.query(".gf-about-back").getAttribute("href")).toBe("#app");
      expect(runtime.window.document.activeElement).toBe(
        runtime.query(".gf-about-back"),
      );
      expect(
        runtime.query<HTMLButtonElement>("button[aria-label='Details']").disabled,
      ).toBe(true);
      const aboutStatus = Array.from(
        runtime.container.querySelectorAll(".gf-statusbar-side:first-child .gf-stat"),
      ).find((item) => item.textContent?.trim() === "about");
      expect(aboutStatus).toBeDefined();
      expect(aboutStatus!.querySelector("svg")).toBeNull();

      await click(runtime, runtime.query(".gf-about-back"));
      expect(runtime.query(".gf-main").classList.contains("is-matrix")).toBe(true);
      expect(runtime.container.querySelector(".gf-course-head h1")?.textContent).toBe(
        "Test course",
      );
      expect(runtime.window.document.activeElement).toBe(
        runtime.query("button[aria-label='Help']"),
      );

      await click(runtime, runtime.query("button[aria-label='Help']"));
      await click(runtime, runtime.query(".gf-help-about"));
      await click(runtime, runtime.query("button[aria-label='Help']"));
      expect(runtime.query(".gf-main").classList.contains("is-help")).toBe(true);
      expect(runtime.query(".gf-main").classList.contains("is-about")).toBe(false);
    } finally {
      await runtime.cleanup();
    }
  });

  test("returns to Matrix with Ctrl+G from About", async () => {
    const runtime = await renderApp(1340);
    try {
      await click(runtime, runtime.query("button[aria-label='Help']"));
      await click(runtime, runtime.query(".gf-help-about"));
      expect(runtime.query(".gf-main").classList.contains("is-about")).toBe(true);

      await act(async () => {
        runtime.window.dispatchEvent(
          new runtime.window.KeyboardEvent("keydown", {
            key: "g",
            ctrlKey: true,
            bubbles: true,
            cancelable: true,
          }),
        );
      });

      expect(runtime.query(".gf-main").classList.contains("is-matrix")).toBe(true);
      expect(runtime.container.querySelector(".gf-about")).not.toBeNull();
      expect(runtime.window.document.activeElement).toBe(
        runtime.query("button[aria-label='Help']"),
      );
    } finally {
      await runtime.cleanup();
    }
  });

  test("closes Help with Escape", async () => {
    const runtime = await renderApp(390);
    try {
      await click(runtime, runtime.query("button[aria-label='Help']"));
      expect(runtime.query(".gf-main").classList.contains("is-help")).toBe(true);

      await act(async () => {
        runtime.window.dispatchEvent(
          new runtime.window.KeyboardEvent("keydown", {
            key: "Escape",
            cancelable: true,
          }),
        );
      });

      expect(runtime.query(".gf-main").classList.contains("is-matrix")).toBe(true);
      expect(runtime.container.querySelector(".gf-help-page")).toBeNull();
      expect(runtime.container.querySelector("md-tabs.gf-tabs")).not.toBeNull();
      expect(
        runtime.query("button[aria-label='Help']").getAttribute("aria-pressed"),
      ).toBe("false");
    } finally {
      await runtime.cleanup();
    }
  });

  test("returns to Matrix with Ctrl+G while Help is open", async () => {
    const runtime = await renderApp(1340);
    try {
      await selectView(runtime, 1);
      await click(runtime, runtime.query("button[aria-label='Help']"));
      const event = new runtime.window.KeyboardEvent("keydown", {
        key: "g",
        ctrlKey: true,
        cancelable: true,
      });

      await act(async () => {
        runtime.window.dispatchEvent(event);
      });
      await settle(runtime);

      const tabs = runtime.query<HTMLElement>("md-tabs.gf-tabs") as HTMLElement & {
        activeTabIndex: number;
      };
      expect(event.defaultPrevented).toBe(true);
      expect(runtime.query(".gf-main").classList.contains("is-matrix")).toBe(true);
      expect(runtime.container.querySelector(".gf-help-page")).toBeNull();
      expect(runtime.container.querySelector(".gf-course-head h1")?.textContent).toBe(
        "Test course",
      );
      expect(tabs.activeTabIndex).toBe(0);
      expect(
        runtime.query("button[aria-label='Help']").getAttribute("aria-pressed"),
      ).toBe("false");
    } finally {
      await runtime.cleanup();
    }
  });

  test("closes Help when a course or topic is opened", async () => {
    const runtime = await renderApp(1340);
    try {
      await click(runtime, runtime.query("button[aria-label='Help']"));
      await click(runtime, runtime.query(".gf-side-row.is-active"));
      expect(runtime.query(".gf-main").classList.contains("is-matrix")).toBe(true);
      expect(runtime.container.querySelector(".gf-help-page")).toBeNull();

      await click(runtime, runtime.query("button[aria-label='Help']"));
      await click(runtime, runtime.query("button[aria-label='Search']"));
      const topic = Array.from(
        runtime.container.querySelectorAll(".gf-switch-row"),
      ).find((item) => item.textContent?.includes("Second topic"));
      expect(topic).toBeDefined();
      await click(runtime, topic!);

      expect(runtime.query(".gf-main").classList.contains("is-matrix")).toBe(true);
      expect(runtime.container.querySelector(".gf-help-page")).toBeNull();
      expect(runtime.container.querySelector("#detail-panel")).not.toBeNull();
      expect(runtime.query(".gf-dock.is-end").classList.contains("is-open")).toBe(true);
      expect(runtime.container.querySelector("#detail-panel")?.textContent).toContain(
        "Second topic",
      );
    } finally {
      await runtime.cleanup();
    }
  });
});

describe("App cross-course quick switcher", () => {
  test("leads quick search with the active course", async () => {
    const runtime = await renderApp(1340, {
      courses: [secondCourseMeta, courseMeta],
    });

    try {
      await click(runtime, runtime.query("button[aria-label='Search']"));
      const rows = Array.from(runtime.container.querySelectorAll(".gf-switch-row"));

      expect(rows[0]?.querySelector(".gf-switch-course")?.textContent).toBe("SECOND");
    } finally {
      await runtime.cleanup();
    }
  });

  test("opens a topic from the active course in Details", async () => {
    const runtime = await renderApp(1340);

    try {
      await click(runtime, runtime.query("button[aria-label='Search']"));
      const row = switcherRow(runtime, "Second topic");
      expect(row.querySelector(".gf-switch-course")?.textContent).toBe("TEST");

      await click(runtime, row);
      await settle(runtime);

      expect(runtime.query(".gf-main").classList.contains("is-matrix")).toBe(true);
      expect(runtime.query(".gf-course-head h1").textContent).toBe("Test course");
      expect(runtime.query(".gf-dock.is-end").classList.contains("is-open")).toBe(true);
      const detail = runtime.query("#detail-panel");
      expect(detail.textContent).toContain("Second topic");
      expect(detail.querySelector(".gf-detail-study")).not.toBeNull();
    } finally {
      await runtime.cleanup();
    }
  });

  test("keeps a same-course choice made while the course detail loads", async () => {
    let resolveCourse!: (value: Course) => void;
    const pendingCourse = new Promise<Course>((resolve) => {
      resolveCourse = resolve;
    });
    const runtime = await renderApp(1340, { deferCourse: pendingCourse });

    try {
      await click(runtime, runtime.query("button[aria-label='Search']"));
      await click(runtime, switcherRow(runtime, "Second topic"));

      await act(async () => {
        resolveCourse(course);
      });
      await settle(runtime);
      await settle(runtime);

      expect(runtime.query("#detail-panel .gf-detail-title").textContent).toBe(
        "Second topic",
      );
      expect(runtime.query(".gf-dock.is-end").classList.contains("is-open")).toBe(true);
    } finally {
      await runtime.cleanup();
    }
  });

  test("switches course and applies the pending topic after it loads", async () => {
    const runtime = await renderApp(1340, {
      courses: [courseMeta, secondCourseMeta],
      savedProgress: { [secondCourseMeta.id]: { four: "Covered" } },
    });

    try {
      await click(runtime, runtime.query("button[aria-label='Help']"));
      expect(runtime.query(".gf-main").classList.contains("is-help")).toBe(true);

      await click(runtime, runtime.query("button[aria-label='Search']"));
      const row = switcherRow(runtime, "Fourth topic");
      expect(row.querySelector(".gf-switch-course")?.textContent).toBe("SECOND");
      expect(row.querySelector(".gf-status-icon")?.className).toContain("is-covered");

      await click(runtime, row);
      await settle(runtime);
      await settle(runtime);

      expect(runtime.query(".gf-main").classList.contains("is-matrix")).toBe(true);
      expect(runtime.query(".gf-main").classList.contains("is-help")).toBe(false);
      expect(runtime.query(".gf-course-head h1").textContent).toBe("Second course");
      expect(runtime.query(".gf-dock.is-end").classList.contains("is-open")).toBe(true);
      const detail = runtime.query("#detail-panel");
      expect(detail.querySelector(".gf-detail-title")?.textContent).toBe(
        "Fourth topic",
      );
      expect(detail.querySelector(".gf-detail-status")?.textContent).toContain(
        "Covered",
      );
      expect(detail.querySelector(".gf-detail-study")).not.toBeNull();
    } finally {
      await runtime.cleanup();
    }
  });
});

describe("App Study navigation", () => {
  test("opens Study from the Details action and closes Details", async () => {
    const runtime = await renderApp(1340);

    try {
      expect(runtime.container.querySelector("#detail-panel")).not.toBeNull();
      expect(runtime.query(".gf-dock.is-end").classList.contains("is-open")).toBe(true);

      await click(runtime, runtime.query(".gf-detail-study"));
      await settle(runtime);

      expect(runtime.query(".gf-main").classList.contains("is-study")).toBe(true);
      const detailDock = runtime.query(".gf-dock.is-end");
      expect(detailDock.classList.contains("is-open")).toBe(false);
      expect(detailDock.hasAttribute("inert")).toBe(true);
      expect(runtime.query(".gf-reading-page")).not.toBeNull();
    } finally {
      await runtime.cleanup();
    }
  });

  test("closes the Details drawer when Study is already active", async () => {
    const runtime = await renderApp(390);

    try {
      await selectView(runtime, 2);
      await settle(runtime);
      expect(runtime.query(".gf-main").classList.contains("is-study")).toBe(true);

      const drawer = runtime.query<HTMLDialogElement>("dialog.gf-drawer.is-end");
      expect(drawer.open || drawer.hasAttribute("open")).toBe(false);

      await click(runtime, runtime.query("button[aria-label='Details']"));
      expect(drawer.open || drawer.hasAttribute("open")).toBe(true);

      await click(runtime, runtime.query(".gf-detail-study"));
      await settle(runtime);

      expect(runtime.query(".gf-main").classList.contains("is-study")).toBe(true);
      expect(drawer.classList.contains("is-open")).toBe(false);
      expect(drawer.open || drawer.hasAttribute("open")).toBe(false);

      await selectView(runtime, 0);
      await settle(runtime);

      expect(runtime.query(".gf-main").classList.contains("is-matrix")).toBe(true);
      expect(drawer.classList.contains("is-open")).toBe(false);
      expect(drawer.open || drawer.hasAttribute("open")).toBe(false);
    } finally {
      await runtime.cleanup();
    }
  });

  test("restores the Details pane after leaving Study", async () => {
    const runtime = await renderApp(1340);

    try {
      const detailDock = runtime.query(".gf-dock.is-end");
      expect(detailDock.classList.contains("is-open")).toBe(true);

      await selectView(runtime, 2);
      await settle(runtime);
      expect(detailDock.classList.contains("is-open")).toBe(false);

      await selectView(runtime, 0);
      await settle(runtime);
      expect(detailDock.classList.contains("is-open")).toBe(true);
    } finally {
      await runtime.cleanup();
    }
  });

  test("keeps a manually opened Details pane after leaving Study", async () => {
    const runtime = await renderApp(1340);

    try {
      const detailDock = runtime.query(".gf-dock.is-end");
      const details = runtime.query<HTMLButtonElement>("button[aria-label='Details']");

      await selectView(runtime, 2);
      await settle(runtime);
      expect(detailDock.classList.contains("is-open")).toBe(false);

      await click(runtime, details);
      expect(detailDock.classList.contains("is-open")).toBe(true);

      await selectView(runtime, 0);
      await settle(runtime);
      expect(detailDock.classList.contains("is-open")).toBe(true);

      await selectView(runtime, 2);
      await settle(runtime);
      expect(detailDock.classList.contains("is-open")).toBe(false);

      await click(runtime, details);
      expect(detailDock.classList.contains("is-open")).toBe(true);
      await click(runtime, details);
      expect(detailDock.classList.contains("is-open")).toBe(false);

      await selectView(runtime, 0);
      await settle(runtime);
      expect(detailDock.classList.contains("is-open")).toBe(false);
    } finally {
      await runtime.cleanup();
    }
  });
});

describe("App panel state restoration", () => {
  test("restores Details after closing Overview, Help, and About", async () => {
    const runtime = await renderApp(1340);

    try {
      const detailDock = runtime.query(".gf-dock.is-end");
      const overview = runtime.query<HTMLButtonElement>(
        "button[aria-label='Overview']",
      );
      const help = runtime.query<HTMLButtonElement>("button[aria-label='Help']");

      expect(detailDock.classList.contains("is-open")).toBe(true);

      await click(runtime, overview);
      await settle(runtime);
      expect(detailDock.classList.contains("is-open")).toBe(false);
      await click(runtime, overview);
      await settle(runtime);
      expect(detailDock.classList.contains("is-open")).toBe(true);

      await click(runtime, help);
      await settle(runtime);
      expect(detailDock.classList.contains("is-open")).toBe(false);
      await click(runtime, help);
      await settle(runtime);
      expect(detailDock.classList.contains("is-open")).toBe(true);

      await click(runtime, help);
      await settle(runtime);
      expect(detailDock.classList.contains("is-open")).toBe(false);
      await click(runtime, runtime.query(".gf-help-about"));
      await settle(runtime);
      expect(detailDock.classList.contains("is-open")).toBe(false);
      await click(runtime, runtime.query(".gf-about-back"));
      await settle(runtime);
      expect(detailDock.classList.contains("is-open")).toBe(true);
    } finally {
      await runtime.cleanup();
    }
  });

  test("uses desktop pane defaults after a compact start with no manual choice", async () => {
    const runtime = await renderApp(800);

    try {
      await runtime.setWidth(1200);
      expect(runtime.query(".gf-dock.is-end").classList.contains("is-open")).toBe(true);
      expect(runtime.query(".gf-dock.is-start").classList.contains("is-open")).toBe(
        true,
      );
    } finally {
      await runtime.cleanup();
    }
  });

  test("preserves manually toggled panes across breakpoint changes", async () => {
    const runtime = await renderApp(1200);

    try {
      const details = runtime.query<HTMLButtonElement>("button[aria-label='Details']");
      const courses = runtime.query<HTMLButtonElement>("button[aria-label='Courses']");
      const detailDock = () => runtime.query(".gf-dock.is-end");
      const sidebarDock = () => runtime.query(".gf-dock.is-start");

      await click(runtime, details);
      await click(runtime, courses);
      expect(detailDock().classList.contains("is-open")).toBe(false);
      expect(sidebarDock().classList.contains("is-open")).toBe(false);

      await runtime.setWidth(800);
      await runtime.setWidth(1200);
      expect(detailDock().classList.contains("is-open")).toBe(false);
      expect(sidebarDock().classList.contains("is-open")).toBe(false);

      await click(runtime, details);
      await click(runtime, courses);
      expect(detailDock().classList.contains("is-open")).toBe(true);
      expect(sidebarDock().classList.contains("is-open")).toBe(true);

      await runtime.setWidth(800);
      await runtime.setWidth(1200);
      expect(detailDock().classList.contains("is-open")).toBe(true);
      expect(sidebarDock().classList.contains("is-open")).toBe(true);
    } finally {
      await runtime.cleanup();
    }
  });
});

describe("App graph inspection", () => {
  test("keeps phone graph activation inside the graph until Details is opened", async () => {
    const runtime = await renderApp(390);
    try {
      await selectView(runtime, 1);
      const node = runtime.query<Element>("[data-topic-id='two']");
      await click(runtime, node);

      expect(node.getAttribute("aria-pressed")).toBe("true");
      const drawer = runtime.query<HTMLDialogElement>("dialog.gf-drawer.is-end");
      expect(drawer.open || drawer.hasAttribute("open")).toBe(false);
      expect(runtime.query("#detail-panel .gf-detail-title").textContent).toBe(
        "Second topic",
      );

      await click(runtime, runtime.query("button[aria-label='Details']"));
      expect(drawer.open || drawer.hasAttribute("open")).toBe(true);
      expect(drawer.querySelector("#detail-panel")).not.toBeNull();
    } finally {
      await runtime.cleanup();
    }
  });

  test("opens Details from the Graph at the expanded threshold", async () => {
    const runtime = await renderApp(840);
    try {
      await click(runtime, runtime.query("button[aria-label='Details']"));
      await selectView(runtime, 1);
      await click(runtime, runtime.query("[data-topic-id='two']"));

      expect(runtime.container.querySelector("#detail-panel")).not.toBeNull();
      expect(runtime.query(".gf-dock.is-end").classList.contains("is-open")).toBe(true);
      expect(runtime.container.querySelector("dialog.gf-drawer.is-end")).toBeNull();
    } finally {
      await runtime.cleanup();
    }
  });

  test("selects a phone matrix row without opening Details", async () => {
    const runtime = await renderApp(390);
    try {
      const row = Array.from(
        runtime.container.querySelectorAll<HTMLTableRowElement>("tbody tr"),
      ).find((item) => item.textContent?.includes("Second topic"));
      expect(row).toBeDefined();
      await click(runtime, row!);

      const drawer = runtime.query<HTMLDialogElement>("dialog.gf-drawer.is-end");
      expect(row!.getAttribute("aria-selected")).toBe("true");
      expect(drawer.open || drawer.hasAttribute("open")).toBe(false);
      expect(runtime.query("#detail-panel .gf-detail-title").textContent).toBe(
        "Second topic",
      );

      await click(runtime, runtime.query("button[aria-label='Details']"));
      expect(drawer.open || drawer.hasAttribute("open")).toBe(true);
      expect(runtime.query("#detail-panel .gf-detail-title").textContent).toBe(
        "Second topic",
      );
    } finally {
      await runtime.cleanup();
    }
  });

  test("opens the closed docked Details pane from a matrix row", async () => {
    const runtime = await renderApp(1200);
    try {
      const details = runtime.query<HTMLButtonElement>("button[aria-label='Details']");
      const dock = runtime.query(".gf-dock.is-end");
      await click(runtime, details);
      expect(dock.classList.contains("is-open")).toBe(false);

      const row = Array.from(
        runtime.container.querySelectorAll<HTMLTableRowElement>("tbody tr"),
      ).find((item) => item.textContent?.includes("Second topic"));
      expect(row).toBeDefined();
      await click(runtime, row!);

      expect(dock.classList.contains("is-open")).toBe(true);
      expect(runtime.query("#detail-panel .gf-detail-title").textContent).toBe(
        "Second topic",
      );
    } finally {
      await runtime.cleanup();
    }
  });

  test("keeps Overview open when Escape dismisses a confirmation", async () => {
    const runtime = await renderApp(390);
    try {
      await openOverview(runtime);
      await click(runtime, runtime.query(".gf-danger-btn"));
      const dialog = runtime.query<HTMLElement>("#progress-confirm-dialog");
      dialog.setAttribute("open", "");
      runtime.mockProperty(dialog, "close", () => {
        dialog.removeAttribute("open");
        dialog.dispatchEvent(new runtime.window.Event("closed"));
      });

      const event = await escape(runtime);

      expect(event.defaultPrevented).toBe(true);
      expect(dialog.hasAttribute("open")).toBe(false);
      expect(runtime.query(".gf-main").classList.contains("is-overview")).toBe(true);
    } finally {
      await runtime.cleanup();
    }
  });

  test("suppresses app shortcuts while an Overview confirmation is open", async () => {
    const runtime = await renderApp(390);
    try {
      await openOverview(runtime);
      await click(runtime, runtime.query(".gf-danger-btn"));
      const dialog = runtime.query<HTMLElement>("#progress-confirm-dialog");
      dialog.setAttribute("open", "");
      const main = runtime.query(".gf-main");

      for (const key of ["k", "o", "g"]) {
        const event = new runtime.window.KeyboardEvent("keydown", {
          key,
          ctrlKey: true,
          cancelable: true,
        });
        await act(async () => {
          runtime.window.dispatchEvent(event);
        });
        expect(event.defaultPrevented).toBe(true);
        expect(main.classList.contains("is-overview")).toBe(true);
        expect(dialog.hasAttribute("open")).toBe(true);
      }

      dialog.removeAttribute("open");
      const cycleEvent = new runtime.window.KeyboardEvent("keydown", {
        key: "g",
        ctrlKey: true,
        cancelable: true,
      });
      await act(async () => {
        runtime.window.dispatchEvent(cycleEvent);
      });
      await settle(runtime);
      const tabs = runtime.query<HTMLElement>("md-tabs.gf-tabs") as HTMLElement & {
        activeTabIndex: number;
      };
      expect(cycleEvent.defaultPrevented).toBe(true);
      expect(runtime.query(".gf-main").classList.contains("is-matrix")).toBe(true);
      expect(tabs.activeTabIndex).toBe(0);
    } finally {
      await runtime.cleanup();
    }
  });

  test("cycles only the three course views with Ctrl+G", async () => {
    const runtime = await renderApp(1340);
    try {
      const tabs = runtime.query<HTMLElement>("md-tabs.gf-tabs") as HTMLElement & {
        activeTabIndex: number;
      };
      for (const expected of [1, 2, 0]) {
        const event = new runtime.window.KeyboardEvent("keydown", {
          key: "g",
          ctrlKey: true,
          cancelable: true,
        });
        await act(async () => {
          runtime.window.dispatchEvent(event);
        });
        await settle(runtime);
        expect(tabs.activeTabIndex).toBe(expected);
      }
    } finally {
      await runtime.cleanup();
    }
  });
});

describe("App shell rulers", () => {
  test("aligns the course title with scrolling content and removes rail tracking", () => {
    const css = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
    const header = css.match(/\.gf-course-head \{([\s\S]*?)\n\}/)?.[1];
    const scroll = css.match(
      /\.gf-main\.is-matrix \.gf-scroll,\n\.gf-main\.is-graph \.gf-scroll \{([\s\S]*?)\n\}/,
    )?.[1];
    const railLabel = css.match(/\.gf-rail-label \{([\s\S]*?)\n\}/)?.[1];

    expect(header).toBeDefined();
    expect(scroll).toBeDefined();
    expect(railLabel).toBeDefined();
    expect(header).toContain(
      "padding: var(--gf-space-16) var(--gf-view-padding-inline)",
    );
    expect(scroll).toContain(
      "padding: var(--gf-view-padding-block) var(--gf-view-padding-inline)",
    );
    expect(css).not.toContain("scrollbar-gutter");
    expect(css).not.toContain("--gf-scroll-gutter");
    expect(railLabel).not.toContain("letter-spacing");
  });

  test("uses one bottom padding for every scrolling view and link height", () => {
    const css = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
    const scrollBlocks = [
      css.match(/\.gf-scroll \{([\s\S]*?)\n\}/)?.[1] ?? "",
      css.match(
        /\.gf-main\.is-about \.gf-scroll,\n\.gf-main\.is-help \.gf-scroll \{([\s\S]*?)\n\}/,
      )?.[1] ?? "",
      css.match(
        /\.gf-main\.is-study \.gf-scroll,\n\.gf-main\.is-overview \.gf-scroll \{([\s\S]*?)\n\}/,
      )?.[1] ?? "",
      css.match(
        /\.gf-main\.is-matrix \.gf-scroll,\n\.gf-main\.is-graph \.gf-scroll \{([\s\S]*?)\n\}/,
      )?.[1] ?? "",
    ];
    const helpLead = css.match(/\.gf-help-lead \{([\s\S]*?)\n\}/)?.[1] ?? "";
    const helpTop = css.match(/\.gf-help-top \{([\s\S]*?)\n\}/)?.[1] ?? "";
    const textLink = css.match(/\.gf-text-link \{([\s\S]*?)\n\}/)?.[1] ?? "";
    const aboutBack = css.match(/\.gf-about-back \{([\s\S]*?)\n\}/)?.[1] ?? "";

    expect(scrollBlocks.every((block) => block.length > 0)).toBe(true);
    for (const block of scrollBlocks) {
      expect(block).toContain(
        "padding: var(--gf-view-padding-block) var(--gf-view-padding-inline)",
      );
    }
    expect(textLink).toContain("min-height: var(--gf-control-height-sm)");
    expect(textLink).toContain("padding: var(--gf-space-4) 0");
    expect(helpLead).toContain("gap: var(--gf-space-8)");
    expect(helpTop).toContain("justify-content: space-between");
    expect(aboutBack).toContain("padding: var(--gf-space-4) 0");
  });

  test("aligns empty-state messages with the search field edge", () => {
    const css = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
    const empty = css.match(/\n\.gf-empty \{([\s\S]*?)\n\}/)?.[1] ?? "";
    const sidebarEmpty =
      css.match(/\n\.gf-side-list > \.gf-empty \{([\s\S]*?)\n\}/)?.[1] ?? "";

    expect(empty).toContain("margin: 0");
    expect(sidebarEmpty).toContain("padding-inline: var(--gf-space-8)");
  });

  test("aligns loading copy and keeps compact alert actions tight", () => {
    const css = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");

    expect(css).toContain(".gf-detail-loading .gf-footnote {\n  margin-top: 0;\n}");
    expect(css).toContain("padding: var(--gf-space-6) var(--gf-space-12);");
    expect(css).toContain(".gf-mobile-alert .gf-text-link {");
  });

  test("moves the view tabs above the mobile rail", () => {
    const css = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
    const pane = css.match(
      /@media \(max-width: 599px\) \{[\s\S]*?\n {2}\.gf-pane-head \{([\s\S]*?)\n {2}\}/,
    )?.[1];
    const workspace = css.match(
      /\.gf-workspace\.has-view-bar \{([\s\S]*?)\n {2}\}/,
    )?.[1];

    expect(pane).toBeDefined();
    expect(workspace).toBeDefined();
    expect(pane).toContain("position: fixed");
    expect(pane).toContain("bottom: var(--gf-mobile-nav-height)");
    expect(pane).toContain("border-top: 1px solid");
    expect(pane).toContain("background: var(--md-sys-color-surface-container-low)");
    expect(workspace).toContain(
      "padding-bottom: calc(var(--gf-mobile-nav-height) + var(--gf-pane-head-height));",
    );
    expect(css).toContain(
      "md-tabs.gf-tabs md-primary-tab {\n    min-width: 0;\n    flex: 1;\n  }",
    );
  });

  test("renders a course-header chain toggle for the mobile view bar", async () => {
    const runtime = await renderApp(1340);
    try {
      const mobile = runtime.container.querySelector(
        ".gf-course-head-actions .gf-chain-toggle-mobile",
      );
      const desktop = runtime.container.querySelector(
        ".gf-pane-actions .gf-chain-toggle-desktop",
      );

      expect(mobile).not.toBeNull();
      expect(desktop).not.toBeNull();
      expect(mobile?.getAttribute("id")).toBeNull();
      expect(desktop?.getAttribute("id")).toBe("chain-toggle");
    } finally {
      await runtime.cleanup();
    }
  });
});

describe("boot error page", () => {
  test("uses the shared error page when the course list cannot load", async () => {
    const runtime = await renderApp(390, { failCourses: true });

    try {
      const page = runtime.container.querySelector(".gf-status-page.is-error");
      expect(page).not.toBeNull();
      expect(page?.textContent).toContain("Grafit could not be loaded.");
      expect(page?.textContent).toContain("Something went wrong while loading Grafit.");
      expect(page?.textContent).not.toContain("Courses unavailable");
      expect(runtime.container.querySelector(".gf-boot.is-error")).toBeNull();
    } finally {
      await runtime.cleanup();
    }
  });
});

describe("shared page column", () => {
  test("centers all four reading pages on one width token", () => {
    const css = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
    const page = css.match(/\.gf-page \{([\s\S]*?)\n\}/)?.[1] ?? "";
    const wide =
      css.match(/@media \(min-width: 1600px\) \{[\s\S]*?:root \{([\s\S]*?)\n\}/)?.[1] ??
      "";
    const about = css.match(/\.gf-about \{([\s\S]*?)\n\}/)?.[1] ?? "";
    const reading = css.match(/\.gf-reading-page \{([\s\S]*?)\n\}/)?.[1] ?? "";
    const help = css.match(/\.gf-help-page \{([\s\S]*?)\n\}/)?.[1] ?? "";
    const progress = css.match(/\.gf-progress-page \{([\s\S]*?)\n\}/)?.[1] ?? "";

    expect(css).toContain("--gf-page-width: 880px");
    expect(page).toContain("width: min(100%, var(--gf-page-width))");
    expect(page).toContain("margin: 0 auto");
    expect(wide).toContain("--gf-page-width: 960px");
    for (const block of [about, reading, help, progress]) {
      expect(block).not.toContain("width:");
      expect(block).not.toContain("margin:");
    }
  });
});
