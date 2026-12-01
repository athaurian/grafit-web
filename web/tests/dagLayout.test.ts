import { describe, expect, test } from "bun:test";
import calc1 from "../../data/courses/calc1.json";
import ddp1 from "../../data/courses/ddp1.json";
import dm1 from "../../data/courses/dm1.json";
import psd from "../../data/courses/psd.json";
import { polishedTopicLabel } from "../src/graph/dagLabels";
import {
  layoutNetwork,
  networkNodeLabelRect,
  nodeDisplayBounds,
  type NetworkEdge,
  type NetworkLayout,
  type NetworkNode,
  type NetworkTopic,
} from "../src/graph/dagLayout";

interface RawCourse {
  course: { name: string };
  nodes: Array<{ id: string; week: number; title: string }>;
  edges: Array<{ from: string; to: string }>;
}

const courses: Record<string, RawCourse> = {
  calc1,
  ddp1,
  dm1,
  psd,
};

function topic(id: string, week = 1, title = id): NetworkTopic {
  return { id, week, title };
}

function toInput(course: RawCourse): {
  topics: NetworkTopic[];
  edges: NetworkEdge[];
} {
  return {
    topics: course.nodes.map((node) => ({
      id: node.id,
      week: node.week,
      title: node.title,
    })),
    edges: course.edges.map((edge) => ({
      source: edge.from,
      target: edge.to,
    })),
  };
}

function layoutCourse(course: RawCourse): NetworkLayout {
  const input = toInput(course);
  return layoutNetwork(input.topics, input.edges);
}

function nodeMap(layout: NetworkLayout): Map<string, NetworkNode> {
  return new Map(layout.nodes.map((node) => [node.id, node]));
}

function depthMap(layout: NetworkLayout): Record<string, number> {
  return Object.fromEntries(
    layout.nodes.map((node) => [node.id, node.depth]),
  );
}

function parentMap(layout: NetworkLayout): Record<string, string | null> {
  return Object.fromEntries(
    layout.nodes.map((node) => [node.id, node.parentId]),
  );
}

function pathNumbers(d: string): number[] {
  return (d.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi) ?? []).map(Number);
}

function edgeGeometry(layout: NetworkLayout) {
  return layout.edges
    .map(({ index: _index, ...edge }) => edge)
    .sort(
      (first, second) =>
        first.id.localeCompare(second.id) ||
        first.occurrence - second.occurrence,
    );
}

describe("empty input", () => {
  test("returns zero geometry and metrics", () => {
    expect(layoutNetwork([], [])).toEqual({
      width: 0,
      height: 0,
      nodes: [],
      edges: [],
      segments: [],
      metrics: {
        nodeOverlaps: 0,
        labelOverlaps: 0,
        nodeCount: 0,
        edgeCount: 0,
      },
    });
  });
});

describe("layer assignment", () => {
  test("uses breadth-first layers with stable topic-order ties", () => {
    const topics = [
      topic("join", 8),
      topic("right", 7),
      topic("root", 9),
      topic("left", 6),
      topic("isolated", 1),
    ];
    const edges = [
      { source: "left", target: "join" },
      { source: "right", target: "join" },
      { source: "root", target: "left" },
      { source: "root", target: "right" },
    ];
    const layout = layoutNetwork(topics, edges);

    expect(depthMap(layout)).toEqual({
      join: 2,
      right: 1,
      root: 0,
      left: 1,
      isolated: 0,
    });
    expect(parentMap(layout)).toEqual({
      join: "right",
      right: "root",
      root: null,
      left: "root",
      isolated: null,
    });
    expect(depthMap(layoutNetwork(topics, [...edges].reverse()))).toEqual(
      depthMap(layout),
    );
    expect(parentMap(layoutNetwork(topics, [...edges].reverse()))).toEqual(
      parentMap(layout),
    );
  });

  test("uses the shortest path when a longer path also exists", () => {
    const topics = [topic("root"), topic("a"), topic("b"), topic("target")];
    const layout = layoutNetwork(topics, [
      { source: "a", target: "target" },
      { source: "root", target: "b" },
      { source: "b", target: "target" },
    ]);

    expect(depthMap(layout)).toEqual({
      root: 0,
      a: 0,
      b: 1,
      target: 1,
    });
    expect(parentMap(layout).target).toBe("a");
  });

  test("turns the first unvisited topic into a fallback root for a cycle", () => {
    const topics = [topic("a"), topic("b"), topic("c")];
    const edges = [
      { source: "a", target: "b" },
      { source: "b", target: "c" },
      { source: "c", target: "a" },
    ];
    const layout = layoutNetwork(topics, edges);

    expect(depthMap(layout)).toEqual({ a: 0, b: 1, c: 2 });
    expect(parentMap(layout)).toEqual({ a: null, b: "a", c: "b" });
  });

  test("handles multiple roots and disconnected components", () => {
    const topics = [topic("rootA"), topic("rootB"), topic("a"), topic("b")];
    const layout = layoutNetwork(topics, [
      { source: "rootA", target: "a" },
      { source: "rootB", target: "b" },
    ]);

    expect(depthMap(layout)).toEqual({
      rootA: 0,
      rootB: 0,
      a: 1,
      b: 1,
    });
    expect(parentMap(layout)).toEqual({
      rootA: null,
      rootB: null,
      a: "rootA",
      b: "rootB",
    });
  });
});

