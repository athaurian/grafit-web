import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { act } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  DagView,
  clampGraphOffset,
  edgeRenderLayer,
  edgeStatus,
  fitGraphFrame,
  focusGraphFrame,
  groupEdgeSegments,
  recenterGraphOffset,
} from "../src/components/DagView";
import {
  layoutNetwork,
  nodeDisplayBounds,
  type NetworkBounds,
  type NetworkEdgeLayout,
} from "../src/graph/dagLayout";
import type { Course, Edge, Status, Topic, ViewData } from "../src/types";
import { createRuntimeDom } from "./runtimeDom";

function topic(
  id: string,
  week: number,
  title: string,
  prerequisites: string[] = [],
): Topic {
  return {
    id,
    week,
    sub_cpmk: "Test learning outcome",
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

function edge(source: string, target: string, auditStatus = "Audited"): Edge {
  return {
    source,
    target,
    basis: "curriculum_document",
    audit_status: auditStatus,
  };
}

function course(topics: Topic[], edges: Edge[], name = "Test course"): Course {
  return {
    id: "test-course",
    code: "TEST",
    name,
    term: "Test term",
    reviewed_on: "2026-11-28",
    source_scope_label: "Test fixture",
    audit_status: "Audited",
    topics,
    edges,
    unassigned_materials: [],
    bibliography: [],
  };
}

function chainCourse(name = "Test course"): Course {
  return course(
    [
      topic("root", 1, "Root"),
      topic("covered", 2, "Covered topic", ["root"]),
      topic("partial", 3, "Partial topic", ["covered"]),
      topic("missing", 4, "Missing topic", ["partial"]),
    ],
    [edge("root", "covered"), edge("covered", "partial"), edge("partial", "missing")],
    name,
  );
}

function relationshipCourse(): Course {
  return course(
    [
      topic("root", 1, "Root"),
      topic("branch", 2, "Branch", ["root"]),
      topic("left", 3, "Left", ["branch"]),
      topic("right", 4, "Right", ["branch"]),
      topic("outside", 5, "Outside", ["root"]),
    ],
    [
      edge("root", "branch"),
      edge("branch", "left"),
      edge("branch", "right"),
      edge("root", "outside"),
    ],
  );
}

function viewFor(
  value: Course,
  statuses: Record<string, Status>,
  chain: Record<string, number> = {},
): ViewData {
  const effectiveStatus = (id: string) => statuses[id] ?? "Missing";
  const dependents: Record<string, string[]> = Object.fromEntries(
    value.topics.map((item) => [item.id, []]),
  );
  for (const item of value.edges) {
    dependents[item.source]?.push(item.target);
  }
  return {
    labels: Object.fromEntries(value.topics.map((item) => [item.id, item.title])),
    prerequisites: Object.fromEntries(
      value.topics.map((item) => [item.id, item.prerequisites]),
    ),
    dependents,
    chain,
    statuses,
    recommendation: {
      eligible: [],
      next_topic: null,
      blocking: [],
      warnings: [],
    },
    errors: [],
    counts: {
      topics: value.topics.length,
      edges: value.edges.length,
      covered: value.topics.filter((item) => effectiveStatus(item.id) === "Covered")
        .length,
      partial: value.topics.filter((item) => effectiveStatus(item.id) === "Partial")
        .length,
      missing: value.topics.filter((item) => effectiveStatus(item.id) === "Missing")
        .length,
    },
  };
}

interface RenderOptions {
  statuses?: Record<string, Status>;
  chainOnly?: boolean;
  chain?: Record<string, number>;
  selectedTopic?: string;
}

function renderDag(value: Course, options: RenderOptions = {}): string {
  const statuses = options.statuses ?? {};
  return renderToStaticMarkup(
    <DagView
      course={value}
      view={viewFor(value, statuses, options.chain)}
      statuses={statuses}
      selectedTopic={options.selectedTopic ?? value.topics[0]?.id ?? ""}
      chainOnly={options.chainOnly ?? false}
      onSelectTopic={() => {}}
    />,
  );
}

function attribute(markup: string, name: string): string {
  const match = markup.match(new RegExp(`\\b${name}="([^"]*)"`));
  if (!match) throw new Error(`Missing ${name}`);
  return match[1];
}

function numericAttribute(markup: string, name: string): number {
  return Number(attribute(markup, name));
}

function classTokens(markup: string): string[] {
  return attribute(markup, "class").split(/\s+/);
}

function renderedNodeTag(markup: string, id: string): string {
  const match = Array.from(
    markup.matchAll(/<g\b[^>]*\bdata-topic-id="[^"]*"[^>]*>/g),
    (item) => item[0],
  ).find((tag) => attribute(tag, "data-topic-id") === id);
  if (!match) throw new Error(`Missing node for ${id}`);
  return match;
}

function renderedNodeMarkup(markup: string, id: string): string {
  const start = markup.indexOf(renderedNodeTag(markup, id));
  const groupTags = /<\/?g\b[^>]*>/g;
  groupTags.lastIndex = start;
  let depth = 0;
  let match: RegExpExecArray | null;
  while ((match = groupTags.exec(markup)) !== null) {
    depth += match[0].startsWith("</") ? -1 : 1;
    if (depth === 0) return markup.slice(start, groupTags.lastIndex);
  }
  throw new Error(`Missing node markup for ${id}`);
}

function nodeDescription(markup: string, id: string): string {
  const block = renderedNodeMarkup(markup, id);
  const descriptionId = attribute(block, "aria-describedby");
  const match = block.match(/<desc\b[^>]*\bid="([^"]*)"[^>]*>([\s\S]*?)<\/desc>/);
  if (!match || match[1] !== descriptionId) {
    throw new Error(`Missing accessible description for ${id}`);
  }
  return match[2];
}

function labelDetails(markup: string, id: string) {
  const block = renderedNodeMarkup(markup, id);
  const match = block.match(
    /<text\b([^>]*\bclass="[^"]*gf-dag-node-label[^"]*"[^>]*)>([\s\S]*?)<\/text>/,
  );
  if (!match) throw new Error(`Missing label for ${id}`);
  const lines = Array.from(
    match[2].matchAll(/<tspan\b([^>]*)>([\s\S]*?)<\/tspan>/g),
    (item) => ({ attributes: item[1], text: item[2] }),
  );
  return {
    attributes: match[1],
    lines,
    visibleText: lines.map((line) => line.text).join(" "),
  };
}

function renderedEdgeTags(markup: string): string[] {
  return Array.from(
    markup.matchAll(/<path\b[^>]*\bclass="[^"]*\bgf-dag-edge\b[^"]*"[^>]*>/g),
    (match) => match[0],
  );
}

function renderedEdgeByIndex(markup: string, index: number): string {
  const tag = renderedEdgeTags(markup).find((candidate) =>
    attribute(candidate, "data-edge-indices").split(",").includes(String(index)),
  );
  if (!tag) throw new Error(`Missing edge ${index}`);
  return tag;
}

function renderedRelationshipMarkup(markup: string): string {
  const match = markup.match(
    /<div\b[^>]*\bclass="gf-dag-relationship"[^>]*>[\s\S]*?<\/div>/,
  );
  if (!match) throw new Error("Missing relationship status");
  return match[0];
}

interface RuntimeGraphFrame {
  scale: number;
  offset: { x: number; y: number };
}

function runtimeGraphFrame(container: HTMLElement): RuntimeGraphFrame {
  const transform = container
    .querySelector("svg.gf-dag > g[transform]")
    ?.getAttribute("transform");
  const match = transform?.match(/^translate\(([^ ]+) ([^)]+)\) scale\(([^)]+)\)$/);
  if (!match) throw new Error("Missing runtime graph transform");
  return {
    scale: Number(match[3]),
    offset: { x: Number(match[1]), y: Number(match[2]) },
  };
}

function expectRuntimeFrame(actual: RuntimeGraphFrame, expected: RuntimeGraphFrame) {
  expect(actual.scale).toBeCloseTo(expected.scale, 6);
  expect(actual.offset.x).toBeCloseTo(expected.offset.x, 6);
  expect(actual.offset.y).toBeCloseTo(expected.offset.y, 6);
}

function mockViewportResize(runtime: Awaited<ReturnType<typeof createRuntimeDom>>) {
  let resizeCallback: ResizeObserverCallback | undefined;
  let observer: MockResizeObserver | undefined;
  let disconnected = false;

  class MockResizeObserver implements ResizeObserver {
    readonly observed: Element[] = [];

    constructor(callback: ResizeObserverCallback) {
      resizeCallback = callback;
      // eslint-disable-next-line @typescript-eslint/no-this-alias -- retain the mock instance for assertions
      observer = this;
    }

    observe(target: Element) {
      this.observed.push(target);
    }

    unobserve() {}

    disconnect() {
      disconnected = true;
    }
  }

  runtime.mockProperty(globalThis, "ResizeObserver", MockResizeObserver);

  return {
    get observed() {
      return observer?.observed ?? [];
    },
    get disconnected() {
      return disconnected;
    },
    async resize(width: number, height: number) {
      const callback = resizeCallback;
      const currentObserver = observer;
      if (!callback || !currentObserver) {
        throw new Error("Missing ResizeObserver registration");
      }
      await act(async () => {
        callback(
          [{ contentRect: { width, height } } as ResizeObserverEntry],
          currentObserver,
        );
      });
    },
  };
}

