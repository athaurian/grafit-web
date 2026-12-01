import { polishedTopicLabel } from "./dagLabels";

export interface NetworkTopic {
  id: string;
  week: number;
  title: string;
}

export interface NetworkEdge {
  source: string;
  target: string;
}

export interface NetworkNode {
  id: string;
  topic: NetworkTopic;
  depth: number;
  parentId: string | null;
  role: "root" | "branch" | "unary" | "leaf";
  x: number;
  y: number;
  radius: number;
  labelText: string;
  labelLines: string[];
  labelPosition: "left" | "right";
  labelWidth: number;
  labelHeight: number;
}

export interface NetworkEdgeLayout {
  id: string;
  occurrence: number;
  index: number;
  source: string;
  target: string;
  d: string;
}

export interface NetworkEdgeSegment {
  id: string;
  d: string;
  edges: NetworkEdgeLayout[];
}

export interface NetworkBounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface NetworkMetrics {
  nodeOverlaps: number;
  labelOverlaps: number;
  nodeCount: number;
  edgeCount: number;
}

export interface NetworkLayout {
  width: number;
  height: number;
  nodes: NetworkNode[];
  edges: NetworkEdgeLayout[];
  segments: NetworkEdgeSegment[];
  metrics: NetworkMetrics;
}

export interface NetworkLayoutOptions {
  measureText?: (value: string) => number;
  labelMaximumWidth?: number;
  labelMaximumLines?: number;
  labelLineHeight?: number;
}

export interface LabelRules {
  maximumWidth: number;
  maximumLines: number;
  lineHeight: number;
  labelGap: number;
  minimumVisibleEdge: number;
  minimumPitch: number;
  canvasPadding: number;
}

export interface WrappedLabel {
  text: string;
  lines: string[];
  width: number;
  height: number;
}

interface PreparedTopic {
  topic: NetworkTopic;
  index: number;
  label: WrappedLabel;
  incoming: string[];
  outgoing: string[];
  outDegree: number;
  role: NetworkNode["role"];
  radius: number;
  boxHeight: number;
}

interface PreparedEdge {
  source: string;
  target: string;
  index: number;
}

const LABEL_GAP = 10;
const MINIMUM_VISIBLE_EDGE = 24;
const MINIMUM_PITCH = 64;
const LAYER_GAP = 20;
const CANVAS_PADDING = 28;
const NODE_PADDING = 4;

function positiveNumber(value: number | undefined, fallback: number): number {
  return value !== undefined && Number.isFinite(value) && value > 0
    ? value
    : fallback;
}

function labelRules(options?: NetworkLayoutOptions): LabelRules {
  const requestedLines = options?.labelMaximumLines;
  const maximumLines =
    requestedLines !== undefined && Number.isFinite(requestedLines)
      ? Math.max(1, Math.floor(requestedLines))
      : 3;
  return {
    maximumWidth: positiveNumber(options?.labelMaximumWidth, 140),
    maximumLines,
    lineHeight: positiveNumber(options?.labelLineHeight, 14),
    labelGap: LABEL_GAP,
    minimumVisibleEdge: MINIMUM_VISIBLE_EDGE,
    minimumPitch: MINIMUM_PITCH,
    canvasPadding: CANVAS_PADDING,
  };
}

export function estimateTextWidth(value: string): number {
  let width = 0;
  for (const character of value) {
    if (/\s/.test(character)) {
      width += 3;
    } else if (character === "…") {
      width += 4;
    } else if ("ilI.,'!|:;".includes(character)) {
      width += 3;
    } else if ("MWmw@#%&".includes(character)) {
      width += 9;
    } else if (/[A-Z]/.test(character)) {
      width += 7;
    } else if (/[0-9]/.test(character)) {
      width += 6;
    } else {
      width += 6;
    }
  }
  return width;
}

function measuredWidth(
  value: string,
  measureText: (value: string) => number,
): number {
  const width = measureText(value);
  return Number.isFinite(width) && width >= 0 ? width : estimateTextWidth(value);
}

