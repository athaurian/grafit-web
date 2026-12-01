import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  DAG_ARIA,
  DAG_CONTEXT,
  DAG_DIRECT,
  DAG_ISOLATED_LABEL,
  DAG_METRICS_ERROR,
  DAG_MODE_CHAIN,
  DAG_NO_DEPENDENTS,
  DAG_NO_PREREQUISITES,
  DAG_REQUIRES,
  DAG_UNLOCKS,
  DAG_ZOOM_ARIA,
  DAG_ZOOM_FIT,
  DAG_ZOOM_IN,
  DAG_ZOOM_OUT,
  dependentList,
  prerequisiteList,
  weekStatus,
  zoomPercent,
} from "../strings";
import type { Course, Status, ViewData } from "../types";
import {
  layoutNetwork,
  nodeDisplayBounds,
  type NetworkBounds,
  type NetworkEdgeLayout,
  type NetworkEdgeSegment,
  type NetworkNode,
} from "../graph/dagLayout";
import { Icon } from "./Icon";

interface Props {
  course: Course;
  view: ViewData;
  statuses: Record<string, Status>;
  selectedTopic: string;
  chainOnly: boolean;
  onSelectTopic: (id: string) => void;
  hidden?: boolean;
}

type MeasureText = (value: string) => number;

const NODE_LABEL_FONT = '400 11px "Adwaita Sans", system-ui, sans-serif';
const NODE_LABEL_LINE_SPACING = 14;
const NODE_LABEL_OFFSET = 10;
const NODE_LABEL_STROKE_WIDTH = 3;
const FIT_PADDING = 32;
const FIT_BOTTOM_CONTROL_GUTTER = 32;
const PAN_PADDING = 24;
const MIN_SCALE = 0.1;
const MAX_SCALE = 2.5;
const FOCUS_SCALE = 1;
const GRID_STEP = 24;

const STATUS_LAYER: Record<Status, number> = {
  Missing: 1,
  Partial: 2,
  Covered: 3,
};

export function edgeStatus(
  source: string,
  statuses: Record<string, Status>,
): Status {
  return statuses[source] ?? "Missing";
}

export interface EdgeRenderState {
  status: Status;
  selected: boolean;
  dimmed: boolean;
  prerequisite: boolean;
  unlock: boolean;
}

export interface EdgeRenderGroup extends EdgeRenderState {
  key: string;
  d: string;
  edges: NetworkEdgeLayout[];
  layer: number;
}

export function edgeRenderLayer(state: EdgeRenderState): number {
  if (state.dimmed) return 0;
  return (state.selected ? 3 : 0) + STATUS_LAYER[state.status];
}

export function groupEdgeSegments(
  segments: readonly NetworkEdgeSegment[],
  stateForEdge: (edge: NetworkEdgeLayout) => EdgeRenderState,
): EdgeRenderGroup[] {
  const groups: EdgeRenderGroup[] = [];
  for (const segment of segments) {
    const byState = new Map<
      string,
      { state: EdgeRenderState; edges: NetworkEdgeLayout[] }
    >();
    for (const edge of segment.edges) {
      const state = stateForEdge(edge);
      const stateKey = JSON.stringify([
        state.status,
        state.selected,
        state.dimmed,
        state.prerequisite,
        state.unlock,
      ]);
      const existing = byState.get(stateKey);
      if (existing) {
        existing.edges.push(edge);
      } else {
        byState.set(stateKey, { state, edges: [edge] });
      }
    }
    for (const [stateKey, group] of byState) {
      groups.push({
        key: `${segment.id}:${stateKey}`,
        d: segment.d,
        edges: group.edges,
        layer: edgeRenderLayer(group.state),
        ...group.state,
      });
    }
  }
  groups.sort((first, second) => first.layer - second.layer);
  return groups;
}

