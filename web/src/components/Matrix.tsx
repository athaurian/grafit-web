import { useEffect, useMemo, useRef } from "react";
import {
  MATRIX_BREAK,
  MATRIX_SUBTITLE,
  MATRIX_TITLE,
  MATRIX_TOPIC,
  MATRIX_WEEK,
  STATUS_LABEL,
  weekRange,
} from "../strings";
import type { Course, Status, Topic, ViewData } from "../types";
import { polishedTopicLabel } from "../graph/dagLabels";
import { Icon } from "./Icon";
import { StatusIcon } from "./StatusIcon";
import { SummaryAlerts } from "./SummaryAlerts";

interface Props {
  course: Course;
  view: ViewData;
  statuses: Record<string, Status>;
  selectedTopic: string;
  chainOnly: boolean;
  onSelectTopic: (id: string) => void;
  onInspect: (id: string) => void;
  hidden?: boolean;
}

type RowItem =
  | { kind: "topic"; topic: Topic }
  | { kind: "break"; from: number; to: number };

export function Matrix({
  course,
  view,
  statuses,
  selectedTopic,
  chainOnly,
  onSelectTopic,
  onInspect,
  hidden = false,
}: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const selectedRowRef = useRef<HTMLTableRowElement>(null);
  const previousSelectedTopic = useRef(selectedTopic);

  const chain = useMemo(() => new Set(Object.keys(view.chain)), [view.chain]);
  const rows = course.topics;

  const termBreak = useMemo(() => {
    const weeks = [...new Set(course.topics.map((topic) => topic.week))].sort(
      (a, b) => a - b,
    );
    for (let index = 1; index < weeks.length; index += 1) {
      if (weeks[index] - weeks[index - 1] > 1) {
        return {
          after: weeks[index - 1],
          from: weeks[index - 1] + 1,
          to: weeks[index] - 1,
        };
      }
    }
    return null;
  }, [course.topics]);

  const items = useMemo(() => {
    const sorted = [...rows].sort((a, b) => a.week - b.week);
    const result: RowItem[] = [];
    const showBreak =
      termBreak !== null &&
      sorted.some((topic) => topic.week <= termBreak.after) &&
      sorted.some((topic) => topic.week > termBreak.after);
    let inserted = false;
    for (const topic of sorted) {
      if (showBreak && !inserted && topic.week > termBreak.after) {
        result.push({ kind: "break", from: termBreak.from, to: termBreak.to });
        inserted = true;
      }
      result.push({ kind: "topic", topic });
    }
    return result;
  }, [rows, termBreak]);

  useEffect(() => {
    const previous = previousSelectedTopic.current;
    previousSelectedTopic.current = selectedTopic;
    if (previous === selectedTopic || hidden) return;

    const container = scrollRef.current;
    const row = selectedRowRef.current;
    if (!container || !row) return;

    const containerRect = container.getBoundingClientRect();
    const rowRect = row.getBoundingClientRect();
    const headerHeight =
      container.querySelector("thead")?.getBoundingClientRect().height ?? 0;
    const visibleTop = containerRect.top + headerHeight;

    if (rowRect.top < visibleTop) {
      container.scrollTop -= visibleTop - rowRect.top;
    } else if (rowRect.bottom > containerRect.bottom) {
      container.scrollTop += rowRect.bottom - containerRect.bottom;
    }
  }, [selectedTopic, hidden]);

  return (
    <div ref={scrollRef} className="gf-scroll" hidden={hidden}>
      <section className="gf-matrix-card" aria-labelledby="matrix-title">
        <div className="gf-matrix-head">
          <h2 id="matrix-title">{MATRIX_TITLE}</h2>
          <p className="gf-matrix-subtitle">{MATRIX_SUBTITLE}</p>
        </div>
        <SummaryAlerts view={view} onInspect={onInspect} />
        <table className="gf-table" role="table" aria-label={MATRIX_TITLE}>
          <colgroup>
            <col className="gf-col-week" />
            <col />
            <col className="gf-col-status" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">{MATRIX_WEEK}</th>
              <th scope="col">{MATRIX_TOPIC}</th>
              <th scope="col">{STATUS_LABEL}</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              if (item.kind === "break") {
                return (
                  <tr className="gf-break-row" key={`break-${item.from}`}>
                    <td colSpan={3}>
                      <span className="gf-break-label">
                        <span className="gf-break-week">
                          {weekRange(item.from, item.to)}
                        </span>
                        <Icon name="event-busy" size={14} />
                        {MATRIX_BREAK}
                      </span>
                    </td>
                  </tr>
                );
              }
              const { topic } = item;
              const status = statuses[topic.id] ?? "Missing";
              const selected = topic.id === selectedTopic;
              const dimmed =
                chainOnly && !chain.has(topic.id) && topic.id !== selectedTopic;
              return (
                <tr
                  key={topic.id}
                  ref={selected ? selectedRowRef : undefined}
                  className={`${selected ? "is-selected" : ""}${dimmed ? " is-dimmed" : ""}`.trim()}
                  onClick={() => onSelectTopic(topic.id)}
                  onKeyDown={(event) => {
                    if (event.target !== event.currentTarget) return;
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onSelectTopic(topic.id);
                    }
                  }}
                  tabIndex={0}
                  aria-selected={selected}
                >
                  <td>
                    <span className="gf-week">{topic.week}</span>
                  </td>
                  <td>
                    <span className="gf-topic">
                      {polishedTopicLabel(topic.id, topic.title)}
                      <span className="gf-sub">{topic.sub_cpmk}</span>
                    </span>
                  </td>
                  <td>
                    <span
                      className={`gf-matrix-status is-${status.toLowerCase()}`}
                      role="img"
                      aria-label={`${STATUS_LABEL}: ${status}`}
                      title={`${STATUS_LABEL}: ${status}`}
                    >
                      <StatusIcon status={status} size={16} />
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}