describe("DagView framing", () => {
  test("reserves 32px around the graph and an extra bottom control gutter", () => {
    const frame = fitGraphFrame({
      width: 400,
      height: 200,
      viewportWidth: 1000,
      viewportHeight: 1000,
    });
    const availableHeight = 1000 - 96;

    expect(frame.scale).toBeCloseTo(936 / 400);
    expect(frame.offset.x).toBeCloseTo(32);
    expect(frame.offset.y).toBeCloseTo(32 + (availableHeight - 200 * frame.scale) / 2);
  });

  test("uses the bottom gutter when graph height limits Fit", () => {
    const frame = fitGraphFrame({
      width: 200,
      height: 400,
      viewportWidth: 1000,
      viewportHeight: 1000,
    });

    expect(frame.scale).toBeCloseTo(904 / 400);
    expect(frame.offset.x).toBeCloseTo((1000 - 200 * frame.scale) / 2);
    expect(frame.offset.y).toBeCloseTo(32);
  });

  test("treats the relationship inset as the minimum safe top position", () => {
    const frame = fitGraphFrame({
      width: 200,
      height: 400,
      viewportWidth: 1000,
      viewportHeight: 1000,
      topInset: 80,
    });
    const shallowInset = fitGraphFrame({
      width: 200,
      height: 400,
      viewportWidth: 1000,
      viewportHeight: 1000,
      topInset: 16,
    });

    expect(frame.offset.y).toBeCloseTo(80);
    expect(shallowInset.offset.y).toBeCloseTo(32);
  });

  test("clamps Fit to the maximum scale and fits graphs below the minimum zoom", () => {
    const small = fitGraphFrame({
      width: 1,
      height: 1,
      viewportWidth: 1000,
      viewportHeight: 1000,
    });
    const large = fitGraphFrame({
      width: 10000,
      height: 10000,
      viewportWidth: 100,
      viewportHeight: 100,
    });

    expect(small.scale).toBe(2.5);
    expect(large.scale).toBeCloseTo(4 / 10000);
    expect(large.scale).toBeLessThan(0.1);
  });

  test("fits the whole graph below the former initial scale floor", () => {
    const frame = fitGraphFrame({
      width: 2000,
      height: 200,
      viewportWidth: 1000,
      viewportHeight: 1000,
    });

    expect(frame.scale).toBeCloseTo(936 / 2000);
    expect(frame.scale).toBeLessThan(0.75);
    expect(frame.offset.x).toBeCloseTo(32);
    expect(frame.offset.y).toBeCloseTo(32 + (904 - 200 * frame.scale) / 2);
  });

  test("centers the selected node at the authored scale", () => {
    const frame = focusGraphFrame({
      x: 300,
      y: 120,
      viewportWidth: 1000,
      viewportHeight: 800,
      topInset: 80,
    });
    const availableHeight = 800 - 80 - 32 - 32;

    expect(frame.scale).toBe(1);
    expect(frame.offset.x).toBeCloseTo(500 - 300);
    expect(frame.offset.y).toBeCloseTo(80 + availableHeight / 2 - 120);
  });

  test("keeps the focus scale fixed across narrow and wide viewports", () => {
    const narrow = focusGraphFrame({
      x: 40,
      y: 40,
      viewportWidth: 390,
      viewportHeight: 700,
      topInset: 64,
    });
    const wide = focusGraphFrame({
      x: 40,
      y: 40,
      viewportWidth: 1440,
      viewportHeight: 900,
      topInset: 64,
    });

    expect(narrow.scale).toBe(1);
    expect(wide.scale).toBe(1);
  });

  test("clamps a focused edge node against the graph bounds", () => {
    const frame = focusGraphFrame({
      x: 28,
      y: 100,
      viewportWidth: 390,
      viewportHeight: 700,
      topInset: 64,
    });
    const offset = clampGraphOffset({
      x: frame.offset.x,
      y: frame.offset.y,
      width: 1106,
      height: 354,
      scale: frame.scale,
      viewportWidth: 390,
      viewportHeight: 700,
      topInset: 64,
    });

    expect(offset.x).toBe(24);
  });

  test("keeps manual zoom above the fitted scale below the default floor", async () => {
    const topics = Array.from({ length: 40 }, (_, index) =>
      topic(
        `topic-${index}`,
        index + 1,
        `Topic ${index + 1}`,
        index === 0 ? [] : [`topic-${index - 1}`],
      ),
    );
    const value = course(
      topics,
      topics.slice(1).map((item, index) => edge(`topic-${index}`, item.id)),
    );
    const runtime = await createRuntimeDom();
    const viewportResize = mockViewportResize(runtime);

    try {
      await runtime.render(
        <DagView
          course={value}
          view={viewFor(value, {})}
          statuses={{}}
          selectedTopic={topics[0].id}
          chainOnly={false}
          onSelectTopic={() => {}}
        />,
      );
      await viewportResize.resize(320, 400);
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
      });

      const initialScale = runtimeGraphFrame(runtime.container).scale;
      expect(initialScale).toBe(1);
      const zoomOut = runtime.query<HTMLElement>(
        "md-icon-button[aria-label='Zoom out']",
      );
      const zoomIn = runtime.query<HTMLElement>("md-icon-button[aria-label='Zoom in']");
      const fit = runtime.query<HTMLElement>("md-icon-button[aria-label='Fit graph']");
      expect(zoomOut.hasAttribute("disabled")).toBe(false);

      await act(async () => {
        fit.click();
      });
      const fittedScale = runtimeGraphFrame(runtime.container).scale;
      expect(fittedScale).toBeLessThan(0.1);
      expect(zoomOut.hasAttribute("disabled")).toBe(true);

      await act(async () => {
        zoomIn.dispatchEvent(new runtime.window.MouseEvent("click", { bubbles: true }));
      });
      const zoomedScale = runtimeGraphFrame(runtime.container).scale;
      expect(zoomedScale).toBeGreaterThan(fittedScale);
      expect(zoomOut.hasAttribute("disabled")).toBe(false);

      await act(async () => {
        zoomOut.dispatchEvent(
          new runtime.window.MouseEvent("click", { bubbles: true }),
        );
      });
      expect(runtimeGraphFrame(runtime.container).scale).toBeCloseTo(fittedScale, 6);
      expect(zoomOut.hasAttribute("disabled")).toBe(true);

      await act(async () => {
        zoomIn.dispatchEvent(new runtime.window.MouseEvent("click", { bubbles: true }));
        fit.dispatchEvent(new runtime.window.MouseEvent("click", { bubbles: true }));
      });
      expect(runtimeGraphFrame(runtime.container).scale).toBeCloseTo(fittedScale, 6);
    } finally {
      await runtime.cleanup();
    }

    expect(viewportResize.disconnected).toBe(true);
  });

  test("preserves fitting focus offsets and clamps tall graphs to the bottom gutter", () => {
    const fitting = clampGraphOffset({
      x: 123,
      y: 77,
      width: 400,
      height: 200,
      scale: 1,
      viewportWidth: 1000,
      viewportHeight: 1000,
      centerWhenFits: false,
    });
    const tall = clampGraphOffset({
      x: 0,
      y: -1000,
      width: 200,
      height: 400,
      scale: 1,
      viewportWidth: 1000,
      viewportHeight: 300,
      centerWhenFits: false,
    });
    const inset = clampGraphOffset({
      x: 0,
      y: 100,
      width: 200,
      height: 200,
      scale: 1,
      viewportWidth: 1000,
      viewportHeight: 300,
      topInset: 80,
      centerWhenFits: false,
    });
    const shallowInset = clampGraphOffset({
      x: 0,
      y: 100,
      width: 200,
      height: 200,
      scale: 1,
      viewportWidth: 1000,
      viewportHeight: 300,
      topInset: 16,
      centerWhenFits: false,
    });

    expect(fitting).toEqual({ x: 123, y: 77 });
    expect(tall.y).toBe(300 - 400 - 56);
    expect(tall.y).not.toBe((300 - 400) / 2);
    expect(inset.y).toBe(80);
    expect(shallowInset.y).toBe(100);
  });

  test("uses a finite fallback frame for an empty graph", () => {
    expect(
      fitGraphFrame({
        width: 0,
        height: 0,
        viewportWidth: 800,
        viewportHeight: 600,
      }),
    ).toEqual({ scale: 1, offset: { x: 400, y: 300 } });
  });

  test("recenters from explicit clipped bounds at the current scale", () => {
    const bounds: NetworkBounds = {
      left: 180,
      right: 260,
      top: 90,
      bottom: 130,
    };
    const offset = recenterGraphOffset(bounds, 1.25, { x: 10, y: 5 }, 240, 160);

    expect(offset.x).toBeCloseTo(120 - ((180 + 260) / 2) * 1.25);
    expect(offset.y).toBeCloseTo(80 - ((90 + 130) / 2) * 1.25);
  });

  test("keeps the current offset when explicit bounds are visible", () => {
    const bounds: NetworkBounds = { left: 40, right: 80, top: 30, bottom: 60 };
    const current = { x: 20, y: 10 };

    expect(recenterGraphOffset(bounds, 1, current, 200, 120)).toBe(current);
  });

  test("recenters between the top and bottom control insets", () => {
    const bounds: NetworkBounds = { left: 180, right: 260, top: 90, bottom: 130 };
    const offset = recenterGraphOffset(bounds, 1.25, { x: 10, y: 5 }, 240, 160, 40, 32);

    expect(offset.y).toBeCloseTo(84 - ((90 + 130) / 2) * 1.25);
  });

  test("animates programmatic pans without delaying direct gestures", () => {
    const css = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
    const content = css.match(/\n\.gf-dag-content \{([\s\S]*?)\n\}/)?.[1] ?? "";
    const direct =
      css.match(/\n\.gf-dag-content\.is-direct \{([\s\S]*?)\n\}/)?.[1] ?? "";

    expect(content).toContain("transition: transform");
    expect(direct).toContain("transition: none");
  });
});

