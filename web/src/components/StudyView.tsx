import { useEffect, useId, useRef, useState } from "react";
import {
  STUDY_ARIA,
  STUDY_BIBLIOGRAPHY,
  STUDY_EMPTY_BIBLIOGRAPHY,
  STUDY_EMPTY_EXERCISES,
  STUDY_EMPTY_MATERIALS,
  STUDY_EMPTY_READINGS,
  STUDY_EMPTY_RECOMMENDED,
  STUDY_EXERCISES,
  STUDY_EXTERNAL_LINK,
  STUDY_MATERIALS,
  STUDY_NO_PREREQUISITES,
  STUDY_NO_PUBLIC_LINK,
  STUDY_PREREQUISITES,
  STUDY_READINGS,
  STUDY_RECOMMENDED,
  bibliographyCitation,
  bibliographyKindLabel,
  deckSlidePointer,
  exerciseKindLabel,
  materialKindLabel,
  weekDetail,
} from "../strings";
import type {
  BibliographyEntry,
  Course,
  Status,
  StudyItem,
  StudyMaterial,
  Topic,
  ViewData,
} from "../types";
import type { IconName } from "../icons";
import { polishedTopicLabel } from "../graph/dagLabels";
import { Collapse } from "./Collapse";
import { Icon } from "./Icon";
import { StatusIcon } from "./StatusIcon";

interface Props {
  course: Course;
  topic: Topic;
  view: ViewData;
  statuses: Record<string, Status>;
  onSelectTopic: (id: string) => void;
  hidden?: boolean;
}

interface SourcePillStyle {
  icon: IconName;
  tone: string;
}

const SOURCE_PILLS: Record<string, SourcePillStyle> = {
  book: { icon: "auto-stories", tone: "book" },
  open_textbook: { icon: "menu-book", tone: "textbook" },
  textbook: { icon: "menu-book", tone: "textbook" },
  course_notes: { icon: "sticky-note", tone: "notes" },
  documentation: { icon: "description", tone: "docs" },
  video: { icon: "smart-display", tone: "video" },
  website: { icon: "language", tone: "website" },
  tool: { icon: "handyman", tone: "tool" },
  practice_set: { icon: "edit-note", tone: "practice" },
  practice: { icon: "edit-note", tone: "practice" },
  past_exam: { icon: "assignment", tone: "exam" },
  quiz: { icon: "quiz", tone: "quiz" },
  lab: { icon: "science", tone: "lab" },
  slide: { icon: "slideshow", tone: "slide" },
  material: { icon: "folder", tone: "material" },
};

const DEFAULT_SOURCE_PILL: SourcePillStyle = {
  icon: "description",
  tone: "material",
};

function Section({
  title,
  count,
  empty,
  children,
}: {
  title: string;
  count: number;
  empty: string;
  children: React.ReactNode;
}) {
  return (
    <section className="gf-study-section">
      <div className="gf-study-section-head">
        <h3>{title}</h3>
        <span className="gf-study-section-count">{count}</span>
      </div>
      {count === 0 ? (
        <p className="gf-study-empty">{empty}</p>
      ) : (
        <div className="gf-study-list">{children}</div>
      )}
    </section>
  );
}

function itemMeta(item: StudyItem): string {
  const parts: string[] = [];
  if (item.source) parts.push(item.source);
  if (item.locator) parts.push(item.locator);
  return parts.join(", ");
}

function SourcePill({ kind, label }: { kind: string; label: string }) {
  const style = SOURCE_PILLS[kind] ?? DEFAULT_SOURCE_PILL;
  return (
    <span className={`gf-source-pill is-${style.tone}`}>
      <Icon
        name={style.icon}
        size={12}
        className="gf-source-pill-icon"
      />
      {label}
    </span>
  );
}

function RowMeta({
  kind,
  label,
  text,
}: {
  kind: string | null;
  label: string | null;
  text: string;
}) {
  if (!kind && !text) return null;
  return (
    <span className="gf-study-row-meta">
      {kind && label ? <SourcePill kind={kind} label={label} /> : null}
      {kind && text ? " " : null}
      {text}
    </span>
  );
}

function StudyItemRow({
  item,
  includeKind = false,
}: {
  item: StudyItem;
  includeKind?: boolean;
}) {
  const kind = includeKind && item.kind ? item.kind : null;
  const kindLabel = kind ? exerciseKindLabel(kind) : null;
  const meta = itemMeta(item);
  const body = (
    <>
      <span className="gf-study-row-copy">
        <span className="gf-study-row-title">{item.title}</span>
        <RowMeta kind={kind} label={kindLabel} text={meta} />
        {item.note && <span className="gf-study-row-note">{item.note}</span>}
      </span>
      {item.url ? (
        <Icon
          name="arrow-outward"
          size={16}
          className="gf-study-row-arrow"
        />
      ) : (
        <span className="gf-sr-only">{STUDY_NO_PUBLIC_LINK}</span>
      )}
      {item.url && (
        <span className="gf-sr-only">{STUDY_EXTERNAL_LINK}</span>
      )}
    </>
  );

  if (item.url) {
    return (
      <a
        className="gf-study-row"
        href={item.url}
        target="_blank"
        rel="noreferrer"
      >
        {body}
      </a>
    );
  }
  return <div className="gf-study-row">{body}</div>;
}

function MaterialRow({ material }: { material: StudyMaterial }) {
  const meta =
    material.slide_numbers.length > 0
      ? deckSlidePointer(material.slide_numbers)
      : "";
  return (
    <div className="gf-study-row">
      <span className="gf-study-row-copy">
        <span className="gf-study-row-title">{material.title}</span>
        <RowMeta
          kind={material.kind}
          label={materialKindLabel(material.kind)}
          text={meta}
        />
      </span>
    </div>
  );
}