function wrapLabel(
  value: string,
  rules: LabelRules,
  measureText: (value: string) => number,
): WrappedLabel {
  const measure = (text: string) => measuredWidth(text, measureText);
  const words = value.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";

  const pushCurrent = () => {
    if (current) lines.push(current);
    current = "";
  };

  for (const word of words) {
    if (measure(word) <= rules.maximumWidth) {
      const candidate = current ? `${current} ${word}` : word;
      if (current && measure(candidate) > rules.maximumWidth) {
        pushCurrent();
        current = word;
      } else {
        current = candidate;
      }
      continue;
    }

    pushCurrent();
    let chunk = "";
    for (const character of word) {
      const candidate = `${chunk}${character}`;
      if (chunk && measure(candidate) > rules.maximumWidth) {
        lines.push(chunk);
        chunk = character;
      } else {
        chunk = candidate;
      }
    }
    current = chunk;
  }
  pushCurrent();

  if (lines.length > rules.maximumLines) {
    lines.length = rules.maximumLines;
    const finalIndex = rules.maximumLines - 1;
    let finalLine = lines[finalIndex];
    while (finalLine && measure(`${finalLine}…`) > rules.maximumWidth) {
      finalLine = finalLine.slice(0, -1);
    }
    lines[finalIndex] = `${finalLine}…`;
  }

  return {
    text: value,
    lines,
    width: Math.max(...lines.map(measure), 0),
    height: lines.length * rules.lineHeight,
  };
}

export function networkNodeLabelRect(node: NetworkNode): NetworkBounds | null {
  if (node.labelLines.length === 0) return null;
  const top = node.y - node.labelHeight / 2;
  const bottom = node.y + node.labelHeight / 2;
  if (node.labelPosition === "left") {
    const right = node.x - LABEL_GAP;
    return { left: right - node.labelWidth, right, top, bottom };
  }
  const left = node.x + LABEL_GAP;
  return { left, right: left + node.labelWidth, top, bottom };
}

export function nodeDisplayBounds(node: NetworkNode): NetworkBounds {
  const label = networkNodeLabelRect(node);
  return {
    left: Math.min(node.x - node.radius, label?.left ?? Number.POSITIVE_INFINITY),
    right: Math.max(
      node.x + node.radius,
      label?.right ?? Number.NEGATIVE_INFINITY,
    ),
    top: Math.min(node.y - node.radius, label?.top ?? Number.POSITIVE_INFINITY),
    bottom: Math.max(
      node.y + node.radius,
      label?.bottom ?? Number.NEGATIVE_INFINITY,
    ),
  };
}

function uniqueTopics(topics: readonly NetworkTopic[]): NetworkTopic[] {
  const seen = new Set<string>();
  const unique: NetworkTopic[] = [];
  for (const topic of topics) {
    if (seen.has(topic.id)) continue;
    seen.add(topic.id);
    unique.push(topic);
  }
  return unique;
}

function validEdges(
  topics: readonly NetworkTopic[],
  edges: readonly NetworkEdge[],
): PreparedEdge[] {
  const ids = new Set(topics.map((topic) => topic.id));
  const valid: PreparedEdge[] = [];
  edges.forEach((edge, index) => {
    if (
      edge.source !== edge.target &&
      ids.has(edge.source) &&
      ids.has(edge.target)
    ) {
      valid.push({ source: edge.source, target: edge.target, index });
    }
  });
  return valid;
}

function roleFor(inDegree: number, outDegree: number): NetworkNode["role"] {
  if (inDegree === 0) return "root";
  if (outDegree === 0) return "leaf";
  return outDegree === 1 ? "unary" : "branch";
}

function prepareTopics(
  topics: readonly NetworkTopic[],
  edges: readonly PreparedEdge[],
  options?: NetworkLayoutOptions,
): PreparedTopic[] {
  const rules = labelRules(options);
  const measureText = options?.measureText ?? estimateTextWidth;
  const incoming = new Map<string, string[]>();
  const outgoing = new Map<string, string[]>();
  const outDegree = new Map<string, number>();
  const orderById = new Map(topics.map((topic, index) => [topic.id, index]));
  for (const topic of topics) {
    incoming.set(topic.id, []);
    outgoing.set(topic.id, []);
    outDegree.set(topic.id, 0);
  }
  for (const edge of edges) {
    incoming.get(edge.target)?.push(edge.source);
    outgoing.get(edge.source)?.push(edge.target);
    outDegree.set(edge.source, (outDegree.get(edge.source) ?? 0) + 1);
  }

  return topics.map((topic, index) => {
    const label = wrapLabel(
      polishedTopicLabel(topic.id, topic.title),
      rules,
      measureText,
    );
    const incomingIds = [...(incoming.get(topic.id) ?? [])].sort(
      (first, second) =>
        (orderById.get(first) ?? 0) - (orderById.get(second) ?? 0),
    );
    const outgoingIds = [...(outgoing.get(topic.id) ?? [])].sort(
      (first, second) =>
        (orderById.get(first) ?? 0) - (orderById.get(second) ?? 0),
    );
    const outgoingCount = outDegree.get(topic.id) ?? 0;
    const role = roleFor(incomingIds.length, outgoingCount);
    const radius = role === "leaf" ? 2.5 : 3;
    return {
      topic,
      index,
      label,
      incoming: incomingIds,
      outgoing: outgoingIds,
      outDegree: outgoingCount,
      role,
      radius,
      boxHeight: Math.max(label.height, radius * 2) + NODE_PADDING * 2,
    };
  });
}