describe("DagView SSR", () => {
  test("starts with the viewport without an overview card or course caption", () => {
    const markup = renderDag(chainCourse());

    expect(markup).toMatch(
      /^<div class="gf-scroll"><div class="gf-dag-viewport" aria-busy="true">/,
    );
    expect(markup).not.toContain("gf-overview");
  });

  test("starts busy with a hidden graph, loading placeholder, and disabled controls", () => {
    const markup = renderDag(chainCourse());
    const viewport = markup.match(/<div\b[^>]*\bclass="gf-dag-viewport"[^>]*>/)?.[0];
    const svg = markup.match(/<svg\b[^>]*\bclass="gf-dag"[^>]*>/)?.[0];
    const controls = Array.from(
      markup.matchAll(/<md-icon-button\b[^>]*>/g),
      (match) => match[0],
    );
    if (!viewport || !svg) throw new Error("Missing graph viewport");

    expect(attribute(viewport, "aria-busy")).toBe("true");
    expect(classTokens(svg)).not.toContain("is-ready");
    expect(attribute(svg, "aria-hidden")).toBe("true");
    expect(markup).toContain('class="gf-dag-loading"');
    expect(markup).toContain('class="gf-loading-bar"');
    expect(controls).toHaveLength(3);
    for (const control of controls) {
      expect(control).toContain("disabled");
      expect(control).toContain("aria-label=");
      expect(control).not.toContain("title=");
    }
  });

  test("anchors the dot grid inside the transformed graph content", () => {
    const markup = renderDag(chainCourse());
    const contentStart = markup.indexOf('class="gf-dag-content');
    const gridTag = markup.match(/<rect\b[^>]*\bfill="url\(#gf-dag-grid\)"[^>]*>/)?.[0];
    const patternTag = markup.match(/<pattern\b[^>]*\bid="gf-dag-grid"[^>]*>/)?.[0];
    const dotTag = markup.match(/<circle\b[^>]*\bclass="gf-dag-grid-dot"[^>]*>/)?.[0];
    if (!gridTag || !patternTag || !dotTag) {
      throw new Error("Missing graph grid");
    }

    expect(contentStart).toBeGreaterThanOrEqual(0);
    expect(markup.indexOf(gridTag)).toBeGreaterThan(contentStart);
    expect(markup.indexOf(gridTag)).toBeLessThan(markup.indexOf('class="gf-dag-edge'));
    expect(attribute(gridTag, "aria-hidden")).toBe("true");
    expect(attribute(gridTag, "pointer-events")).toBe("all");
    expect(gridTag).not.toContain("patternTransform");
    expect(patternTag).toContain('patternUnits="userSpaceOnUse"');
    expect(patternTag).not.toContain("patternTransform");
    expect(attribute(dotTag, "r")).toBe("0.8");
  });

  test("uses the polished topic label for the root node", () => {
    const originalTitle = "Original introduction wording";
    const markup = renderDag(
      course(
        [
          topic("ddp1-w01-introduction", 1, originalTitle),
          topic("leaf", 2, "Leaf", ["ddp1-w01-introduction"]),
        ],
        [edge("ddp1-w01-introduction", "leaf")],
      ),
    );
    const root = renderedNodeTag(markup, "ddp1-w01-introduction");
    const label = labelDetails(markup, "ddp1-w01-introduction");

    expect(label.visibleText).toBe("Introduction to programming");
    expect(attribute(root, "aria-label")).toBe("Introduction to programming");
    expect(attribute(root, "data-role")).toBe("root");
    expect(renderedNodeMarkup(markup, "ddp1-w01-introduction")).toContain(
      originalTitle,
    );
  });

  test("exposes hierarchy depth and role metadata", () => {
    const markup = renderDag(chainCourse());

    expect(attribute(renderedNodeTag(markup, "root"), "data-depth")).toBe("0");
    expect(attribute(renderedNodeTag(markup, "root"), "data-role")).toBe("root");
    expect(attribute(renderedNodeTag(markup, "covered"), "data-depth")).toBe("1");
    expect(attribute(renderedNodeTag(markup, "covered"), "data-role")).toBe("unary");
    expect(attribute(renderedNodeTag(markup, "partial"), "data-depth")).toBe("2");
    expect(attribute(renderedNodeTag(markup, "partial"), "data-role")).toBe("unary");
    expect(attribute(renderedNodeTag(markup, "missing"), "data-depth")).toBe("3");
    expect(attribute(renderedNodeTag(markup, "missing"), "data-role")).toBe("leaf");
  });

  test("places wrapped tspans ten pixels beside the dot with 14px spacing", () => {
    const longTitle =
      "A lengthy polished graph label that wraps onto several separate lines";
    const markup = renderDag(
      course(
        [topic("root", 1, "Root"), topic("leaf", 2, longTitle, ["root"])],
        [edge("root", "leaf")],
      ),
    );

    for (const id of ["root", "leaf"]) {
      const block = renderedNodeMarkup(markup, id);
      const core = block.match(/<circle\b[^>]*class="gf-dag-node-core"[^>]*>/)?.[0];
      if (!core) throw new Error(`Missing core for ${id}`);
      const coreX = numericAttribute(core, "cx");
      const coreY = numericAttribute(core, "cy");
      const label = labelDetails(markup, id);
      const labelPosition = attribute(label.attributes, "class").includes("is-left")
        ? "left"
        : "right";
      const expectedX = labelPosition === "left" ? coreX - 10 : coreX + 10;
      let baseline = coreY;

      expect(numericAttribute(label.attributes, "x")).toBeCloseTo(expectedX);
      expect(numericAttribute(label.attributes, "y")).toBeCloseTo(coreY);
      expect(attribute(label.attributes, "dominant-baseline")).toBe("central");
      expect(label.lines.length).toBeGreaterThan(0);
      for (const [index, line] of label.lines.entries()) {
        const dy = numericAttribute(line.attributes, "dy");
        baseline += dy;
        expect(numericAttribute(line.attributes, "x")).toBeCloseTo(expectedX);
        expect(dy).toBeCloseTo(index === 0 ? -((label.lines.length - 1) * 14) / 2 : 14);
      }
      expect(baseline - ((label.lines.length - 1) * 14) / 2).toBeCloseTo(coreY);
    }

    expect(labelDetails(markup, "leaf").lines.length).toBeGreaterThan(1);
  });

  test("keeps status, selection, hit, mask, and core classes", () => {
    const markup = renderDag(chainCourse(), {
      statuses: {
        covered: "Covered",
        partial: "Partial",
        missing: "Missing",
      },
    });

    for (const [id, status] of [
      ["covered", "covered"],
      ["partial", "partial"],
      ["missing", "missing"],
    ] as const) {
      const block = renderedNodeMarkup(markup, id);
      expect(classTokens(renderedNodeTag(markup, id))).toContain(`is-${status}`);
      expect(block).toContain('class="gf-dag-node-hit"');
      expect(block).toContain('class="gf-dag-node-mask"');
      expect(block).toContain('class="gf-dag-node-core"');
    }

    const selected = renderedNodeTag(markup, "root");
    expect(classTokens(selected)).toContain("is-selected");
    expect(attribute(selected, "aria-pressed")).toBe("true");
    expect(attribute(renderedNodeTag(markup, "covered"), "aria-pressed")).toBe("false");
  });

  test("keeps the full original title in the accessible description only", () => {
    const longTitle =
      "An intentionally lengthy original topic title that remains complete in accessible metadata while the visible graph label is shortened";
    const markup = renderDag(
      course(
        [topic("root", 1, "Root"), topic("leaf", 2, longTitle, ["root"])],
        [edge("root", "leaf")],
      ),
    );
    const block = renderedNodeMarkup(markup, "leaf");
    const visibleLabel = labelDetails(markup, "leaf").visibleText;

    expect(visibleLabel).not.toBe(longTitle);
    expect(visibleLabel.length).toBeLessThan(longTitle.length);
    expect(block).not.toContain("<title>");
    expect(nodeDescription(markup, "leaf")).toContain(longTitle);
    expect(nodeDescription(markup, "leaf")).toContain("Week 2, Missing");
  });

  test("describes incoming prerequisites and outgoing dependents", () => {
    const markup = renderDag(chainCourse(), {
      statuses: { root: "Covered", covered: "Partial" },
    });

    expect(nodeDescription(markup, "root")).toBe(
      "Root. Week 1, Covered. No prerequisites. Unlocks: Covered topic",
    );
    expect(nodeDescription(markup, "covered")).toBe(
      "Covered topic. Week 2, Partial. Prerequisites: Root. Unlocks: Partial topic",
    );
    expect(nodeDescription(markup, "missing")).toBe(
      "Missing topic. Week 4, Missing. Prerequisites: Partial topic. No unlocked topics",
    );
  });

  test("shows the relationship legend between the graph and controls", () => {
    const value = relationshipCourse();
    const markup = renderDag(value, { selectedTopic: "branch" });
    const status = renderedRelationshipMarkup(markup);
    const svgEnd = markup.indexOf("</svg>");
    const statusStart = markup.indexOf('class="gf-dag-relationship"');
    const controlsStart = markup.indexOf('class="gf-dag-controls"');

    expect(status).not.toContain('role="status"');
    expect(status).not.toContain("aria-live=");
    expect(attribute(status, "aria-label")).toBe("Prerequisites. Unlocks.");
    expect(status).not.toMatch(/<strong\b/);
    expect(status.replace(/<[^>]+>/g, "")).toBe("PrerequisitesUnlocks");
    const neutralLine = status.indexOf('class="gf-dag-relationship-line"');
    const requiresStart = status.indexOf(">Prerequisites<");
    const unlocksStart = status.indexOf(">Unlocks<");
    const unlockLine = status.indexOf('class="gf-dag-relationship-line is-unlock"');
    const requiresGroup = status.indexOf('class="gf-dag-relationship-requires"');
    const unlocksGroup = status.indexOf('class="gf-dag-relationship-unlocks"');
    expect(neutralLine).toBeGreaterThanOrEqual(0);
    expect(requiresStart).toBeGreaterThan(neutralLine);
    expect(unlocksGroup).toBeGreaterThan(requiresStart);
    expect(unlockLine).toBeGreaterThan(unlocksGroup);
    expect(unlocksStart).toBeGreaterThan(unlockLine);
    expect(requiresGroup).toBeLessThan(unlocksGroup);
    expect(
      status.match(/<span class="gf-dag-relationship-(?:requires|unlocks)">/g),
    ).toHaveLength(2);
    expect(status).not.toContain("Branch");
    expect(svgEnd).toBeGreaterThanOrEqual(0);
    expect(statusStart).toBeGreaterThan(svgEnd);
    expect(controlsStart).toBeGreaterThan(statusStart);
    expect(renderDag(value, { selectedTopic: "unknown" })).not.toContain(
      "gf-dag-relationship",
    );
  });

  test("labels direct and context edges in earlier-topics mode", () => {
    const markup = renderDag(chainCourse(), {
      selectedTopic: "missing",
      chainOnly: true,
      chain: { root: 3, covered: 2, partial: 1 },
    });
    const status = renderedRelationshipMarkup(markup);

    expect(attribute(status, "aria-label")).toBe("Direct link. Context link.");
    expect(status.replace(/<[^>]+>/g, "")).toBe("Direct linkContext link");
    expect(status).toContain('class="gf-dag-relationship-direct"');
    expect(status).toContain('class="gf-dag-relationship-context"');
    expect(status).not.toContain('class="gf-dag-relationship-line is-unlock"');
    expect(status).not.toContain("Prerequisites");
    expect(status).not.toContain("Unlocks");
  });

  test("marks only selected incoming and outgoing edges with relationship metadata", () => {
    const markup = renderDag(relationshipCourse(), {
      selectedTopic: "branch",
    });
    const incoming = renderedEdgeByIndex(markup, 0);
    const outgoing = renderedEdgeByIndex(markup, 1);
    const secondOutgoing = renderedEdgeByIndex(markup, 2);
    const unrelated = renderedEdgeByIndex(markup, 3);

    expect(classTokens(incoming)).toContain("is-prerequisite");
    expect(classTokens(incoming)).not.toContain("is-unlock");
    expect(attribute(incoming, "data-relationship")).toBe("prerequisite");
    for (const tag of [outgoing, secondOutgoing]) {
      expect(classTokens(tag)).toContain("is-unlock");
      expect(classTokens(tag)).not.toContain("is-prerequisite");
      expect(attribute(tag, "data-relationship")).toBe("unlock");
    }
    expect(classTokens(unrelated)).not.toContain("is-prerequisite");
    expect(classTokens(unrelated)).not.toContain("is-unlock");
    expect(unrelated).not.toContain("data-relationship");
  });

  test("uses only supported classes for every relationship", () => {
    const markup = renderDag(chainCourse());
    const tags = renderedEdgeTags(markup);
    const supportedStateClasses = new Set([
      "is-covered",
      "is-partial",
      "is-missing",
      "is-selected",
      "is-dimmed",
      "is-prerequisite",
      "is-unlock",
    ]);

    expect(tags).toHaveLength(3);
    for (const tag of tags) {
      expect(classTokens(tag)).toContain("gf-dag-edge");
      expect(
        classTokens(tag).some(
          (value) => value.startsWith("is-") && !supportedStateClasses.has(value),
        ),
      ).toBe(false);
      expect(classTokens(tag)).not.toContain("is-illustrative");
    }
    expect(tags.map((tag) => attribute(tag, "data-edge-index")).sort()).toEqual([
      "0",
      "1",
      "2",
    ]);
  });

  test("renders selected edges after regular and dimmed edges and before nodes", () => {
    const value = course(
      [
        topic("root", 1, "Root"),
        topic("branch", 2, "Branch", ["root"]),
        topic("leaf", 3, "Leaf", ["branch"]),
        topic("outside", 4, "Outside", ["root"]),
      ],
      [
        edge("root", "branch"),
        edge("branch", "leaf"),
        edge("root", "outside"),
        edge("outside", "leaf", "Not Audited"),
      ],
    );
    const markup = renderDag(value, {
      selectedTopic: "leaf",
      chainOnly: true,
      chain: { root: 0, branch: 1, leaf: 2 },
    });
    const tags = renderedEdgeTags(markup);
    const firstSelected = tags.findIndex((tag) =>
      classTokens(tag).includes("is-selected"),
    );

    expect(firstSelected).toBeGreaterThan(0);
    expect(
      tags
        .slice(0, firstSelected)
        .some((tag) => classTokens(tag).includes("is-dimmed")),
    ).toBe(true);
    expect(
      tags
        .slice(firstSelected)
        .every((tag) => classTokens(tag).includes("is-selected")),
    ).toBe(true);
    expect(markup.indexOf(tags[tags.length - 1])).toBeLessThan(
      markup.indexOf(renderedNodeTag(markup, "root")),
    );
  });

  test("paints colored edges above grey edges", () => {
    const value = course(
      [
        topic("root", 1, "Root"),
        topic("covered", 2, "Covered", ["root"]),
        topic("partial", 3, "Partial", ["covered"]),
        topic("missing", 4, "Missing", ["partial"]),
        topic("isolated", 5, "Isolated"),
      ],
      [edge("root", "covered"), edge("covered", "partial"), edge("partial", "missing")],
    );
    const markup = renderDag(value, {
      selectedTopic: "",
      statuses: {
        root: "Covered",
        covered: "Partial",
        partial: "Missing",
      },
    });
    const covered = renderedEdgeByIndex(markup, 0);
    const partial = renderedEdgeByIndex(markup, 1);
    const missing = renderedEdgeByIndex(markup, 2);

    expect(markup.indexOf(missing)).toBeLessThan(markup.indexOf(partial));
    expect(markup.indexOf(partial)).toBeLessThan(markup.indexOf(covered));
  });

  test("renders no arrowheads, markers, or illustrative edge classes", () => {
    const markup = renderDag(
      course(
        [topic("root", 1, "Root"), topic("leaf", 2, "Leaf", ["root"])],
        [edge("root", "leaf", "Not Audited")],
      ),
    );

    expect(markup).not.toMatch(/<marker\b|marker-(?:start|end)=/);
    expect(markup).not.toContain("is-illustrative");
  });

  test("maps an edge to its source status", () => {
    expect(edgeStatus("root", {})).toBe("Missing");
    expect(edgeStatus("root", { root: "Covered" })).toBe("Covered");
    expect(edgeStatus("root", { root: "Partial" })).toBe("Partial");
  });

  test("orders layers by selection, then by status", () => {
    const base = { dimmed: false, prerequisite: false, unlock: false };

    expect(edgeRenderLayer({ ...base, status: "Missing", selected: false })).toBe(1);
    expect(edgeRenderLayer({ ...base, status: "Covered", selected: false })).toBe(3);
    expect(edgeRenderLayer({ ...base, status: "Missing", selected: true })).toBe(4);
    expect(edgeRenderLayer({ ...base, status: "Covered", selected: true })).toBe(6);
    expect(
      edgeRenderLayer({
        ...base,
        status: "Covered",
        selected: true,
        dimmed: true,
      }),
    ).toBe(0);
  });

  test("splits a bundled segment by status and selection", () => {
    const segment = {
      id: "segment",
      d: "M0,0C0,0,0,10,0,10",
      edges: [
        {
          id: "a",
          occurrence: 0,
          index: 0,
          source: "covered",
          target: "target",
          d: "",
        },
        {
          id: "b",
          occurrence: 0,
          index: 1,
          source: "missing",
          target: "target",
          d: "",
        },
      ] satisfies NetworkEdgeLayout[],
    };
    const groups = groupEdgeSegments([segment], (edge) => ({
      status: edge.source === "covered" ? "Covered" : "Missing",
      selected: true,
      dimmed: false,
      prerequisite: true,
      unlock: false,
    }));

    expect(
      groups.map((group) => [
        group.status,
        group.selected,
        group.edges.map((edge) => edge.index),
      ]),
    ).toEqual([
      ["Missing", true, [1]],
      ["Covered", true, [0]],
    ]);
    expect(groups.map((group) => group.layer)).toEqual([4, 6]);
  });

  test("paints a selected covered prerequisite above a selected missing one", () => {
    const value = course(
      [
        topic("root", 1, "Root"),
        topic("covered", 2, "Covered", ["root"]),
        topic("missing", 2, "Missing", ["root"]),
        topic("target", 3, "Target", ["covered", "missing"]),
      ],
      [
        edge("root", "covered"),
        edge("root", "missing"),
        edge("covered", "target"),
        edge("missing", "target"),
      ],
    );
    const markup = renderDag(value, {
      selectedTopic: "target",
      statuses: { covered: "Covered", missing: "Missing" },
    });
    const covered = renderedEdgeByIndex(markup, 2);
    const missing = renderedEdgeByIndex(markup, 3);

    expect(classTokens(covered)).toContain("is-covered");
    expect(classTokens(covered)).toContain("is-selected");
    expect(classTokens(missing)).toContain("is-missing");
    expect(classTokens(missing)).toContain("is-selected");
    expect(markup.indexOf(missing)).toBeLessThan(markup.indexOf(covered));
  });

  test("colors an edge by its source topic rather than its target", () => {
    const markup = renderDag(
      course(
        [topic("root", 1, "Root"), topic("leaf", 2, "Leaf", ["root"])],
        [edge("root", "leaf")],
      ),
      { statuses: { root: "Covered", leaf: "Missing" } },
    );
    const rendered = renderedEdgeByIndex(markup, 0);

    expect(classTokens(rendered)).toContain("is-covered");
    expect(classTokens(rendered)).not.toContain("is-missing");
    expect(attribute(rendered, "data-status")).toBe("Covered");
  });

  test("highlights direct chain edges, keeps context edges in the closure, and dims edges outside the chain", () => {
    const value = course(
      [
        topic("root", 1, "Root"),
        topic("branch", 2, "Branch", ["root"]),
        topic("leaf", 3, "Leaf", ["branch"]),
        topic("outside", 4, "Outside", ["root"]),
      ],
      [
        edge("root", "branch"),
        edge("branch", "leaf"),
        edge("root", "outside"),
        edge("outside", "leaf", "Not Audited"),
      ],
    );
    const markup = renderDag(value, {
      selectedTopic: "leaf",
      chainOnly: true,
      chain: { root: 0, branch: 1, leaf: 2 },
    });

    for (const id of ["root", "branch", "leaf"]) {
      expect(classTokens(renderedNodeTag(markup, id))).toContain("is-chain");
      expect(classTokens(renderedNodeTag(markup, id))).not.toContain("is-dimmed");
    }
    expect(classTokens(renderedNodeTag(markup, "outside"))).toContain("is-dimmed");
    expect(classTokens(renderedNodeTag(markup, "outside"))).not.toContain("is-chain");

    const first = classTokens(renderedEdgeByIndex(markup, 0));
    const second = classTokens(renderedEdgeByIndex(markup, 1));
    const selectedOutside = classTokens(renderedEdgeByIndex(markup, 2));
    const outsideLeaf = classTokens(renderedEdgeByIndex(markup, 3));
    expect(first).not.toContain("is-selected");
    expect(first).not.toContain("is-dimmed");
    expect(first).not.toContain("is-prerequisite");
    expect(first).not.toContain("is-unlock");
    expect(first).toContain("is-missing");
    expect(renderedEdgeByIndex(markup, 0)).not.toContain("data-relationship");
    expect(second).toContain("is-selected");
    expect(second).not.toContain("is-dimmed");
    expect(second).toContain("is-prerequisite");
    expect(second).not.toContain("is-unlock");
    expect(second).toContain("is-missing");
    expect(attribute(renderedEdgeByIndex(markup, 1), "data-relationship")).toBe(
      "prerequisite",
    );
    expect(selectedOutside).not.toContain("is-selected");
    expect(selectedOutside).toContain("is-dimmed");
    expect(outsideLeaf).not.toContain("is-selected");
    expect(outsideLeaf).toContain("is-dimmed");
  });

  test("keeps the direct selected-topic edge visible when the ancestor map excludes it", () => {
    const value = course(
      [
        topic("root", 1, "Root"),
        topic("branch", 2, "Branch", ["root"]),
        topic("leaf", 3, "Leaf", ["branch"]),
      ],
      [edge("root", "branch"), edge("branch", "leaf")],
    );
    const markup = renderDag(value, {
      selectedTopic: "leaf",
      chainOnly: true,
      chain: { root: 1, branch: 0 },
    });

    const contextEdge = classTokens(renderedEdgeByIndex(markup, 0));
    expect(contextEdge).not.toContain("is-dimmed");
    expect(contextEdge).not.toContain("is-selected");
    expect(contextEdge).not.toContain("is-prerequisite");
    expect(contextEdge).not.toContain("is-unlock");
    const selectedEdge = classTokens(renderedEdgeByIndex(markup, 1));
    expect(selectedEdge).toContain("is-selected");
    expect(selectedEdge).not.toContain("is-dimmed");
    expect(selectedEdge).toContain("is-prerequisite");
    expect(selectedEdge).not.toContain("is-unlock");
  });

  test("keeps the chain pill inside the graph viewport", () => {
    const markup = renderDag(chainCourse(), { chainOnly: true });
    const viewportStart = markup.indexOf('class="gf-dag-viewport"');
    const modeStart = markup.indexOf('class="gf-dag-mode"');
    const svgStart = markup.indexOf('class="gf-dag"');

    expect(viewportStart).toBeGreaterThanOrEqual(0);
    expect(modeStart).toBeGreaterThan(viewportStart);
    expect(svgStart).toBeGreaterThan(modeStart);
    expect(markup).toContain("Earlier topics");
    expect(renderDag(chainCourse())).not.toContain("gf-dag-toolbar");
  });

  test("renders an empty course without invalid geometry", () => {
    const markup = renderDag(course([], []));

    expect(markup).toContain('role="group" aria-label="Topic prerequisite graph"');
    expect(markup).toContain("100%");
    expect(renderedEdgeTags(markup)).toHaveLength(0);
    expect(markup).not.toContain("gf-dag-relationship");
    expect(markup).not.toContain("NaN");
    expect(markup).not.toContain("Infinity");
  });
});