function clampScale(value: number, floor = MIN_SCALE): number {
  const clamped = Math.min(MAX_SCALE, Math.max(floor, value));
  return Math.abs(clamped - floor) <= 1e-6 ? floor : clamped;
}

interface GraphFrame {
  scale: number;
  offset: { x: number; y: number };
}

interface GraphViewport {
  width: number;
  height: number;
  viewportWidth: number;
  viewportHeight: number;
  topInset?: number;
}

interface GraphViewState extends GraphFrame {
  framedFrameKey: string | null;
}

interface RelationshipMeasurement {
  key: string;
  inset: number;
}

function clampOffsetAxis(
  value: number,
  content: number,
  viewport: number,
  startPad: number,
  endPad: number,
  centerWhenFits: boolean,
): number {
  if (content + startPad + endPad <= viewport) {
    return centerWhenFits ? (viewport - content) / 2 : value;
  }
  return Math.min(startPad, Math.max(viewport - content - endPad, value));
}

export function clampGraphOffset({
  x,
  y,
  width,
  height,
  scale,
  viewportWidth,
  viewportHeight,
  topInset = 0,
  centerWhenFits = true,
}: GraphViewport & {
  x: number;
  y: number;
  scale: number;
  centerWhenFits?: boolean;
}): { x: number; y: number } {
  return {
    x: clampOffsetAxis(
      x,
      width * scale,
      viewportWidth,
      PAN_PADDING,
      PAN_PADDING,
      centerWhenFits,
    ),
    y: clampOffsetAxis(
      y,
      height * scale,
      viewportHeight,
      Math.max(PAN_PADDING, topInset),
      PAN_PADDING + FIT_BOTTOM_CONTROL_GUTTER,
      centerWhenFits,
    ),
  };
}

export function fitGraphFrame({
  width,
  height,
  viewportWidth,
  viewportHeight,
  topInset = 0,
}: GraphViewport): GraphFrame {
  if (!width || !height || !viewportWidth || !viewportHeight) {
    return {
      scale: 1,
      offset: { x: viewportWidth / 2, y: viewportHeight / 2 },
    };
  }
  const topPadding = Math.max(FIT_PADDING, topInset);
  const availableWidth = Math.max(1, viewportWidth - FIT_PADDING * 2);
  const availableHeight = Math.max(
    1,
    viewportHeight -
      topPadding -
      FIT_PADDING -
      FIT_BOTTOM_CONTROL_GUTTER,
  );
  const scale = Math.min(
    MAX_SCALE,
    availableWidth / width,
    availableHeight / height,
  );
  return {
    scale,
    offset: {
      x: (viewportWidth - width * scale) / 2,
      y: topPadding + (availableHeight - height * scale) / 2,
    },
  };
}

export function focusGraphFrame({
  x,
  y,
  viewportWidth,
  viewportHeight,
  topInset = 0,
}: {
  x: number;
  y: number;
  viewportWidth: number;
  viewportHeight: number;
  topInset?: number;
}): GraphFrame {
  const topPadding = Math.max(FIT_PADDING, topInset);
  const availableHeight = Math.max(
    1,
    viewportHeight -
      topPadding -
      FIT_PADDING -
      FIT_BOTTOM_CONTROL_GUTTER,
  );
  return {
    scale: FOCUS_SCALE,
    offset: {
      x: viewportWidth / 2 - x * FOCUS_SCALE,
      y: topPadding + availableHeight / 2 - y * FOCUS_SCALE,
    },
  };
}

export function recenterGraphOffset(
  bounds: NetworkBounds,
  scale: number,
  offset: { x: number; y: number },
  viewportWidth: number,
  viewportHeight: number,
  topInset = 0,
  bottomInset = 0,
): { x: number; y: number } {
  const safeHeight = Math.max(1, viewportHeight - topInset - bottomInset);
  const left = bounds.left * scale + offset.x;
  const right = bounds.right * scale + offset.x;
  const top = bounds.top * scale + offset.y;
  const bottom = bounds.bottom * scale + offset.y;
  if (
    left >= 0 &&
    right <= viewportWidth &&
    top >= topInset &&
    bottom <= topInset + safeHeight
  ) {
    return offset;
  }
  return {
    x: viewportWidth / 2 - ((bounds.left + bounds.right) / 2) * scale,
    y:
      topInset +
      safeHeight / 2 -
      ((bounds.top + bounds.bottom) / 2) * scale,
  };
}