function breadthFirstLayers(prepared: PreparedTopic[]): PreparedTopic[][] {
  const byId = new Map(prepared.map((entry) => [entry.topic.id, entry]));
  const orderById = new Map(
    prepared.map((entry) => [entry.topic.id, entry.index]),
  );
  const depthById = new Map<string, number>();
  const queue: string[] = [];
  let head = 0;
  const sortedTargets = (ids: string[]): string[] =>
    [...ids].sort(
      (first, second) =>
        (orderById.get(first) ?? 0) - (orderById.get(second) ?? 0),
    );
  const enqueueRoot = (entry: PreparedTopic) => {
    if (depthById.has(entry.topic.id)) return;
    depthById.set(entry.topic.id, 0);
    queue.push(entry.topic.id);
  };
  const continueBreadthFirst = () => {
    while (head < queue.length) {
      const id = queue[head];
      head += 1;
      const entry = byId.get(id)!;
      const depth = (depthById.get(id) ?? 0) + 1;
      for (const target of sortedTargets(entry.outgoing)) {
        if (depthById.has(target)) continue;
        depthById.set(target, depth);
        queue.push(target);
      }
    }
  };

  for (const entry of prepared) {
    if (entry.incoming.length === 0) enqueueRoot(entry);
  }
  continueBreadthFirst();
  for (const entry of prepared) {
    if (depthById.has(entry.topic.id)) continue;
    enqueueRoot(entry);
    continueBreadthFirst();
  }

  const layers: PreparedTopic[][] = [];
  for (const entry of prepared) {
    const depth = depthById.get(entry.topic.id) ?? 0;
    (layers[depth] ??= []).push(entry);
  }
  return layers;
}

function countAdjacentCrossings(
  layers: PreparedTopic[][],
  edges: PreparedEdge[],
): number {
  const orderById = new Map<string, number>();
  const depthById = new Map<string, number>();
  layers.forEach((layer, depth) => {
    layer.forEach((entry, index) => {
      orderById.set(entry.topic.id, index);
      depthById.set(entry.topic.id, depth);
    });
  });

  let crossings = 0;
  for (let depth = 0; depth < layers.length - 1; depth += 1) {
    const segments = edges
      .filter(
        (edge) =>
          depthById.get(edge.source) === depth &&
          depthById.get(edge.target) === depth + 1,
      )
      .map((edge) => ({
        source: orderById.get(edge.source) ?? 0,
        target: orderById.get(edge.target) ?? 0,
      }));
    for (let first = 0; first < segments.length; first += 1) {
      for (let second = first + 1; second < segments.length; second += 1) {
        if (
          (segments[first].source - segments[second].source) *
            (segments[first].target - segments[second].target) <
          0
        ) {
          crossings += 1;
        }
      }
    }
  }
  return crossings;
}