describe("label placement", () => {
  test("places only final-layer leaves on the right", () => {
    const layout = layoutNetwork(
      [
        topic("root"),
        topic("branch"),
        topic("mid"),
        topic("leaf"),
      ],
      [
        { source: "root", target: "branch" },
        { source: "branch", target: "leaf" },
        { source: "root", target: "mid" },
      ],
    );
    const nodes = nodeMap(layout);

    expect(nodes.get("root")!.labelPosition).toBe("left");
    expect(nodes.get("branch")!.labelPosition).toBe("left");
    expect(nodes.get("mid")!.labelPosition).toBe("left");
    expect(nodes.get("leaf")!.labelPosition).toBe("right");
  });

  test("keeps the DM1 applications leaf on the left", () => {
    const layout = layoutCourse(dm1);
    const nodes = nodeMap(layout);
    const applications = nodes.get(
      "dm1-w02-propositional-logic-applications",
    )!;
    const label = networkNodeLabelRect(applications)!;

    expect(applications.labelPosition).toBe("left");
    expect(label.right).toBeLessThan(applications.x);
    expect(nodeDisplayBounds(applications).left).toBe(label.left);
  });

  test("polishes labels without changing the original title", () => {
    const id = "ddp1-w02-variables";
    const title = "Variables; Data types; Number systems";
    const layout = layoutNetwork([topic(id, 2, title)], []);
    const node = layout.nodes[0];

    expect(node.topic.title).toBe(title);
    expect(node.labelText).toBe(polishedTopicLabel(id, title));
    expect(node.labelText).not.toBe(title);
  });

  test("wraps labels by measured width", () => {
    const layout = layoutNetwork(
      [topic("long", 1, "Alpha beta gamma delta epsilon")],
      [],
      {
        measureText: (value) => value.length * 6,
        labelMaximumWidth: 60,
        labelMaximumLines: 3,
      },
    );
    const node = layout.nodes[0];

    expect(node.labelLines.length).toBeGreaterThan(1);
    expect(node.labelLines.length).toBeLessThanOrEqual(3);
    for (const line of node.labelLines) {
      expect(line.length * 6).toBeLessThanOrEqual(60);
    }
  });
});

describe("column and label geometry", () => {
  test("shares one x position per layer and increases x by layer", () => {
    for (const [name, course] of Object.entries(courses)) {
      const layout = layoutCourse(course);
      const byDepth = new Map<number, number[]>();
      for (const node of layout.nodes) {
        const values = byDepth.get(node.depth) ?? [];
        values.push(node.x);
        byDepth.set(node.depth, values);
      }
      const depths = [...byDepth.keys()].sort((first, second) => first - second);
      for (const depth of depths) {
        expect(new Set(byDepth.get(depth)).size).toBe(1);
      }
      for (let index = 1; index < depths.length; index += 1) {
        expect(byDepth.get(depths[index])![0]).toBeGreaterThan(
          byDepth.get(depths[index - 1])![0],
        );
      }
      expect(name.length).toBeGreaterThan(0);
    }
  });

  test("avoids node and label overlaps for every course", () => {
    for (const course of Object.values(courses)) {
      const layout = layoutCourse(course);
      expect(layout.metrics.nodeOverlaps).toBe(0);
      expect(layout.metrics.labelOverlaps).toBe(0);
    }
  });

  test("keeps display bounds inside the canvas", () => {
    for (const course of Object.values(courses)) {
      const layout = layoutCourse(course);
      for (const node of layout.nodes) {
        const bounds = nodeDisplayBounds(node);
        expect(bounds.left).toBeGreaterThanOrEqual(0);
        expect(bounds.top).toBeGreaterThanOrEqual(0);
        expect(bounds.right).toBeLessThanOrEqual(layout.width);
        expect(bounds.bottom).toBeLessThanOrEqual(layout.height);
      }
    }
  });

  test("produces finite geometry", () => {
    for (const course of Object.values(courses)) {
      const layout = layoutCourse(course);
      expect(Number.isFinite(layout.width)).toBe(true);
      expect(Number.isFinite(layout.height)).toBe(true);
      for (const node of layout.nodes) {
        expect(Number.isFinite(node.x)).toBe(true);
        expect(Number.isFinite(node.y)).toBe(true);
        expect(Number.isFinite(node.labelWidth)).toBe(true);
      }
      for (const edge of layout.edges) {
        expect(edge.d).not.toContain("NaN");
        expect(edge.d).not.toContain("Infinity");
      }
    }
  });
});