function addBoundsMargin(bounds: NetworkBounds, margin: number): NetworkBounds {
  return {
    left: bounds.left - margin,
    right: bounds.right + margin,
    top: bounds.top - margin,
    bottom: bounds.bottom + margin,
  };
}

function measuredRelationshipInset(
  element: HTMLDivElement | null,
): number {
  if (!element) return 0;
  const height = element.getBoundingClientRect().height;
  return height > 0 ? Math.ceil(height) + 24 : 0;
}

function nodeRecenterBounds(
  node: NetworkNode,
  element: SVGGElement | undefined,
  scale: number,
): NetworkBounds {
  const margin = NODE_LABEL_STROKE_WIDTH / scale;
  if (element && typeof element.getBBox === "function") {
    try {
      const box = element.getBBox();
      const bounds = {
        left: box.x,
        right: box.x + box.width,
        top: box.y,
        bottom: box.y + box.height,
      };
      if (
        box.width > 0 &&
        box.height > 0 &&
        Object.values(bounds).every(Number.isFinite)
      ) {
        return addBoundsMargin(bounds, margin);
      }
    } catch {
      return addBoundsMargin(nodeDisplayBounds(node), margin);
    }
  }
  return addBoundsMargin(nodeDisplayBounds(node), margin);
}

export function DagView({
  course,
  view,
  statuses,
  selectedTopic,
  chainOnly,
  onSelectTopic,
  hidden = false,
}: Props) {
  const [measureText, setMeasureText] = useState<MeasureText | undefined>(
    undefined,
  );
  const [measurementReady, setMeasurementReady] = useState(false);
  const [measurementError, setMeasurementError] = useState(false);
  const graphLayout = useMemo(
    () => layoutNetwork(course.topics, course.edges, { measureText }),
    [course.topics, course.edges, measureText],
  );
  const { width, height } = graphLayout;
  const nodesById = useMemo(
    () => new Map(graphLayout.nodes.map((node) => [node.id, node])),
    [graphLayout.nodes],
  );
  const selectedGraphNode = nodesById.get(selectedTopic);
  const relationshipLabel = chainOnly
    ? `${DAG_DIRECT}. ${DAG_CONTEXT}.`
    : `${DAG_REQUIRES}. ${DAG_UNLOCKS}.`;

  const [hoveredTopic, setHoveredTopic] = useState<string | null>(null);
  const [focusedTopic, setFocusedTopic] = useState<string | null>(null);
  const activeTopic = hoveredTopic ?? focusedTopic;
  const activeTopicIds = useMemo(() => {
    if (activeTopic === null) return null;
    const ids = new Set([activeTopic]);
    for (const edge of course.edges) {
      if (edge.source === activeTopic) ids.add(edge.target);
      if (edge.target === activeTopic) ids.add(edge.source);
    }
    return ids;
  }, [activeTopic, course.edges]);

  const chain = useMemo(() => new Set(Object.keys(view.chain)), [view.chain]);

  const svgRef = useRef<SVGSVGElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const relationshipRef = useRef<HTMLDivElement>(null);
  const nodeDisplayRefs = useRef(new Map<string, SVGGElement>());
  const descriptionIdPrefix = useId();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const relationshipMeasurementKey = JSON.stringify([
    selectedGraphNode?.id ?? null,
    chainOnly,
    measurementReady,
    hidden,
    size.width,
    size.height,
  ]);
  const [relationshipMeasurement, setRelationshipMeasurement] =
    useState<RelationshipMeasurement | null>(null);
  const relationshipMeasured =
    relationshipMeasurement?.key === relationshipMeasurementKey;
  const relationshipInset = relationshipMeasured
    ? relationshipMeasurement.inset
    : 0;
  const [graphView, setGraphView] = useState<GraphViewState>({
    scale: 1,
    offset: { x: 0, y: 0 },
    framedFrameKey: null,
  });
  const { scale, offset, framedFrameKey } = graphView;
  const [fitScale, setFitScale] = useState(1);
  const zoomFloor = Math.min(MIN_SCALE, fitScale);
  const [panning, setPanning] = useState(false);
  const frameKey = JSON.stringify([course.id, course.name, graphLayout]);
  const ready =
    measurementReady &&
    relationshipMeasured &&
    size.width > 0 &&
    size.height > 0 &&
    framedFrameKey === frameKey;
  const panRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);
  const viewRef = useRef({ scale, offset });
  const lastSelectedTopicRef = useRef(selectedTopic);
  viewRef.current = { scale, offset };

  const updateView = useCallback((frame: GraphFrame) => {
    setGraphView((current) => ({
      scale: frame.scale,
      offset: frame.offset,
      framedFrameKey: current.framedFrameKey,
    }));
  }, []);

  useEffect(() => {
    let cancelled = false;
    const failMeasurement = () => {
      if (!cancelled) setMeasurementError(true);
    };
    const prepareMeasuredLayout = async () => {
      const fonts =
        typeof document === "undefined" ? undefined : document.fonts;
      if (!fonts?.ready) {
        failMeasurement();
        return;
      }
      try {
        await fonts.ready;
      } catch {
        failMeasurement();
        return;
      }
      if (cancelled) return;
      let context: CanvasRenderingContext2D | null = null;
      try {
        context = document.createElement("canvas").getContext("2d");
      } catch {
        context = null;
      }
      if (!context) {
        failMeasurement();
        return;
      }
      context.font = NODE_LABEL_FONT;
      let probe: TextMetrics;
      try {
        probe = context.measureText(course.topics[0]?.title ?? "Grafit");
      } catch {
        failMeasurement();
        return;
      }
      if (!Number.isFinite(probe.width) || probe.width <= 0) {
        failMeasurement();
        return;
      }
      const canvasContext = context;
      const measure = (value: string) =>
        canvasContext.measureText(value).width;
      setMeasureText(() => measure);
      setMeasurementError(false);
      setMeasurementReady(true);
    };
    void prepareMeasuredLayout();
    return () => {
      cancelled = true;
    };
  }, []);

  useLayoutEffect(() => {
    const inset = measuredRelationshipInset(relationshipRef.current);
    setRelationshipMeasurement((current) =>
      current?.key === relationshipMeasurementKey && current.inset === inset
        ? current
        : { key: relationshipMeasurementKey, inset },
    );
  }, [relationshipMeasurementKey]);

  const clampOffset = useCallback(
    (
      x: number,
      y: number,
      nextScale: number,
      viewWidth: number,
      viewHeight: number,
    ) => {
      return clampGraphOffset({
        x,
        y,
        width,
        height,
        scale: nextScale,
        viewportWidth: viewWidth,
        viewportHeight: viewHeight,
        topInset: relationshipInset,
      });
    },
    [width, height, relationshipInset],
  );

  const fit = useCallback(() => {
    if (!ready || !size.width || !size.height) return;
    const frame = fitGraphFrame({
      width,
      height,
      viewportWidth: size.width,
      viewportHeight: size.height,
      topInset: relationshipInset,
    });
    updateView(frame);
    setFitScale(frame.scale);
  }, [ready, size, width, height, relationshipInset, updateView]);

  useLayoutEffect(() => {
    const element = viewportRef.current;
    if (!element) return;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect) return;
      setSize({ width: rect.width, height: rect.height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (
      ready ||
      !measurementReady ||
      !relationshipMeasured ||
      !size.width ||
      !size.height
    ) {
      return;
    }
    const fittedFrame = fitGraphFrame({
      width,
      height,
      viewportWidth: size.width,
      viewportHeight: size.height,
      topInset: relationshipInset,
    });
    let frame = fittedFrame;
    if (selectedGraphNode) {
      const focusedFrame = focusGraphFrame({
        x: selectedGraphNode.x,
        y: selectedGraphNode.y,
        viewportWidth: size.width,
        viewportHeight: size.height,
        topInset: relationshipInset,
      });
      frame = {
        scale: focusedFrame.scale,
        offset: clampGraphOffset({
          x: focusedFrame.offset.x,
          y: focusedFrame.offset.y,
          width,
          height,
          scale: focusedFrame.scale,
          viewportWidth: size.width,
          viewportHeight: size.height,
          topInset: relationshipInset,
        }),
      };
    }
    lastSelectedTopicRef.current = selectedTopic;
    setGraphView({
      scale: frame.scale,
      offset: frame.offset,
      framedFrameKey: frameKey,
    });
    setFitScale(fittedFrame.scale);
  }, [
    ready,
    measurementReady,
    relationshipMeasured,
    relationshipInset,
    size,
    selectedTopic,
    selectedGraphNode,
    width,
    height,
    frameKey,
  ]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (event: WheelEvent) => {
      if (!ready) return;
      event.preventDefault();
      const rect = svg.getBoundingClientRect();
      const px = event.clientX - rect.left;
      const py = event.clientY - rect.top;
      const current = viewRef.current;
      const next = clampScale(
        current.scale * Math.exp(-event.deltaY * 0.0015),
        zoomFloor,
      );
      if (next === current.scale) return;
      const ratio = next / current.scale;
      updateView({
        scale: next,
        offset: clampOffset(
          px - ratio * (px - current.offset.x),
          py - ratio * (py - current.offset.y),
          next,
          rect.width,
          rect.height,
        ),
      });
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, [clampOffset, ready, updateView, zoomFloor]);

  const recenterTopic = useCallback(
    (topicId: string) => {
      if (!ready || !size.width || !size.height) return;
      const node = nodesById.get(topicId);
      if (!node) return;
      const current = viewRef.current;
      const bounds = nodeRecenterBounds(
        node,
        nodeDisplayRefs.current.get(topicId),
        current.scale,
      );
      const recentered = recenterGraphOffset(
        bounds,
        current.scale,
        current.offset,
        size.width,
        size.height,
        relationshipInset,
        FIT_BOTTOM_CONTROL_GUTTER,
      );
      if (recentered === current.offset) return;
      updateView({
        scale: current.scale,
        offset: clampOffset(
          recentered.x,
          recentered.y,
          current.scale,
          size.width,
          size.height,
        ),
      });
    },
    [ready, size, nodesById, clampOffset, updateView],
  );

  useEffect(() => {
    if (!ready || !size.width || !size.height) return;
    if (lastSelectedTopicRef.current === selectedTopic) return;
    lastSelectedTopicRef.current = selectedTopic;
    recenterTopic(selectedTopic);
  }, [ready, selectedTopic, size, recenterTopic]);

  function zoomBy(factor: number) {
    if (!ready || !size.width || !size.height) return;
    const current = viewRef.current;
    const next = clampScale(current.scale * factor, zoomFloor);
    if (next === current.scale) return;
    const ratio = next / current.scale;
    const cx = size.width / 2;
    const cy = size.height / 2;
    updateView({
      scale: next,
      offset: clampOffset(
        cx - ratio * (cx - current.offset.x),
        cy - ratio * (cy - current.offset.y),
        next,
        size.width,
        size.height,
      ),
    });
  }

  function handlePointerDown(event: React.PointerEvent<SVGSVGElement>) {
    if (!ready || event.button !== 0) return;
    if ((event.target as Element).closest(".gf-dag-node")) return;
    const svg = svgRef.current;
    if (!svg) return;
    svg.setPointerCapture(event.pointerId);
    const current = viewRef.current;
    panRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: current.offset.x,
      originY: current.offset.y,
    };
    setPanning(true);
  }

  function handlePointerMove(event: React.PointerEvent<SVGSVGElement>) {
    const pan = panRef.current;
    if (!pan || pan.pointerId !== event.pointerId) return;
    const current = viewRef.current;
    updateView({
      scale: current.scale,
      offset: clampOffset(
        pan.originX + event.clientX - pan.startX,
        pan.originY + event.clientY - pan.startY,
        current.scale,
        size.width,
        size.height,
      ),
    });
  }

  function handlePointerEnd(event: React.PointerEvent<SVGSVGElement>) {
    const pan = panRef.current;
    if (!pan || pan.pointerId !== event.pointerId) return;
    panRef.current = null;
    setPanning(false);
    svgRef.current?.releasePointerCapture(event.pointerId);
  }

  function edgeInChain(edge: (typeof graphLayout.edges)[number]): boolean {
    const sourceInChain =
      chain.has(edge.source) || edge.source === selectedTopic;
    const targetInChain =
      chain.has(edge.target) || edge.target === selectedTopic;
    return sourceInChain && targetInChain;
  }

  function edgeSelected(edge: (typeof graphLayout.edges)[number]): boolean {
    if (chainOnly) {
      return edge.target === selectedTopic && edgeInChain(edge);
    }
    const incident =
      activeTopic === null ||
      edge.source === activeTopic ||
      edge.target === activeTopic;
    return activeTopic === null
      ? edge.source === selectedTopic || edge.target === selectedTopic
      : incident;
  }

  function edgeDimmed(edge: (typeof graphLayout.edges)[number]): boolean {
    if (chainOnly) {
      return !edgeInChain(edge);
    }
    const incident =
      activeTopic === null ||
      edge.source === activeTopic ||
      edge.target === activeTopic;
    return !incident;
  }

  const gridX = ((offset.x % GRID_STEP) + GRID_STEP) % GRID_STEP;
  const gridY = ((offset.y % GRID_STEP) + GRID_STEP) % GRID_STEP;
  const gridOpacity = scale < 0.5 ? 0.08 : 0.2;
  const relationshipTopic = activeTopic ?? selectedTopic;
  const renderGroups = groupEdgeSegments(graphLayout.segments, (edge) => {
    const selected = edgeSelected(edge);
    return {
      status: edgeStatus(edge.source, statuses),
      selected,
      dimmed: edgeDimmed(edge),
      prerequisite: chainOnly ? selected : edge.target === relationshipTopic,
      unlock: !chainOnly && edge.source === relationshipTopic,
    };
  });

  return (
    <div className="gf-scroll" hidden={hidden}>
      <div
        ref={viewportRef}
        className={`gf-dag-viewport${panning ? " is-panning" : ""}`}
        aria-busy={!ready && !measurementError}
      >
        {!ready &&
          (measurementError ? (
            <div className="gf-dag-error" role="alert">
              {DAG_METRICS_ERROR}
            </div>
          ) : (
            <div className="gf-dag-loading" aria-hidden="true">
              <span className="gf-loading-bar" />
            </div>
          ))}
        {chainOnly && (
          <div className="gf-dag-toolbar">
            <span className="gf-dag-mode" aria-live="polite">
              {DAG_MODE_CHAIN}
            </span>
          </div>
        )}
        <svg
          ref={svgRef}
          className={`gf-dag${ready ? " is-ready" : ""}`}
          style={
            {
              "--gf-dag-scale": scale,
              "--gf-grid-opacity": gridOpacity,
            } as React.CSSProperties
          }
          width="100%"
          height="100%"
          role="group"
          aria-label={DAG_ARIA}
          aria-hidden={!ready}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
        >
          <defs>
            <pattern
              id="gf-dag-grid"
              width={GRID_STEP}
              height={GRID_STEP}
              patternUnits="userSpaceOnUse"
              patternTransform={`translate(${gridX} ${gridY})`}
            >
              <circle
                cx={1}
                cy={1}
                r={0.8}
                className="gf-dag-grid-dot"
              />
            </pattern>
          </defs>

          <rect
            width="100%"
            height="100%"
            fill="url(#gf-dag-grid)"
            pointerEvents="all"
          />

          <g transform={`translate(${offset.x} ${offset.y}) scale(${scale})`}>
            {renderGroups.map((group) => {
              const indices = group.edges.map((edge) => edge.index);
              return (
                <path
                  key={group.key}
                  data-edge-index={indices[0]}
                  data-edge-indices={indices.join(",")}
                  data-status={group.status}
                  data-relationship={
                    group.prerequisite
                      ? "prerequisite"
                      : group.unlock
                        ? "unlock"
                        : undefined
                  }
                  d={group.d}
                  className={`gf-dag-edge is-${group.status.toLowerCase()}${group.dimmed ? " is-dimmed" : ""}${group.selected ? " is-selected" : ""}${group.prerequisite ? " is-prerequisite" : ""}${group.unlock ? " is-unlock" : ""}`}
                />
              );
            })}

            {graphLayout.nodes.map((node, nodeIndex) => {
              const { topic } = node;
              const status = statuses[topic.id] ?? "Missing";
              const isSelected = topic.id === selectedTopic;
              const inChain = chain.has(topic.id) || isSelected;
              const dimmed =
                !isSelected &&
                (chainOnly
                  ? !inChain
                  : activeTopicIds !== null && !activeTopicIds.has(topic.id));
              const prerequisites = view.prerequisites[topic.id] ?? [];
              const dependents = view.dependents[topic.id] ?? [];
              const relationshipDescriptions =
                prerequisites.length === 0 && dependents.length === 0
                  ? [DAG_ISOLATED_LABEL]
                  : [
                      prerequisites.length > 0
                        ? prerequisiteList(
                            prerequisites
                              .map((id) => view.labels[id] ?? id)
                              .join(", "),
                          )
                        : DAG_NO_PREREQUISITES,
                      dependents.length > 0
                        ? dependentList(
                            dependents
                              .map((id) => view.labels[id] ?? id)
                              .join(", "),
                          )
                        : DAG_NO_DEPENDENTS,
                    ];
              const description = [
                topic.title,
                weekStatus(topic.week, status),
                ...relationshipDescriptions,
              ].join(". ");
              const descriptionId = `${descriptionIdPrefix}-${nodeIndex}`;
              const labelX =
                node.labelPosition === "left"
                  ? node.x - NODE_LABEL_OFFSET
                  : node.x + NODE_LABEL_OFFSET;
              const firstLineOffset =
                (-(node.labelLines.length - 1) * NODE_LABEL_LINE_SPACING) / 2;
              return (
                <g
                  key={node.id}
                  data-topic-id={topic.id}
                  data-depth={node.depth}
                  data-role={node.role}
                  className={`gf-dag-node is-${status.toLowerCase()}${isSelected ? " is-selected" : ""}${chainOnly && inChain ? " is-chain" : ""}${dimmed ? " is-dimmed" : ""}`}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected}
                  aria-label={node.labelText}
                  aria-describedby={descriptionId}
                  onClick={() => onSelectTopic(topic.id)}
                  onMouseEnter={() => setHoveredTopic(topic.id)}
                  onMouseLeave={() => setHoveredTopic(null)}
                  onFocus={() => {
                    setHoveredTopic(null);
                    setFocusedTopic(topic.id);
                    recenterTopic(topic.id);
                  }}
                  onBlur={() => setFocusedTopic(null)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onSelectTopic(topic.id);
                    }
                  }}
                >
                  <title>{description}</title>
                  <desc id={descriptionId}>{description}</desc>
                  <circle
                    className="gf-dag-node-hit"
                    cx={node.x}
                    cy={node.y}
                    r={node.radius + 12}
                  />
                  <g
                    className="gf-dag-node-display"
                    ref={(element) => {
                      if (element) {
                        nodeDisplayRefs.current.set(topic.id, element);
                      } else {
                        nodeDisplayRefs.current.delete(topic.id);
                      }
                    }}
                  >
                    <circle
                      className="gf-dag-node-mask"
                      cx={node.x}
                      cy={node.y}
                      r={node.radius + 3}
                    />
                    <circle
                      className="gf-dag-node-core"
                      cx={node.x}
                      cy={node.y}
                      r={node.radius}
                    />
                    <text
                      x={labelX}
                      y={node.y}
                      dominantBaseline="central"
                      className={`gf-dag-node-label is-${node.labelPosition}`}
                    >
                      {node.labelLines.map((line, index) => (
                        <tspan
                          key={index}
                          x={labelX}
                          dy={
                            index === 0
                              ? firstLineOffset
                              : NODE_LABEL_LINE_SPACING
                          }
                        >
                          {line}
                        </tspan>
                      ))}
                    </text>
                  </g>
                </g>
              );
            })}
          </g>
        </svg>

        {selectedGraphNode && (
          <div
            ref={relationshipRef}
            className="gf-dag-relationship"
            aria-label={relationshipLabel}
          >
            {chainOnly ? (
              <>
                <span className="gf-dag-relationship-direct">
                  <span
                    className="gf-dag-relationship-line"
                    aria-hidden="true"
                  />
                  <span>{DAG_DIRECT}</span>
                </span>
                <span className="gf-dag-relationship-context">
                  <span
                    className="gf-dag-relationship-line"
                    aria-hidden="true"
                  />
                  <span>{DAG_CONTEXT}</span>
                </span>
              </>
            ) : (
              <>
                <span className="gf-dag-relationship-requires">
                  <span
                    className="gf-dag-relationship-line"
                    aria-hidden="true"
                  />
                  <span>{DAG_REQUIRES}</span>
                </span>
                <span className="gf-dag-relationship-unlocks">
                  <span
                    className="gf-dag-relationship-line is-unlock"
                    aria-hidden="true"
                  />
                  <span>{DAG_UNLOCKS}</span>
                </span>
              </>
            )}
          </div>
        )}

        <div className="gf-dag-controls" role="group" aria-label={DAG_ZOOM_ARIA}>
          <md-icon-button
            title={DAG_ZOOM_OUT}
            aria-label={DAG_ZOOM_OUT}
            disabled={!ready || scale <= zoomFloor}
            onClick={() => zoomBy(1 / 1.25)}
          >
            <Icon name="zoom-out" size={18} />
          </md-icon-button>
          <span
            className="gf-dag-zoom-value"
            role="status"
            aria-live="polite"
          >
            {zoomPercent(Math.round(scale * 100))}
          </span>
          <md-icon-button
            title={DAG_ZOOM_IN}
            aria-label={DAG_ZOOM_IN}
            disabled={!ready}
            onClick={() => zoomBy(1.25)}
          >
            <Icon name="zoom-in" size={18} />
          </md-icon-button>
          <span className="gf-dag-control-divider" aria-hidden="true" />
          <md-icon-button
            className="gf-dag-fit-control"
            title={DAG_ZOOM_FIT}
            aria-label={DAG_ZOOM_FIT}
            disabled={!ready}
            onClick={fit}
          >
            <Icon name="fit-screen" size={18} />
          </md-icon-button>
        </div>
      </div>
    </div>
  );
}