function averageOrder(
  ids: readonly string[],
  orderById: Map<string, number>,
): number | null {
  const values = ids
    .map((id) => orderById.get(id))
    .filter((value): value is number => value !== undefined);
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function orderLayers(
  initialLayers: PreparedTopic[][],
  edges: PreparedEdge[],
): PreparedTopic[][] {
  let current = initialLayers.map((layer) => [...layer]);
  let best = current.map((layer) => [...layer]);
  let bestCrossings = countAdjacentCrossings(current, edges);

  const sortLayer = (
    layer: PreparedTopic[],
    key: (entry: PreparedTopic) => number | null,
  ): PreparedTopic[] => {
    return layer
      .map((entry, index) => ({ entry, index, key: key(entry) }))
      .sort(
        (first, second) =>
          (first.key ?? first.index) - (second.key ?? second.index) ||
          first.index - second.index,
      )
      .map((item) => item.entry);
  };

  for (let iteration = 0; iteration < 4; iteration += 1) {
    for (let depth = 1; depth < current.length; depth += 1) {
      const orderById = new Map<string, number>();
      current.forEach((layer) => {
        layer.forEach((entry, index) =>
          orderById.set(entry.topic.id, index),
        );
      });
      current[depth] = sortLayer(current[depth], (entry) =>
        averageOrder(entry.incoming, orderById),
      );
    }
    let crossings = countAdjacentCrossings(current, edges);
    if (crossings < bestCrossings) {
      bestCrossings = crossings;
      best = current.map((layer) => [...layer]);
    }

    for (let depth = current.length - 2; depth >= 0; depth -= 1) {
      const orderById = new Map<string, number>();
      current.forEach((layer) => {
        layer.forEach((entry, index) =>
          orderById.set(entry.topic.id, index),
        );
      });
      current[depth] = sortLayer(current[depth], (entry) =>
        averageOrder(entry.outgoing, orderById),
      );
    }
    crossings = countAdjacentCrossings(current, edges);
    if (crossings < bestCrossings) {
      bestCrossings = crossings;
      best = current.map((layer) => [...layer]);
    }
  }

  return best;
}

function dedupePoints(
  points: { x: number; y: number }[],
): { x: number; y: number }[] {
  const result: { x: number; y: number }[] = [];
  for (const point of points) {
    const previous = result[result.length - 1];
    if (
      previous &&
      Math.abs(previous.x - point.x) < 0.5 &&
      Math.abs(previous.y - point.y) < 0.5
    ) {
      continue;
    }
    result.push(point);
  }
  return result;
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function pathThrough(points: { x: number; y: number }[]): string {
  if (points.length < 2) return "";
  let path = `M${round(points[0].x)},${round(points[0].y)}`;
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const current = points[index];
    const middleX = (previous.x + current.x) / 2;
    path += `C${round(middleX)},${round(previous.y)} ${round(middleX)},${round(current.y)} ${round(current.x)},${round(current.y)}`;
  }
  return path;
}

function buildEdgeSegments(
  edges: readonly NetworkEdgeLayout[],
  nodeById: Map<string, NetworkNode>,
): NetworkEdgeSegment[] {
  const segments: NetworkEdgeSegment[] = [];
  const verticalByX = new Map<number, NetworkEdgeLayout[]>();

  for (const edge of edges) {
    const source = nodeById.get(edge.source)!;
    const target = nodeById.get(edge.target)!;
    if (source.x !== target.x) {
      segments.push({ id: edge.id, d: edge.d, edges: [edge] });
      continue;
    }
    const group = verticalByX.get(source.x) ?? [];
    group.push(edge);
    verticalByX.set(source.x, group);
  }

  for (const [x, group] of verticalByX) {
    const points = [
      ...new Set(
        group.flatMap((edge) => {
          const source = nodeById.get(edge.source)!;
          const target = nodeById.get(edge.target)!;
          return [source.y, target.y];
        }),
      ),
    ].sort((first, second) => first - second);

    for (let index = 0; index < points.length - 1; index += 1) {
      const top = points[index];
      const bottom = points[index + 1];
      if (top === bottom) continue;
      const covering = group.filter((edge) => {
        const source = nodeById.get(edge.source)!;
        const target = nodeById.get(edge.target)!;
        return (
          Math.min(source.y, target.y) <= top &&
          Math.max(source.y, target.y) >= bottom
        );
      });
      if (covering.length === 0) continue;
      segments.push({
        id: JSON.stringify([x, top, bottom, covering.map((edge) => edge.id)]),
        d: `M${x},${top}C${x},${top},${x},${bottom},${x},${bottom}`,
        edges: covering,
      });
    }
  }

  return segments;
}

function measureLayout(
  nodes: readonly NetworkNode[],
  edgeCount: number,
): NetworkMetrics {
  let nodeOverlaps = 0;
  let labelOverlaps = 0;
  for (let first = 0; first < nodes.length; first += 1) {
    for (let second = first + 1; second < nodes.length; second += 1) {
      const a = nodes[first];
      const b = nodes[second];
      if (Math.hypot(a.x - b.x, a.y - b.y) < a.radius + b.radius) {
        nodeOverlaps += 1;
      }
      const firstLabel = networkNodeLabelRect(a);
      const secondLabel = networkNodeLabelRect(b);
      if (
        firstLabel &&
        secondLabel &&
        firstLabel.left < secondLabel.right &&
        firstLabel.right > secondLabel.left &&
        firstLabel.top < secondLabel.bottom &&
        firstLabel.bottom > secondLabel.top
      ) {
        labelOverlaps += 1;
      }
    }
  }
  return {
    nodeOverlaps,
    labelOverlaps,
    nodeCount: nodes.length,
    edgeCount,
  };
}

export function layoutNetwork(
  topics: readonly NetworkTopic[],
  edges: readonly NetworkEdge[],
  options?: NetworkLayoutOptions,
): NetworkLayout {
  const entries = uniqueTopics(topics);
  if (entries.length === 0) {
    return {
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
    };
  }

  const graphEdges = validEdges(entries, edges);
  const prepared = prepareTopics(entries, graphEdges, options);
  const layers = orderLayers(breadthFirstLayers(prepared), graphEdges);
  const maximumDepth = Math.max(0, layers.length - 1);

  const labelPositionFor = (entry: PreparedTopic, depth: number) =>
    entry.outDegree === 0 && depth === maximumDepth ? "right" : "left";
  const leftLabelWidth = (layer: PreparedTopic[], depth: number) =>
    Math.max(
      0,
      ...layer
        .filter((entry) => labelPositionFor(entry, depth) === "left")
        .map((entry) => entry.label.width),
    );

  const rootLabelWidth = leftLabelWidth(layers[0], 0);
  const columnPositions = [
    Math.ceil(
      CANVAS_PADDING +
        (rootLabelWidth > 0 ? rootLabelWidth + LABEL_GAP : 3),
    ),
  ];
  for (let depth = 1; depth <= maximumDepth; depth += 1) {
    const leftNeed = leftLabelWidth(layers[depth], depth);
    columnPositions.push(
      columnPositions[depth - 1] +
        Math.ceil(
          Math.max(
            MINIMUM_PITCH,
            leftNeed + LABEL_GAP + MINIMUM_VISIBLE_EDGE,
          ),
        ),
    );
  }

  const layerHeights = layers.map((layer) => {
    const height = layer.reduce((sum, entry) => sum + entry.boxHeight, 0);
    return height + Math.max(0, layer.length - 1) * LAYER_GAP;
  });
  const maximumHeight = Math.max(...layerHeights, 0);

  const nodes: NetworkNode[] = [];
  layers.forEach((layer, depth) => {
    let top = CANVAS_PADDING + (maximumHeight - layerHeights[depth]) / 2;
    for (const entry of layer) {
      nodes.push({
        id: entry.topic.id,
        topic: entry.topic,
        depth,
        parentId: depth === 0 ? null : (entry.incoming[0] ?? null),
        role: entry.role,
        x: columnPositions[depth],
        y: top + entry.boxHeight / 2,
        radius: entry.radius,
        labelText: entry.label.text,
        labelLines: entry.label.lines,
        labelPosition: labelPositionFor(entry, depth),
        labelWidth: entry.label.width,
        labelHeight: entry.label.height,
      });
      top += entry.boxHeight + LAYER_GAP;
    }
  });
  const nodesById = new Map(nodes.map((node) => [node.id, node]));

  const occurrences = new Map<string, number>();
  const edgeLayouts: NetworkEdgeLayout[] = graphEdges.map((edge) => {
    const key = JSON.stringify([edge.source, edge.target]);
    const occurrence = occurrences.get(key) ?? 0;
    occurrences.set(key, occurrence + 1);
    const source = nodesById.get(edge.source)!;
    const target = nodesById.get(edge.target)!;
    return {
      id: JSON.stringify([edge.source, edge.target, occurrence]),
      occurrence,
      index: edge.index,
      source: edge.source,
      target: edge.target,
      d: pathThrough(
        dedupePoints([
          { x: source.x, y: source.y },
          { x: target.x, y: target.y },
        ]),
      ),
    };
  });
  const segments = buildEdgeSegments(edgeLayouts, nodesById);

  const bounds = nodes.map(nodeDisplayBounds);
  const right = Math.max(...bounds.map((item) => item.right));
  const bottom = Math.max(...bounds.map((item) => item.bottom));

  return {
    width: Math.ceil(right + CANVAS_PADDING),
    height: Math.ceil(bottom + CANVAS_PADDING),
    nodes,
    edges: edgeLayouts,
    segments,
    metrics: measureLayout(nodes, edgeLayouts.length),
  };
}