describe("edges", () => {
  test("retains valid edge order, indices, occurrences, and tuple ids", () => {
    const layout = layoutNetwork(
      [topic("root"), topic("leaf")],
      [
        { source: "root", target: "leaf" },
        { source: "root", target: "leaf" },
        { source: "leaf", target: "leaf" },
        { source: "unknown", target: "leaf" },
      ],
    );

    expect(layout.edges).toHaveLength(2);
    expect(layout.edges.map((edge) => edge.index)).toEqual([0, 1]);
    expect(layout.edges.map((edge) => edge.occurrence)).toEqual([0, 1]);
    expect(new Set(layout.edges.map((edge) => edge.id)).size).toBe(2);
    expect(layout.edges.map((edge) => edge.id)).toEqual([
      JSON.stringify(["root", "leaf", 0]),
      JSON.stringify(["root", "leaf", 1]),
    ]);
    expect(layout.metrics.edgeCount).toBe(2);
  });

  test("uses exact midpoint controls for horizontal links", () => {
    const layout = layoutNetwork(
      [topic("root"), topic("leaf")],
      [{ source: "root", target: "leaf" }],
    );
    const nodes = nodeMap(layout);
    const root = nodes.get("root")!;
    const leaf = nodes.get("leaf")!;
    const numbers = pathNumbers(layout.edges[0].d);
    const midpoint = (root.x + leaf.x) / 2;

    expect(numbers[0]).toBeCloseTo(root.x, 2);
    expect(numbers[1]).toBeCloseTo(root.y, 2);
    expect(numbers[2]).toBeCloseTo(midpoint, 2);
    expect(numbers[3]).toBeCloseTo(root.y, 2);
    expect(numbers[4]).toBeCloseTo(midpoint, 2);
    expect(numbers[5]).toBeCloseTo(leaf.y, 2);
    expect(numbers[6]).toBeCloseTo(leaf.x, 2);
    expect(numbers[7]).toBeCloseTo(leaf.y, 2);
  });

  test("splits overlapping same-column edges into shared segments", () => {
    const layout = layoutCourse(dm1);
    const nodes = nodeMap(layout);
    const vertical = layout.segments.filter((segment) => {
      const xs = new Set(
        segment.edges.flatMap((edge) => [
          nodes.get(edge.source)!.x,
          nodes.get(edge.target)!.x,
        ]),
      );
      return xs.size === 1;
    });
    const shared = vertical.find((segment) => segment.edges.length > 1);

    expect(vertical.length).toBeGreaterThan(0);
    expect(shared).toBeDefined();
    const x = nodes.get(shared!.edges[0].source)!.x;
    expect(shared!.d).toContain(`M${x},`);
    expect(shared!.d).toContain(`C${x},`);
  });

  test("keeps edge geometry stable when only edge order changes", () => {
    const input = toInput(dm1);
    const first = layoutNetwork(input.topics, input.edges);
    const second = layoutNetwork(input.topics, [...input.edges].reverse());

    expect(second.nodes).toEqual(first.nodes);
    expect(edgeGeometry(second)).toEqual(edgeGeometry(first));
  });
});

describe("committed courses", () => {
  const expected = {
    calc1: { nodes: 15, edges: 20, layers: 6 },
    ddp1: { nodes: 15, edges: 17, layers: 8 },
    dm1: { nodes: 20, edges: 33, layers: 6 },
    psd: { nodes: 14, edges: 26, layers: 6 },
  } as const;

  for (const [name, course] of Object.entries(courses)) {
    test(`lays out ${name} without overlaps`, () => {
      const layout = layoutCourse(course);
      const values = expected[name as keyof typeof expected];
      const depths = new Set(layout.nodes.map((node) => node.depth));

      expect(layout.nodes).toHaveLength(values.nodes);
      expect(layout.edges).toHaveLength(values.edges);
      expect(depths.size).toBe(values.layers);
      expect(layout.metrics.nodeOverlaps).toBe(0);
      expect(layout.metrics.labelOverlaps).toBe(0);
    });
  }

  test("keeps only final-layer leaves on the right in DM1", () => {
    const layout = layoutCourse(dm1);
    const maximumDepth = Math.max(...layout.nodes.map((node) => node.depth));

    for (const node of layout.nodes) {
      const isFinalLeaf =
        node.depth === maximumDepth && node.role === "leaf";
      expect(node.labelPosition).toBe(isFinalLeaf ? "right" : "left");
    }
  });
});