describe("DagView runtime", () => {
  test("stays hidden with an error when font readiness is unavailable", async () => {
    const value = chainCourse();
    const runtime = await createRuntimeDom();
    let canvasCalls = 0;
    runtime.mockProperty(runtime.window.document, "fonts", undefined);
    runtime.mockProperty(
      runtime.window.HTMLCanvasElement.prototype,
      "getContext",
      () => {
        canvasCalls += 1;
        throw new Error("Canvas should not be used without font readiness");
      },
    );
    const viewportResize = mockViewportResize(runtime);

    try {
      await runtime.render(
        <DagView
          course={value}
          view={viewFor(value, {})}
          statuses={{}}
          selectedTopic="covered"
          chainOnly={false}
          onSelectTopic={() => {}}
        />,
      );
      const viewport = runtime.query<HTMLElement>(".gf-dag-viewport");
      const svg = runtime.query<SVGSVGElement>(".gf-dag");
      expect(viewport.getAttribute("aria-busy")).toBe("false");
      expect(viewport.querySelector(".gf-dag-error")?.textContent).toBe(
        "The graph cannot measure text in this browser.",
      );
      expect(svg.classList.contains("is-ready")).toBe(false);
      expect(svg.getAttribute("aria-hidden")).toBe("true");

      await viewportResize.resize(360, 300);

      expect(canvasCalls).toBe(0);
      expect(viewport.querySelector(".gf-dag-error")).not.toBeNull();
      expect(svg.classList.contains("is-ready")).toBe(false);
    } finally {
      await runtime.cleanup();
    }

    expect(viewportResize.disconnected).toBe(true);
  });

  test("stays hidden with an error when canvas measurement is unavailable", async () => {
    const value = chainCourse();
    const fontsReady = Promise.resolve([]);
    const runtime = await createRuntimeDom();
    runtime.mockProperty(runtime.window.document, "fonts", {
      ready: fontsReady,
    });
    runtime.mockProperty(
      runtime.window.HTMLCanvasElement.prototype,
      "getContext",
      () => null,
    );
    const viewportResize = mockViewportResize(runtime);

    try {
      await runtime.render(
        <DagView
          course={value}
          view={viewFor(value, {})}
          statuses={{}}
          selectedTopic="covered"
          chainOnly={false}
          onSelectTopic={() => {}}
        />,
      );
      await act(async () => {
        await fontsReady;
      });
      const viewport = runtime.query<HTMLElement>(".gf-dag-viewport");
      const svg = runtime.query<SVGSVGElement>(".gf-dag");
      expect(viewport.getAttribute("aria-busy")).toBe("false");
      expect(viewport.querySelector(".gf-dag-error")?.textContent).toBe(
        "The graph cannot measure text in this browser.",
      );
      expect(svg.classList.contains("is-ready")).toBe(false);
    } finally {
      await runtime.cleanup();
    }

    expect(viewportResize.disconnected).toBe(true);
  });

  test("reconciles parallel edge keys without duplicate-key warnings", async () => {
    const value = course(
      [topic("root", 1, "Root"), topic("leaf", 2, "Leaf", ["root"])],
      [edge("root", "leaf", "Audited"), edge("root", "leaf", "Not Audited")],
    );
    const layout = layoutNetwork(value.topics, value.edges);
    const runtime = await createRuntimeDom();
    const errors = runtime.captureConsoleErrors();

    try {
      await runtime.render(
        <DagView
          course={value}
          view={viewFor(value, {})}
          statuses={{}}
          selectedTopic="root"
          chainOnly={false}
          onSelectTopic={() => {}}
        />,
      );

      const edges = Array.from(runtime.container.querySelectorAll(".gf-dag-edge"));
      expect(edges).toHaveLength(2);
      expect(edges.map((item) => item.getAttribute("data-edge-index"))).toEqual([
        "0",
        "1",
      ]);
      expect(layout.edges.map((item) => item.id)).toEqual([
        JSON.stringify(["root", "leaf", 0]),
        JSON.stringify(["root", "leaf", 1]),
      ]);
      expect(new Set(layout.edges.map((item) => item.id)).size).toBe(2);
      expect(errors.join("\n")).not.toMatch(/same key|unique key/i);
    } finally {
      await runtime.cleanup();
    }
  });

  test("previews relationship directions on hover and focus without changing selection", async () => {
    const value = relationshipCourse();
    const runtime = await createRuntimeDom();
    const relationships = () =>
      Object.fromEntries(
        Array.from(runtime.container.querySelectorAll(".gf-dag-edge"), (edge) => [
          edge.getAttribute("data-edge-index"),
          edge.getAttribute("data-relationship"),
        ]),
      );
    const selectedRelationships = {
      "0": "unlock",
      "1": null,
      "2": null,
      "3": "unlock",
    };
    const previewRelationships = {
      "0": "prerequisite",
      "1": "unlock",
      "2": "unlock",
      "3": null,
    };

    try {
      await runtime.render(
        <DagView
          course={value}
          view={viewFor(value, {})}
          statuses={{}}
          selectedTopic="root"
          chainOnly={false}
          onSelectTopic={() => {}}
        />,
      );
      const svg = runtime.query<SVGSVGElement>(".gf-dag");
      const root = runtime.query<SVGGElement>('[data-topic-id="root"]');
      const branch = runtime.query<SVGGElement>('[data-topic-id="branch"]');
      const left = runtime.query<SVGGElement>('[data-topic-id="left"]');
      const right = runtime.query<SVGGElement>('[data-topic-id="right"]');
      const outside = runtime.query<SVGGElement>('[data-topic-id="outside"]');
      expect(relationships()).toEqual(selectedRelationships);
      expect(root.classList.contains("is-dimmed")).toBe(false);
      expect(branch.classList.contains("is-dimmed")).toBe(false);
      expect(outside.classList.contains("is-dimmed")).toBe(false);
      expect(left.classList.contains("is-dimmed")).toBe(true);
      expect(right.classList.contains("is-dimmed")).toBe(true);

      await act(async () => {
        branch.dispatchEvent(
          new runtime.window.MouseEvent("mouseover", { bubbles: true }),
        );
      });
      expect(relationships()).toEqual(previewRelationships);
      expect(root.classList.contains("is-selected")).toBe(true);
      expect(branch.classList.contains("is-selected")).toBe(false);
      expect(branch.classList.contains("is-dimmed")).toBe(false);
      expect(
        runtime.query('[data-topic-id="outside"]').classList.contains("is-dimmed"),
      ).toBe(true);

      await act(async () => {
        branch.dispatchEvent(
          new runtime.window.MouseEvent("mouseout", { bubbles: true }),
        );
      });
      expect(relationships()).toEqual(selectedRelationships);
      expect(root.classList.contains("is-dimmed")).toBe(false);
      expect(branch.classList.contains("is-dimmed")).toBe(false);
      expect(outside.classList.contains("is-dimmed")).toBe(false);
      expect(left.classList.contains("is-dimmed")).toBe(true);
      expect(right.classList.contains("is-dimmed")).toBe(true);

      await act(async () => {
        branch.focus();
      });
      expect(relationships()).toEqual(previewRelationships);
      expect(root.classList.contains("is-selected")).toBe(true);
      expect(branch.classList.contains("is-selected")).toBe(false);

      await act(async () => {
        branch.blur();
      });
      expect(relationships()).toEqual(selectedRelationships);
      expect(root.classList.contains("is-dimmed")).toBe(false);
      expect(branch.classList.contains("is-dimmed")).toBe(false);
      expect(outside.classList.contains("is-dimmed")).toBe(false);
      expect(left.classList.contains("is-dimmed")).toBe(true);
      expect(right.classList.contains("is-dimmed")).toBe(true);

      await act(async () => {
        svg.dispatchEvent(new runtime.window.MouseEvent("click", { bubbles: true }));
      });
      expect(root.classList.contains("is-selected")).toBe(true);
      expect(left.classList.contains("is-dimmed")).toBe(false);
      expect(right.classList.contains("is-dimmed")).toBe(false);
      expect(outside.classList.contains("is-dimmed")).toBe(false);

      await act(async () => {
        root.dispatchEvent(new runtime.window.MouseEvent("click", { bubbles: true }));
      });
      expect(root.classList.contains("is-selected")).toBe(true);
      expect(left.classList.contains("is-dimmed")).toBe(true);
      expect(right.classList.contains("is-dimmed")).toBe(true);
      expect(outside.classList.contains("is-dimmed")).toBe(false);
    } finally {
      await runtime.cleanup();
    }
  });

  test("prefers keyboard focus over a stationary pointer and keeps the selected node visible", async () => {
    const value = relationshipCourse();
    const runtime = await createRuntimeDom();
    const relationships = () =>
      Object.fromEntries(
        Array.from(runtime.container.querySelectorAll(".gf-dag-edge"), (edge) => [
          edge.getAttribute("data-edge-index"),
          edge.getAttribute("data-relationship"),
        ]),
      );

    try {
      await runtime.render(
        <DagView
          course={value}
          view={viewFor(value, {})}
          statuses={{}}
          selectedTopic="root"
          chainOnly={false}
          onSelectTopic={() => {}}
        />,
      );
      const root = runtime.query<SVGGElement>('[data-topic-id="root"]');
      const left = runtime.query<SVGGElement>('[data-topic-id="left"]');
      const outside = runtime.query<SVGGElement>('[data-topic-id="outside"]');

      await act(async () => {
        left.dispatchEvent(
          new runtime.window.MouseEvent("mouseover", { bubbles: true }),
        );
      });
      expect(root.classList.contains("is-selected")).toBe(true);
      expect(root.classList.contains("is-dimmed")).toBe(false);
      expect(left.classList.contains("is-dimmed")).toBe(false);
      expect(
        runtime
          .query('.gf-dag-edge[data-edge-index="0"]')
          .classList.contains("is-dimmed"),
      ).toBe(true);

      await act(async () => {
        outside.focus();
      });
      expect(relationships()).toEqual({
        "0": null,
        "1": null,
        "2": null,
        "3": "prerequisite",
      });
      expect(root.classList.contains("is-dimmed")).toBe(false);
      expect(outside.classList.contains("is-dimmed")).toBe(false);
      expect(left.classList.contains("is-dimmed")).toBe(true);

      await act(async () => {
        outside.blur();
      });
      expect(relationships()).toEqual({
        "0": "unlock",
        "1": null,
        "2": null,
        "3": "unlock",
      });
    } finally {
      await runtime.cleanup();
    }
  });

  test("does not recenter a clipped node on pointer focus and still selects it", async () => {
    const value = chainCourse();
    const runtime = await createRuntimeDom();
    const viewportResize = mockViewportResize(runtime);
    const selected: string[] = [];

    try {
      await runtime.render(
        <DagView
          course={value}
          view={viewFor(value, {})}
          statuses={{}}
          selectedTopic="missing"
          chainOnly={false}
          onSelectTopic={(id) => selected.push(id)}
        />,
      );
      await viewportResize.resize(320, 300);
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 180));
      });
      const root = runtime.query<SVGGElement>('[data-topic-id="root"]');
      const display = runtime.query<SVGGElement>(
        '[data-topic-id="root"] .gf-dag-node-display',
      );
      runtime.mockProperty(
        display,
        "getBBox",
        () => new runtime.window.DOMRect(-900, -900, 40, 20),
      );
      const matches = root.matches.bind(root);
      runtime.mockProperty(root, "matches", (selector: string) =>
        selector === ":focus-visible" ? false : matches(selector),
      );
      const before = runtimeGraphFrame(runtime.container);

      await act(async () => {
        root.focus();
      });
      expect(runtime.window.document.activeElement).toBe(root);
      expectRuntimeFrame(runtimeGraphFrame(runtime.container), before);

      await act(async () => {
        root.dispatchEvent(new runtime.window.MouseEvent("click", { bubbles: true }));
      });
      expect(selected).toEqual(["root"]);
    } finally {
      await runtime.cleanup();
    }

    expect(viewportResize.disconnected).toBe(true);
  });

  test("recenters a clipped node on keyboard focus", async () => {
    const value = chainCourse();
    const runtime = await createRuntimeDom();
    const viewportResize = mockViewportResize(runtime);

    try {
      await runtime.render(
        <DagView
          course={value}
          view={viewFor(value, {})}
          statuses={{}}
          selectedTopic="missing"
          chainOnly={false}
          onSelectTopic={() => {}}
        />,
      );
      await viewportResize.resize(320, 300);
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 180));
      });
      const root = runtime.query<SVGGElement>('[data-topic-id="root"]');
      const display = runtime.query<SVGGElement>(
        '[data-topic-id="root"] .gf-dag-node-display',
      );
      runtime.mockProperty(
        display,
        "getBBox",
        () => new runtime.window.DOMRect(-900, -900, 40, 20),
      );
      const before = runtimeGraphFrame(runtime.container);

      await act(async () => {
        root.focus();
      });
      expect(runtime.window.document.activeElement).toBe(root);
      const after = runtimeGraphFrame(runtime.container);

      expect(after.scale).toBeCloseTo(before.scale);
      expect(
        Math.abs(after.offset.x - before.offset.x) +
          Math.abs(after.offset.y - before.offset.y),
      ).toBeGreaterThan(1);
    } finally {
      await runtime.cleanup();
    }

    expect(viewportResize.disconnected).toBe(true);
  });

  test("keeps the chain pill inside the viewport rectangle", async () => {
    const value = chainCourse();
    const runtime = await createRuntimeDom();

    try {
      await runtime.render(
        <DagView
          course={value}
          view={viewFor(value, {})}
          statuses={{}}
          selectedTopic="root"
          chainOnly
          onSelectTopic={() => {}}
        />,
      );
      const viewport = runtime.query<HTMLElement>(".gf-dag-viewport");
      const toolbar = runtime.query<HTMLElement>(".gf-dag-toolbar");
      const mode = runtime.query<HTMLElement>(".gf-dag-mode");
      const viewportRect = new runtime.window.DOMRect(10, 20, 400, 300);
      const toolbarRect = new runtime.window.DOMRect(300, 32, 98, 20);
      runtime.mockProperty(viewport, "getBoundingClientRect", () => viewportRect);
      runtime.mockProperty(toolbar, "getBoundingClientRect", () => toolbarRect);

      expect(viewport.contains(toolbar)).toBe(true);
      expect(toolbar.contains(mode)).toBe(true);
      const bounds = viewport.getBoundingClientRect();
      const pill = toolbar.getBoundingClientRect();
      expect(pill.left).toBeGreaterThanOrEqual(bounds.left);
      expect(pill.top).toBeGreaterThanOrEqual(bounds.top);
      expect(pill.right).toBeLessThanOrEqual(bounds.right);
      expect(pill.bottom).toBeLessThanOrEqual(bounds.bottom);
    } finally {
      await runtime.cleanup();
    }
  });

  test("keeps the full chain visible while a node is focused", async () => {
    const value = course(
      [
        topic("root", 1, "Root"),
        topic("branch", 2, "Branch", ["root"]),
        topic("leaf", 3, "Leaf", ["branch"]),
        topic("outside", 4, "Outside", ["root"]),
      ],
      [edge("root", "branch"), edge("branch", "leaf"), edge("root", "outside")],
    );
    const runtime = await createRuntimeDom();

    try {
      await runtime.render(
        <DagView
          course={value}
          view={viewFor(value, {}, { root: 1, branch: 0 })}
          statuses={{}}
          selectedTopic="leaf"
          chainOnly
          onSelectTopic={() => {}}
        />,
      );
      const leaf = runtime.query<SVGGElement>('[data-topic-id="leaf"]');
      await act(async () => {
        leaf.focus();
        leaf.dispatchEvent(
          new runtime.window.MouseEvent("mouseover", { bubbles: true }),
        );
      });

      for (const id of ["root", "branch", "leaf"]) {
        expect(
          runtime.query(`[data-topic-id="${id}"]`).classList.contains("is-dimmed"),
        ).toBe(false);
      }
      expect(
        runtime.query('[data-topic-id="outside"]').classList.contains("is-dimmed"),
      ).toBe(true);
      const edges = Array.from(runtime.container.querySelectorAll(".gf-dag-edge"));
      expect(
        Object.fromEntries(
          edges.map((edge) => [
            edge.getAttribute("data-edge-index"),
            edge.classList.contains("is-dimmed"),
          ]),
        ),
      ).toEqual({ "0": false, "1": false, "2": true });

      const root = runtime.query<SVGGElement>('[data-topic-id="root"]');
      await act(async () => {
        root.dispatchEvent(
          new runtime.window.MouseEvent("mouseover", { bubbles: true }),
        );
      });
      const edgeClasses = Object.fromEntries(
        edges.map((edge) => [
          edge.getAttribute("data-edge-index"),
          edge.getAttribute("class") ?? "",
        ]),
      );
      expect(edgeClasses["0"]).not.toContain("is-selected");
      expect(edgeClasses["0"]).not.toContain("is-prerequisite");
      expect(edgeClasses["1"]).toContain("is-selected");
      expect(edgeClasses["1"]).toContain("is-prerequisite");
      expect(edgeClasses["1"]).not.toContain("is-unlock");
    } finally {
      await runtime.cleanup();
    }
  });

  test("waits for measurement, focuses the selected node, and applies graph interactions", async () => {
    const value = course(
      [
        topic("root", 1, "Root"),
        topic("internal", 2, "Internal", ["root"]),
        topic("leaf", 3, "Leaf", ["internal"]),
      ],
      [edge("root", "internal"), edge("internal", "leaf")],
    );
    const textWidths: Record<string, number> = {
      Root: 24,
      Internal: 68,
      Leaf: 4,
    };
    const measureText = (text: string) => {
      const width = textWidths[text];
      if (width === undefined) {
        throw new Error(`Unexpected text measurement: ${text}`);
      }
      return width;
    };
    const measuredText: string[] = [];
    const canvasContext = {
      font: "",
      measureText(text: string) {
        measuredText.push(text);
        return { width: measureText(text) };
      },
    };
    let resolveFonts!: (fonts: unknown) => void;
    const fontsReady = new Promise((resolve) => {
      resolveFonts = resolve;
    });
    const runtime = await createRuntimeDom();
    runtime.mockProperty(runtime.window.document, "fonts", {
      ready: fontsReady,
    });
    runtime.mockProperty(
      runtime.window.HTMLCanvasElement.prototype,
      "getContext",
      () => canvasContext,
    );
    const viewportResize = mockViewportResize(runtime);
    const resize = viewportResize.resize;

    const unmeasuredLayout = layoutNetwork(value.topics, value.edges);
    const measuredLayout = layoutNetwork(value.topics, value.edges, {
      measureText,
    });
    const unmeasuredLeaf = unmeasuredLayout.nodes.find((node) => node.id === "leaf");
    const measuredLeaf = measuredLayout.nodes.find((node) => node.id === "leaf");
    if (!unmeasuredLeaf || !measuredLeaf) {
      throw new Error("Missing geometry probe leaf");
    }

    try {
      await runtime.render(
        <DagView
          course={value}
          view={viewFor(value, {})}
          statuses={{}}
          selectedTopic="leaf"
          chainOnly={false}
          onSelectTopic={() => {}}
        />,
      );
      const viewport = runtime.query<HTMLElement>(".gf-dag-viewport");
      const svg = runtime.query<SVGSVGElement>(".gf-dag");
      const relationship = runtime.query<HTMLElement>(".gf-dag-relationship");
      const relationshipInset = 64;
      runtime.mockProperty(
        relationship,
        "getBoundingClientRect",
        () => new runtime.window.DOMRect(0, 0, 360, 40),
      );
      await resize(360, 300);

      const rootCore = runtime.query<SVGCircleElement>(
        '[data-topic-id="root"] .gf-dag-node-core',
      );
      expect(relationship.getAttribute("aria-label")).toBe("Prerequisites. Unlocks.");
      expect(relationship.querySelector("strong")).toBeNull();
      expect(relationship.textContent).toBe("PrerequisitesUnlocks");
      const requires = relationship.querySelector(".gf-dag-relationship-requires");
      const unlocks = relationship.querySelector(".gf-dag-relationship-unlocks");
      expect(requires).not.toBeNull();
      expect(unlocks).not.toBeNull();
      expect(
        requires?.firstElementChild?.classList.contains("gf-dag-relationship-line"),
      ).toBe(true);
      expect(
        unlocks?.firstElementChild?.classList.contains("gf-dag-relationship-line"),
      ).toBe(true);
      expect(unlocks?.firstElementChild?.classList.contains("is-unlock")).toBe(true);
      expect(viewportResize.observed).toEqual([viewport]);
      expect(measuredText).toHaveLength(0);
      expect(Number(rootCore.getAttribute("cx"))).toBeCloseTo(
        unmeasuredLayout.nodes[0].x,
      );
      expect(viewport.getAttribute("aria-busy")).toBe("true");
      expect(svg.getAttribute("aria-hidden")).toBe("true");
      expect(svg.classList.contains("is-ready")).toBe(false);
      expect(runtime.query(".gf-dag-loading")).not.toBeNull();
      for (const control of runtime.container.querySelectorAll(
        ".gf-dag-controls md-icon-button",
      )) {
        expect(control.hasAttribute("disabled")).toBe(true);
      }

      await act(async () => {
        resolveFonts([]);
        await fontsReady;
        await new Promise((resolve) => setTimeout(resolve, 0));
      });

      expect(canvasContext.font).toBe('400 11px "Adwaita Sans", system-ui, sans-serif');
      expect([...new Set(measuredText)]).toEqual(["Root", "Internal", "Leaf"]);
      expect(Number(rootCore.getAttribute("cx"))).toBeCloseTo(
        measuredLayout.nodes[0].x,
      );
      const leafCore = runtime.query<SVGCircleElement>(
        '[data-topic-id="leaf"] .gf-dag-node-core',
      );
      expect(Number(leafCore.getAttribute("cx"))).toBeCloseTo(measuredLeaf.x);
      expect(measuredLeaf.x).toBeGreaterThan(unmeasuredLeaf.x);
      const initialFocus = focusGraphFrame({
        x: measuredLeaf.x,
        y: measuredLeaf.y,
        viewportWidth: 360,
        viewportHeight: 300,
        topInset: relationshipInset,
      });
      const initialFrame = {
        scale: initialFocus.scale,
        offset: clampGraphOffset({
          x: initialFocus.offset.x,
          y: initialFocus.offset.y,
          width: measuredLayout.width,
          height: measuredLayout.height,
          scale: initialFocus.scale,
          viewportWidth: 360,
          viewportHeight: 300,
          topInset: relationshipInset,
        }),
      };
      expectRuntimeFrame(runtimeGraphFrame(runtime.container), initialFrame);
      expect(viewport.getAttribute("aria-busy")).toBe("false");
      expect(svg.getAttribute("aria-hidden")).toBe("false");
      expect(svg.classList.contains("is-ready")).toBe(true);
      expect(runtime.container.querySelector(".gf-dag-loading")).toBeNull();
      for (const control of runtime.container.querySelectorAll(
        ".gf-dag-controls md-icon-button",
      )) {
        expect(control.hasAttribute("disabled")).toBe(false);
      }
      const rootNode = runtime.query<SVGGElement>('[data-topic-id="root"]');
      const internalNode = runtime.query<SVGGElement>('[data-topic-id="internal"]');
      const leafNode = runtime.query<SVGGElement>('[data-topic-id="leaf"]');
      expect(rootNode.classList.contains("is-dimmed")).toBe(true);
      expect(internalNode.classList.contains("is-dimmed")).toBe(false);
      expect(leafNode.classList.contains("is-dimmed")).toBe(false);

      await act(async () => {
        svg.dispatchEvent(
          new runtime.window.PointerEvent("pointerdown", {
            bubbles: true,
            button: 0,
            pointerId: 7,
            clientX: 100,
            clientY: 100,
          }),
        );
      });
      expect(viewport.classList.contains("is-panning")).toBe(true);
      expect(svg.hasPointerCapture(7)).toBe(true);

      await act(async () => {
        svg.dispatchEvent(
          new runtime.window.PointerEvent("pointermove", {
            bubbles: true,
            pointerId: 7,
            clientX: 60,
            clientY: 120,
          }),
        );
      });
      const pannedFrame = runtimeGraphFrame(runtime.container);
      const expectedPannedOffset = clampGraphOffset({
        x: initialFrame.offset.x - 40,
        y: initialFrame.offset.y,
        width: measuredLayout.width,
        height: measuredLayout.height,
        scale: initialFrame.scale,
        viewportWidth: 360,
        viewportHeight: 300,
        topInset: relationshipInset,
      });
      expect(pannedFrame.offset.x).toBeCloseTo(expectedPannedOffset.x);
      expect(pannedFrame.offset.y).toBeCloseTo(expectedPannedOffset.y);

      await act(async () => {
        svg.dispatchEvent(
          new runtime.window.PointerEvent("pointerup", {
            bubbles: true,
            pointerId: 7,
          }),
        );
      });
      expect(viewport.classList.contains("is-panning")).toBe(false);
      expect(svg.hasPointerCapture(7)).toBe(false);
      expect(rootNode.classList.contains("is-dimmed")).toBe(true);
      expect(internalNode.classList.contains("is-dimmed")).toBe(false);
      expect(leafNode.classList.contains("is-dimmed")).toBe(false);

      const fitControl = runtime.query<HTMLElement>(".gf-dag-fit-control");
      await act(async () => {
        fitControl.click();
      });
      const fittedFrame = fitGraphFrame({
        width: measuredLayout.width,
        height: measuredLayout.height,
        viewportWidth: 360,
        viewportHeight: 300,
        topInset: relationshipInset,
      });
      expectRuntimeFrame(runtimeGraphFrame(runtime.container), fittedFrame);

      const zoomIn = runtime.query<HTMLElement>('md-icon-button[aria-label="Zoom in"]');
      for (let index = 0; index < 2; index += 1) {
        await act(async () => {
          zoomIn.click();
        });
      }
      const zoomedFrame = runtimeGraphFrame(runtime.container);
      expect(zoomedFrame.scale).toBeCloseTo(fittedFrame.scale * 1.25 * 1.25);
      const zoomValue = runtime.query<HTMLElement>(".gf-dag-zoom-value");
      expect(zoomValue.getAttribute("role")).toBe("status");
      expect(zoomValue.getAttribute("aria-live")).toBe("polite");
      expect(zoomValue.textContent).toBe(`${Math.round(zoomedFrame.scale * 100)}%`);

      const rootDisplay = runtime.query<SVGGElement>(
        '[data-topic-id="root"] .gf-dag-node-display',
      );
      let bboxCalls = 0;
      runtime.mockProperty(rootDisplay, "getBBox", () => {
        bboxCalls += 1;
        return new runtime.window.DOMRect(600, 600, 40, 20);
      });
      await runtime.render(
        <DagView
          course={value}
          view={viewFor(value, {})}
          statuses={{}}
          selectedTopic="root"
          chainOnly={false}
          onSelectTopic={() => {}}
        />,
      );

      expect(bboxCalls).toBe(1);
      const margin = 3 / zoomedFrame.scale;
      const recentered = recenterGraphOffset(
        {
          left: 600 - margin,
          right: 640 + margin,
          top: 600 - margin,
          bottom: 620 + margin,
        },
        zoomedFrame.scale,
        zoomedFrame.offset,
        360,
        300,
        relationshipInset,
        32,
      );
      const expectedOffset = clampGraphOffset({
        x: recentered.x,
        y: recentered.y,
        width: measuredLayout.width,
        height: measuredLayout.height,
        scale: zoomedFrame.scale,
        viewportWidth: 360,
        viewportHeight: 300,
        topInset: relationshipInset,
      });
      const recenteredFrame = runtimeGraphFrame(runtime.container);
      expect(recenteredFrame.scale).toBeCloseTo(zoomedFrame.scale);
      expect(recenteredFrame.offset.x).toBeCloseTo(expectedOffset.x);
      expect(recenteredFrame.offset.y).toBeCloseTo(expectedOffset.y);

      await resize(320, 240);
      expectRuntimeFrame(runtimeGraphFrame(runtime.container), recenteredFrame);
      await act(async () => {
        fitControl.click();
      });
      expectRuntimeFrame(
        runtimeGraphFrame(runtime.container),
        fitGraphFrame({
          width: measuredLayout.width,
          height: measuredLayout.height,
          viewportWidth: 320,
          viewportHeight: 240,
          topInset: relationshipInset,
        }),
      );
    } finally {
      await runtime.cleanup();
    }

    expect(viewportResize.disconnected).toBe(true);
  });

  test("recenters a tall graph within the bottom control inset", async () => {
    const leafCount = 12;
    const value = course(
      [
        topic("root", 1, "Root"),
        ...Array.from({ length: leafCount }, (_, index) =>
          topic(`leaf-${index}`, index + 2, `Leaf ${index}`, ["root"]),
        ),
      ],
      Array.from({ length: leafCount }, (_, index) => edge("root", `leaf-${index}`)),
    );
    const layout = layoutNetwork(value.topics, value.edges);
    const runtime = await createRuntimeDom();
    const viewportResize = mockViewportResize(runtime);

    try {
      await runtime.render(
        <DagView
          course={value}
          view={viewFor(value, {})}
          statuses={{}}
          selectedTopic="root"
          chainOnly={false}
          onSelectTopic={() => {}}
        />,
      );
      await viewportResize.resize(360, 300);

      const root = layout.nodes.find((node) => node.id === "root");
      if (!root) throw new Error("Missing root geometry");
      const initialFocus = focusGraphFrame({
        x: root.x,
        y: root.y,
        viewportWidth: 360,
        viewportHeight: 300,
      });
      const initialFrame = {
        scale: initialFocus.scale,
        offset: clampGraphOffset({
          x: initialFocus.offset.x,
          y: initialFocus.offset.y,
          width: layout.width,
          height: layout.height,
          scale: initialFocus.scale,
          viewportWidth: 360,
          viewportHeight: 300,
        }),
      };
      expectRuntimeFrame(runtimeGraphFrame(runtime.container), initialFrame);
      expect(initialFrame.scale).toBe(1);

      await act(async () => {
        runtime.query<HTMLElement>('md-icon-button[aria-label="Fit graph"]').click();
      });

      const svg = runtime.query<SVGSVGElement>(".gf-dag");
      const zoomIn = runtime.query<HTMLElement>('md-icon-button[aria-label="Zoom in"]');
      for (let index = 0; index < 3; index += 1) {
        await act(async () => {
          zoomIn.click();
        });
      }
      await act(async () => {
        svg.dispatchEvent(
          new runtime.window.PointerEvent("pointerdown", {
            bubbles: true,
            button: 0,
            pointerId: 9,
            clientX: 100,
            clientY: 100,
          }),
        );
        svg.dispatchEvent(
          new runtime.window.PointerEvent("pointermove", {
            bubbles: true,
            pointerId: 9,
            clientX: 100,
            clientY: 300,
          }),
        );
        svg.dispatchEvent(
          new runtime.window.PointerEvent("pointerup", {
            bubbles: true,
            pointerId: 9,
          }),
        );
      });
      const pannedFrame = runtimeGraphFrame(runtime.container);
      expect(pannedFrame.offset.y).toBe(24);

      const leafDisplay = runtime.query<SVGGElement>(
        '[data-topic-id="leaf-8"] .gf-dag-node-display',
      );
      let bboxCalls = 0;
      runtime.mockProperty(leafDisplay, "getBBox", () => {
        bboxCalls += 1;
        return new runtime.window.DOMRect(600, 348, 40, 20);
      });
      await runtime.render(
        <DagView
          course={value}
          view={viewFor(value, {})}
          statuses={{}}
          selectedTopic="leaf-8"
          chainOnly={false}
          onSelectTopic={() => {}}
        />,
      );

      expect(bboxCalls).toBe(1);
      const margin = 3 / pannedFrame.scale;
      const recentered = recenterGraphOffset(
        {
          left: 600 - margin,
          right: 640 + margin,
          top: 348 - margin,
          bottom: 368 + margin,
        },
        pannedFrame.scale,
        pannedFrame.offset,
        360,
        300,
        0,
        32,
      );
      const bottomClamp = 300 - layout.height * pannedFrame.scale - 56;
      expect(recentered.y).toBeGreaterThan(bottomClamp);
      expect(recentered.y).toBeLessThan(24);
      expect(recentered.y).not.toBeCloseTo(300 / 2 - 358 * pannedFrame.scale);
      const expectedOffset = clampGraphOffset({
        x: recentered.x,
        y: recentered.y,
        width: layout.width,
        height: layout.height,
        scale: pannedFrame.scale,
        viewportWidth: 360,
        viewportHeight: 300,
      });
      const recenteredFrame = runtimeGraphFrame(runtime.container);
      expect(recenteredFrame.scale).toBeCloseTo(pannedFrame.scale);
      expect(recenteredFrame.offset.x).toBeCloseTo(expectedOffset.x);
      expect(recenteredFrame.offset.y).toBeCloseTo(expectedOffset.y);
      expect(recenteredFrame.offset.y).toBeCloseTo(recentered.y);
    } finally {
      await runtime.cleanup();
    }

    expect(viewportResize.disconnected).toBe(true);
  });

  test("supports pinch, double-tap, and two-pointer gesture arbitration", async () => {
    const value = chainCourse();
    const layout = layoutNetwork(value.topics, value.edges);
    const runtime = await createRuntimeDom();
    const viewportResize = mockViewportResize(runtime);
    const selected: string[] = [];

    try {
      await runtime.render(
        <DagView
          course={value}
          view={viewFor(value, {})}
          statuses={{}}
          selectedTopic="root"
          chainOnly={false}
          onSelectTopic={(id) => selected.push(id)}
        />,
      );
      await viewportResize.resize(360, 300);

      const svg = runtime.query<SVGSVGElement>(".gf-dag");
      runtime.mockProperty(
        svg,
        "getBoundingClientRect",
        () => new runtime.window.DOMRect(0, 0, 360, 300),
      );
      const press = (
        type: "pointerdown" | "pointermove" | "pointerup",
        pointerId: number,
        clientX: number,
        clientY: number,
      ) => {
        svg.dispatchEvent(
          new runtime.window.PointerEvent(type, {
            bubbles: true,
            button: 0,
            pointerId,
            pointerType: "touch",
            clientX,
            clientY,
          }),
        );
      };

      await act(async () => {
        runtime.query<HTMLElement>(".gf-dag-fit-control").click();
      });
      const fitted = runtimeGraphFrame(runtime.container);

      await act(async () => {
        press("pointerdown", 1, 140, 150);
        press("pointerdown", 2, 220, 150);
        press("pointermove", 1, 120, 150);
        press("pointermove", 2, 240, 150);
      });

      const pinched = runtimeGraphFrame(runtime.container);
      const pinchScale = Math.min(2.5, fitted.scale * 1.5);
      const pinchRatio = pinchScale / fitted.scale;
      const expectedPinch = clampGraphOffset({
        x: 180 - (180 - fitted.offset.x) * pinchRatio,
        y: 150 - (150 - fitted.offset.y) * pinchRatio,
        width: layout.width,
        height: layout.height,
        scale: pinchScale,
        viewportWidth: 360,
        viewportHeight: 300,
      });
      expect(pinched.scale).toBeCloseTo(pinchScale);
      expect(pinched.offset.x).toBeCloseTo(expectedPinch.x);
      expect(pinched.offset.y).toBeCloseTo(expectedPinch.y);

      await act(async () => {
        press("pointerup", 1, 120, 150);
        press("pointerup", 2, 240, 150);
      });
      expect(selected).toEqual([]);

      await act(async () => {
        runtime.query<HTMLElement>(".gf-dag-fit-control").click();
      });
      const beforeDoubleTap = runtimeGraphFrame(runtime.container);
      const tap = async () => {
        await act(async () => {
          press("pointerdown", 3, 180, 150);
          press("pointerup", 3, 180, 150);
        });
      };
      await tap();
      await tap();

      const doubleTapped = runtimeGraphFrame(runtime.container);
      expect(doubleTapped.scale).toBeCloseTo(Math.min(2.5, beforeDoubleTap.scale * 2));
      expect(selected).toEqual([]);
    } finally {
      await runtime.cleanup();
    }

    expect(viewportResize.disconnected).toBe(true);
  });

  test("continues a fast pan after release with inertia", async () => {
    const value = chainCourse();
    const runtime = await createRuntimeDom();
    const viewportResize = mockViewportResize(runtime);
    const frames: FrameRequestCallback[] = [];

    runtime.mockProperty(
      globalThis,
      "requestAnimationFrame",
      (callback: FrameRequestCallback) => {
        frames.push(callback);
        return frames.length;
      },
    );
    runtime.mockProperty(globalThis, "cancelAnimationFrame", () => {});
    runtime.mockProperty(runtime.window, "matchMedia", (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }));

    try {
      await runtime.render(
        <DagView
          course={value}
          view={viewFor(value, {})}
          statuses={{}}
          selectedTopic="root"
          chainOnly={false}
          onSelectTopic={() => {}}
        />,
      );
      await viewportResize.resize(360, 300);
      const svg = runtime.query<SVGSVGElement>(".gf-dag");
      runtime.mockProperty(
        svg,
        "getBoundingClientRect",
        () => new runtime.window.DOMRect(0, 0, 360, 300),
      );

      await act(async () => {
        svg.dispatchEvent(
          new runtime.window.PointerEvent("pointerdown", {
            bubbles: true,
            button: 0,
            pointerId: 4,
            clientX: 180,
            clientY: 100,
          }),
        );
      });
      await new Promise((resolve) => setTimeout(resolve, 20));
      await act(async () => {
        svg.dispatchEvent(
          new runtime.window.PointerEvent("pointermove", {
            bubbles: true,
            pointerId: 4,
            clientX: 100,
            clientY: 100,
          }),
        );
      });
      const released = runtimeGraphFrame(runtime.container);
      await act(async () => {
        svg.dispatchEvent(
          new runtime.window.PointerEvent("pointerup", {
            bubbles: true,
            pointerId: 4,
            clientX: 100,
            clientY: 100,
          }),
        );
      });

      expect(frames.length).toBeGreaterThan(0);
      const frame = frames.shift();
      if (!frame) throw new Error("Missing inertia frame");
      await act(async () => {
        frame(performance.now() + 16);
      });
      const coasted = runtimeGraphFrame(runtime.container);
      expect(coasted.offset.x).not.toBeCloseTo(released.offset.x);
    } finally {
      await runtime.cleanup();
    }

    expect(viewportResize.disconnected).toBe(true);
  });

  test("does not capture the pointer for a node click", async () => {
    const value = chainCourse();
    const runtime = await createRuntimeDom();
    const viewportResize = mockViewportResize(runtime);
    const selected: string[] = [];

    try {
      await runtime.render(
        <DagView
          course={value}
          view={viewFor(value, {})}
          statuses={{}}
          selectedTopic="root"
          chainOnly={false}
          onSelectTopic={(id) => selected.push(id)}
        />,
      );
      await viewportResize.resize(360, 300);
      const svg = runtime.query<SVGSVGElement>(".gf-dag");
      const node = runtime.query<SVGGElement>('[data-topic-id="missing"]');
      const hit = runtime.query<SVGCircleElement>(
        '[data-topic-id="missing"] .gf-dag-node-hit',
      );

      await act(async () => {
        hit.dispatchEvent(
          new runtime.window.PointerEvent("pointerdown", {
            bubbles: true,
            button: 0,
            pointerId: 11,
            clientX: 180,
            clientY: 150,
          }),
        );
      });
      expect(svg.hasPointerCapture(11)).toBe(false);

      await act(async () => {
        hit.dispatchEvent(
          new runtime.window.PointerEvent("pointerup", {
            bubbles: true,
            button: 0,
            pointerId: 11,
            clientX: 180,
            clientY: 150,
          }),
        );
      });
      await act(async () => {
        node.dispatchEvent(new runtime.window.MouseEvent("click", { bubbles: true }));
      });

      expect(selected).toEqual(["missing"]);
    } finally {
      await runtime.cleanup();
    }

    expect(viewportResize.disconnected).toBe(true);
  });

  test("centers a clipped selected node after the viewport narrows", async () => {
    const value = chainCourse();
    const layout = layoutNetwork(value.topics, value.edges);
    const runtime = await createRuntimeDom();
    const viewportResize = mockViewportResize(runtime);

    try {
      await runtime.render(
        <DagView
          course={value}
          view={viewFor(value, {})}
          statuses={{}}
          selectedTopic="missing"
          chainOnly={false}
          onSelectTopic={() => {}}
        />,
      );
      await viewportResize.resize(600, 300);
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 180));
      });
      const wide = runtimeGraphFrame(runtime.container);

      await viewportResize.resize(320, 300);
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 180));
      });
      const centered = runtimeGraphFrame(runtime.container);
      const node = layout.nodes.find((item) => item.id === "missing");
      if (!node) throw new Error("Missing selected node geometry");
      const margin = 3 / centered.scale;
      const bounds = nodeDisplayBounds(node);
      const expanded = {
        left: bounds.left - margin,
        right: bounds.right + margin,
        top: bounds.top - margin,
        bottom: bounds.bottom + margin,
      };
      const target = recenterGraphOffset(
        expanded,
        wide.scale,
        wide.offset,
        320,
        300,
        0,
        32,
      );
      const expected = clampGraphOffset({
        x: target.x,
        y: target.y,
        width: layout.width,
        height: layout.height,
        scale: wide.scale,
        viewportWidth: 320,
        viewportHeight: 300,
      });

      expect(centered.scale).toBeCloseTo(wide.scale);
      expect(centered.offset.x).toBeCloseTo(expected.x);
      expect(centered.offset.y).toBeCloseTo(expected.y);
      expect(expanded.left * centered.scale + centered.offset.x).toBeGreaterThanOrEqual(
        23.999,
      );
      expect(expanded.right * centered.scale + centered.offset.x).toBeLessThanOrEqual(
        296.001,
      );
    } finally {
      await runtime.cleanup();
    }

    expect(viewportResize.disconnected).toBe(true);
  });
});