function SourceRow({ entry }: { entry: BibliographyEntry }) {
  const meta = bibliographyCitation(entry);
  const body = (
    <>
      <span className="gf-study-row-copy">
        <span className="gf-study-row-title">{entry.title}</span>
        <RowMeta
          kind={entry.kind}
          label={bibliographyKindLabel(entry.kind)}
          text={meta}
        />
      </span>
      {entry.url ? (
        <Icon
          name="arrow-outward"
          size={16}
          className="gf-study-row-arrow"
        />
      ) : (
        <span className="gf-sr-only">{STUDY_NO_PUBLIC_LINK}</span>
      )}
      {entry.url && (
        <span className="gf-sr-only">{STUDY_EXTERNAL_LINK}</span>
      )}
    </>
  );

  if (entry.url) {
    return (
      <a
        className="gf-study-row gf-study-source"
        href={entry.url}
        target="_blank"
        rel="noreferrer"
      >
        {body}
      </a>
    );
  }
  return <div className="gf-study-row gf-study-source">{body}</div>;
}

export function StudyView({
  course,
  topic,
  view,
  statuses,
  onSelectTopic,
  hidden = false,
}: Props) {
  const [bibliographyOpen, setBibliographyOpen] = useState(false);
  const bibliographyId = useId();
  const scrollRef = useRef<HTMLDivElement>(null);
  const status = statuses[topic.id] ?? "Missing";
  const prerequisites = view.prerequisites[topic.id] ?? [];
  const bibliography = course.bibliography;
  const topicTitles = new Map(
    course.topics.map((item) => [item.id, item.title]),
  );

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [topic.id]);

  return (
    <div
      ref={scrollRef}
      className="gf-scroll"
      hidden={hidden}
      role="region"
      aria-label={STUDY_ARIA}
    >
      <article className="gf-page gf-reading-page gf-study">
        <header className="gf-study-head gf-reading-head">
          <h2 className="gf-page-title">
            {polishedTopicLabel(topic.id, topic.title)}
          </h2>
          <div className="gf-study-context">
            <div className="gf-study-meta">
              <span className="gf-study-meta-item">
                <Icon name="school" size={16} />
                {topic.sub_cpmk}
              </span>
              <span className="gf-study-meta-item">
                <Icon name="calendar-month" size={16} />
                {weekDetail(topic.week)}
              </span>
              <span
                className={`gf-study-meta-item is-${status.toLowerCase()}`}
              >
                <StatusIcon status={status} size={16} />
                {status}
              </span>
            </div>
            <div className="gf-study-prerequisites">
              <Icon
                name="account-tree"
                size={16}
                className="gf-study-prerequisites-icon"
              />
              <span className="gf-study-prerequisites-label">
                {STUDY_PREREQUISITES}
              </span>
              {prerequisites.length === 0 ? (
                <span className="gf-study-prerequisites-empty">
                  {STUDY_NO_PREREQUISITES}
                </span>
              ) : (
                <span className="gf-study-prerequisites-list">
                  {prerequisites.map((id) => {
                    const label = polishedTopicLabel(
                      id,
                      topicTitles.get(id) ?? view.labels[id] ?? id,
                    );
                    return (
                      <button
                        key={id}
                        type="button"
                        className="gf-study-prerequisite"
                        title={label}
                        onClick={() => onSelectTopic(id)}
                      >
                        {label}
                      </button>
                    );
                  })}
                </span>
              )}
            </div>
          </div>
        </header>

        <div className="gf-study-body">
          <Section
            title={STUDY_READINGS}
            count={topic.study.readings.length}
            empty={STUDY_EMPTY_READINGS}
          >
            {topic.study.readings.map((item) => (
              <StudyItemRow key={item.id} item={item} />
            ))}
          </Section>

          <Section
            title={STUDY_EXERCISES}
            count={topic.study.exercises.length}
            empty={STUDY_EMPTY_EXERCISES}
          >
            {topic.study.exercises.map((item) => (
              <StudyItemRow key={item.id} item={item} includeKind />
            ))}
          </Section>

          <Section
            title={STUDY_RECOMMENDED}
            count={topic.study.recommended.length}
            empty={STUDY_EMPTY_RECOMMENDED}
          >
            {topic.study.recommended.map((item) => (
              <StudyItemRow key={item.id} item={item} />
            ))}
          </Section>

          <Section
            title={STUDY_MATERIALS}
            count={topic.study.materials.length}
            empty={STUDY_EMPTY_MATERIALS}
          >
            {topic.study.materials.map((material) => (
              <MaterialRow key={material.key} material={material} />
            ))}
          </Section>

          <section className="gf-study-bibliography">
            <button
              type="button"
              className={`gf-study-bibliography-head${bibliographyOpen ? " is-open" : ""}`}
              onClick={() => setBibliographyOpen((value) => !value)}
              aria-expanded={bibliographyOpen}
              aria-controls={bibliographyId}
            >
              <Icon name="chevron-right" size={16} />
              <span>{STUDY_BIBLIOGRAPHY}</span>
              <span className="gf-study-bibliography-count">
                {bibliography.length}
              </span>
            </button>
            <Collapse
              open={bibliographyOpen}
              id={bibliographyId}
              className="gf-study-bibliography-body"
              innerClassName="gf-study-list"
            >
              {bibliography.length === 0 ? (
                <p className="gf-study-empty">{STUDY_EMPTY_BIBLIOGRAPHY}</p>
              ) : (
                bibliography.map((entry) => (
                  <SourceRow key={entry.id} entry={entry} />
                ))
              )}
            </Collapse>
          </section>
        </div>
      </article>
    </div>
  );
}
