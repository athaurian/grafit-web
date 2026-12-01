import { useEffect, useId, useRef, useState } from "react";
import {
  DETAIL_ARIA,
  DETAIL_AUDIT_STATUS,
  DETAIL_CLOSE,
  DETAIL_NO,
  DETAIL_NO_DEPENDENTS,
  DETAIL_NO_PREREQUISITES,
  DETAIL_OPEN_STUDY,
  DETAIL_PREREQUISITES,
  DETAIL_PUBLICATION_READY,
  DETAIL_REVIEWED,
  DETAIL_SCOPE,
  DETAIL_TRANSPARENCY,
  DETAIL_UNLOCKS,
  DETAIL_YES,
  auditStatusLabel,
  sourceFootnote,
  STATUS_LABEL,
  weekDetail,
} from "../strings";
import {
  type Course,
  type Status,
  type Topic,
  type ViewData,
} from "../types";
import { polishedTopicLabel } from "../graph/dagLabels";
import { Collapse } from "./Collapse";
import { useDismissLayer } from "./DismissalProvider";
import { Icon } from "./Icon";
import { StatusIcon } from "./StatusIcon";
import { StatusMenu } from "./StatusMenu";

interface Props {
  course: Course;
  topic: Topic;
  view: ViewData;
  statuses: Record<string, Status>;
  onSelectTopic: (id: string) => void;
  onStatusChange: (id: string, status: Status) => void;
  onClose: () => void;
  onOpenStudy: () => void;
}

function Section({
  title,
  count,
  defaultOpen = false,
  children,
}: {
  title: string;
  count?: number;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <section className="gf-section">
      <button
        type="button"
        className={`gf-section-head${open ? " is-open" : ""}`}
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={id}
      >
        <Icon name="chevron-right" size={16} />
        <span>{title}</span>
        {count !== undefined && <span className="gf-section-count">{count}</span>}
      </button>
      <Collapse open={open} id={id} className="gf-section-body">
        {children}
      </Collapse>
    </section>
  );
}

function Line({
  icon,
  label,
  value,
  stacked = false,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  stacked?: boolean;
}) {
  return (
    <div className={`gf-line${stacked ? " is-stacked" : ""}`}>
      {icon}
      <span className="gf-line-label">{label}</span>
      <span className="gf-line-value">{value}</span>
    </div>
  );
}

export function TransparencyDetails({
  course,
  topic,
}: Pick<Props, "course" | "topic">) {
  const reference = topic.reference;
  return (
    <div className="gf-transparency">
      <Line
        icon={<Icon name="description" size={16} />}
        label={DETAIL_SCOPE}
        value={course.source_scope_label}
        stacked
      />
      <Line
        icon={<Icon name="verified-user" size={16} />}
        label={DETAIL_AUDIT_STATUS}
        value={auditStatusLabel(course.audit_status)}
      />
      <Line
        icon={<Icon name="calendar-month" size={16} />}
        label={DETAIL_REVIEWED}
        value={course.reviewed_on}
      />
      <Line
        icon={<Icon name="publish" size={16} />}
        label={DETAIL_PUBLICATION_READY}
        value={reference.publication_ready ? DETAIL_YES : DETAIL_NO}
      />
      <p className="gf-footnote">
        {sourceFootnote(reference.provenance)}
      </p>
    </div>
  );
}

export function DetailPanel({
  course,
  topic,
  view,
  statuses,
  onSelectTopic,
  onStatusChange,
  onClose,
  onOpenStudy,
}: Props) {
  const statusMenuRef = useRef<HTMLElement>(null);
  const statusMenuAnchor = useRef<HTMLElement | null>(null);
  const restoreStatusMenuFocus = useRef(false);
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const topicTitles = new Map(
    course.topics.map((item) => [item.id, item.title]),
  );

  useEffect(() => {
    const menu = statusMenuRef.current;
    if (!menu) return;
    const handleOpened = () => setStatusMenuOpen(true);
    const handleClosed = () => {
      setStatusMenuOpen(false);
      if (!restoreStatusMenuFocus.current) return;
      restoreStatusMenuFocus.current = false;
      const anchor = statusMenuAnchor.current;
      if (anchor?.isConnected) anchor.focus();
    };
    menu.addEventListener("opened", handleOpened);
    menu.addEventListener("closed", handleClosed);
    return () => {
      menu.removeEventListener("opened", handleOpened);
      menu.removeEventListener("closed", handleClosed);
    };
  }, []);

  useDismissLayer(statusMenuOpen, closeStatusMenu);

  const prerequisites = view.prerequisites[topic.id] ?? [];
  const dependents = view.dependents[topic.id] ?? [];
  const status = statuses[topic.id] ?? "Missing";

  function closeStatusMenu() {
    restoreStatusMenuFocus.current = true;
    (statusMenuRef.current as { close?: () => void } | null)?.close?.();
  }

  function openStatusMenu(event: React.MouseEvent<HTMLButtonElement>) {
    const menu = statusMenuRef.current as HTMLElement & {
      anchorElement?: HTMLElement;
      open?: boolean;
      show?: () => void;
      close?: () => void;
    };
    if (!menu) return;
    if (menu.open || menu.hasAttribute("open")) {
      closeStatusMenu();
      return;
    }
    statusMenuAnchor.current = event.currentTarget;
    menu.anchorElement = event.currentTarget;
    menu.show?.();
    setStatusMenuOpen(true);
  }

  function chooseStatus(next: Status) {
    onStatusChange(topic.id, next);
    closeStatusMenu();
  }

  return (
    <aside
      id="detail-panel"
      className="gf-detail"
      aria-label={DETAIL_ARIA}
    >
      <div className="gf-detail-top">
        <div className="gf-detail-title">
          <span>{polishedTopicLabel(topic.id, topic.title)}</span>
        </div>
        <md-icon-button
          className="gf-panel-close"
          title={DETAIL_CLOSE}
          aria-label={DETAIL_CLOSE}
          onClick={onClose}
        >
          <Icon name="close" size={18} />
        </md-icon-button>
      </div>
      <p className="gf-detail-sub">
        {weekDetail(topic.week)}
      </p>

      <div className="gf-detail-status">
        <span className="gf-detail-status-label">{STATUS_LABEL}</span>
        <button
          type="button"
          className={`gf-status-trigger is-${status.toLowerCase()}`}
          onClick={openStatusMenu}
          aria-haspopup="menu"
          aria-label={`${STATUS_LABEL}: ${status}`}
        >
          <StatusIcon status={status} />
          <span>{status}</span>
          <Icon
            name="keyboard-arrow-down"
            size={14}
            className="gf-status-caret"
          />
        </button>
      </div>

      <md-outlined-button className="gf-detail-study" onClick={onOpenStudy}>
        <Icon slot="icon" name="menu-book" size={18} />
        {DETAIL_OPEN_STUDY}
      </md-outlined-button>

      <Section
        title={DETAIL_PREREQUISITES}
        count={prerequisites.length}
        defaultOpen
      >
        {prerequisites.length === 0 ? (
          <p className="gf-footnote">{DETAIL_NO_PREREQUISITES}</p>
        ) : (
          prerequisites.map((id, index) => (
            <button
              key={`${id}:${index}`}
              type="button"
              className="gf-line gf-link-line"
              onClick={() => onSelectTopic(id)}
            >
              <Icon name="arrow-back" size={16} />
              <span className="gf-link-row">
                {polishedTopicLabel(
                  id,
                  topicTitles.get(id) ?? view.labels[id] ?? id,
                )}
              </span>
            </button>
          ))
        )}
      </Section>

      <Section title={DETAIL_UNLOCKS} count={dependents.length}>
        {dependents.length === 0 ? (
          <p className="gf-footnote">{DETAIL_NO_DEPENDENTS}</p>
        ) : (
          dependents.map((id, index) => (
            <button
              key={`${id}:${index}`}
              type="button"
              className="gf-line gf-link-line"
              onClick={() => onSelectTopic(id)}
            >
              <Icon name="arrow-forward" size={16} />
              <span className="gf-link-row">
                {polishedTopicLabel(
                  id,
                  topicTitles.get(id) ?? view.labels[id] ?? id,
                )}
              </span>
            </button>
          ))
        )}
      </Section>

      <Section title={DETAIL_TRANSPARENCY}>
        <TransparencyDetails course={course} topic={topic} />
      </Section>

      <StatusMenu
        ref={statusMenuRef}
        current={status}
        onSelect={chooseStatus}
      />
    </aside>
  );
}
