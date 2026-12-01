import { useEffect, useMemo, useRef, useState } from "react";
import type { MdDialog } from "@material/web/dialog/dialog.js";
import {
  getDialogCloseAnimation,
  getDialogOpenAnimation,
} from "../theme/dialogMotion";
import {
  QUICK_CLOSE,
  QUICK_HEADLINE,
  QUICK_NAVIGATE,
  QUICK_NO_MATCH,
  QUICK_OPEN,
  QUICK_RESULTS_ARIA,
  QUICK_SEARCH,
  STATUS_CLOSE_KEY,
} from "../strings";
import type { CourseMeta, Status } from "../types";
import { polishedTopicLabel } from "../graph/dagLabels";
import { useDismissLayer } from "./DismissalProvider";
import { Icon } from "./Icon";
import { StatusIcon } from "./StatusIcon";

interface Props {
  open: boolean;
  courses: CourseMeta[];
  statusesByCourse: Record<string, Record<string, Status>>;
  activeCourseId?: string | null;
  onClose: () => void;
  onSelect: (topicId: string) => void;
}

function score(query: string, label: string): number {
  const needle = query.trim().toLowerCase();
  const text = label.toLowerCase();
  if (!needle) return 1;
  if (text.startsWith(needle)) return 3;
  if (text.includes(needle)) return 2;
  let index = 0;
  for (const char of text) {
    if (index < needle.length && char === needle[index]) index += 1;
  }
  return index === needle.length ? 1 : 0;
}

// Treat subpixel remainders as the edge so the cue does not linger there.
const EDGE_EPSILON = 0.5;

export function hasMoreAbove(scrollTop: number): boolean {
  return scrollTop > EDGE_EPSILON;
}

export function hasMoreBelow(
  scrollTop: number,
  clientHeight: number,
  scrollHeight: number,
): boolean {
  return scrollTop + clientHeight < scrollHeight - EDGE_EPSILON;
}

export function QuickSwitcher({
  open,
  courses,
  statusesByCourse,
  activeCourseId,
  onClose,
  onSelect,
}: Props) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const dialogRef = useRef<HTMLElement>(null);
  const inputRef = useRef<HTMLElement>(null);
  const openRef = useRef(open);
  const onCloseRef = useRef(onClose);
  const transitionRef = useRef<Promise<void>>(Promise.resolve());
  const closePromiseRef = useRef<Promise<void> | null>(null);
  const expectedCloseRef = useRef(false);
  const listRef = useRef<HTMLDivElement>(null);
  const [moreAbove, setMoreAbove] = useState(false);
  const [moreBelow, setMoreBelow] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);

  openRef.current = open;
  onCloseRef.current = onClose;

  useDismissLayer(open || dialogOpen, onClose);

  useEffect(() => {
    const dialog = dialogRef.current;
    const viewport = window.visualViewport;
    if (!dialog || !viewport) return;
    const syncViewport = () => {
      dialog.style.setProperty("--gf-visible-height", `${viewport.height}px`);
      dialog.style.setProperty("--gf-visible-top", `${viewport.offsetTop}px`);
    };
    syncViewport();
    viewport.addEventListener("resize", syncViewport);
    viewport.addEventListener("scroll", syncViewport);
    return () => {
      viewport.removeEventListener("resize", syncViewport);
      viewport.removeEventListener("scroll", syncViewport);
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current as MdDialog | null;
    if (!dialog) return;
    dialog.setAttribute("aria-label", QUICK_SEARCH);
    dialog.getOpenAnimation = getDialogOpenAnimation;
    dialog.getCloseAnimation = getDialogCloseAnimation;

    const handleOpened = () => {
      setDialogOpen(true);
      inputRef.current?.focus();
    };
    const handleClose = () => {
      if (closePromiseRef.current) return;
      closePromiseRef.current = new Promise((resolve) => {
        dialog.addEventListener(
          "closed",
          () => {
            closePromiseRef.current = null;
            resolve();
          },
          { once: true },
        );
      });
    };
    const handleClosed = () => {
      setDialogOpen(false);
      if (!expectedCloseRef.current) onCloseRef.current();
    };

    dialog.addEventListener("opened", handleOpened);
    dialog.addEventListener("close", handleClose);
    dialog.addEventListener("closed", handleClosed);
    return () => {
      dialog.removeEventListener("opened", handleOpened);
      dialog.removeEventListener("close", handleClose);
      dialog.removeEventListener("closed", handleClosed);
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current as MdDialog | null;
    if (!dialog) return;

    const syncDialog = async () => {
      await dialog.updateComplete;
      if (!dialog.isConnected) return;
      const nativeDialog = dialog.shadowRoot?.querySelector("dialog");
      if (!nativeDialog) return;

      if (openRef.current) {
        if (closePromiseRef.current) await closePromiseRef.current;
        if (!openRef.current || !dialog.isConnected) return;
        if (!nativeDialog.open) await dialog.show();
      } else if (nativeDialog.open) {
        if (closePromiseRef.current) {
          await closePromiseRef.current;
        } else {
          expectedCloseRef.current = true;
          try {
            await dialog.close();
          } finally {
            expectedCloseRef.current = false;
          }
        }
      }
    };

    transitionRef.current = transitionRef.current.then(syncDialog, syncDialog);
  }, [open]);

  const entries = useMemo(
    () =>
      courses.flatMap((course, courseIndex) =>
        course.topic_ids.map((id, topicIndex) => ({
          id,
          courseId: course.id,
          label: polishedTopicLabel(id, course.topic_labels?.[id] ?? id),
          courseCode: course.code,
          status: statusesByCourse[course.id]?.[id] ?? "Missing",
          courseIndex,
          topicIndex,
          active: course.id === activeCourseId,
        })),
      ),
    [courses, statusesByCourse, activeCourseId],
  );

  const results = useMemo(() => {
    const scored = entries.map((entry) => ({
      ...entry,
      value: score(query, entry.label),
    }));
    const best = Math.max(0, ...scored.map((item) => item.value));
    return scored
      .filter((item) => item.value > 0 && (best < 2 || item.value >= 2))
      .sort(
        (a, b) =>
          b.value - a.value ||
          Number(b.active) - Number(a.active) ||
          a.courseIndex - b.courseIndex ||
          a.topicIndex - b.topicIndex,
      )
      .slice(0, 12);
  }, [entries, query]);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;

    let frame = 0;
    const update = () => {
      frame = 0;
      setMoreAbove(hasMoreAbove(list.scrollTop));
      setMoreBelow(
        hasMoreBelow(list.scrollTop, list.clientHeight, list.scrollHeight),
      );
    };
    const schedule = () => {
      if (frame) return;
      if (typeof requestAnimationFrame !== "function") {
        update();
        return;
      }
      frame = requestAnimationFrame(update);
    };

    update();
    list.addEventListener("scroll", schedule, { passive: true });
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(schedule);
    observer?.observe(list);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      list.removeEventListener("scroll", schedule);
      observer?.disconnect();
    };
  }, [open, query, results.length]);

  useEffect(() => {
    setIndex(0);
  }, [query, activeCourseId]);

  function handleKeyDown(event: React.KeyboardEvent<HTMLElement>) {
    if (event.key === "ArrowDown" && results.length > 0) {
      event.preventDefault();
      setIndex((value) => (value + 1) % results.length);
    } else if (event.key === "ArrowUp" && results.length > 0) {
      event.preventDefault();
      setIndex((value) => (value - 1 + results.length) % results.length);
    } else if (event.key === "Enter" && results.length > 0) {
      event.preventDefault();
      const selected = results[index] ?? results[0];
      if (selected) onSelect(selected.id);
    }
  }

  return (
    <md-dialog ref={dialogRef} id="switcher-dialog" class="gf-command-dialog">
      <div slot="content" className="gf-dialog-body">
        <div className="gf-switch-field-wrap">
          <md-outlined-text-field
            ref={inputRef}
            class="gf-switch-field"
            label={QUICK_HEADLINE}
            value={query}
            onInput={(event: React.FormEvent<HTMLElement>) =>
              setQuery((event.target as HTMLInputElement).value)
            }
            onKeyDown={handleKeyDown}
          >
            <span slot="leading-icon">
              <Icon name="search" size={20} />
            </span>
          </md-outlined-text-field>
        </div>
        <div
          ref={listRef}
          className={`gf-switch-list${moreAbove ? " has-more-above" : ""}${moreBelow ? " has-more-below" : ""}`}
          role="listbox"
          aria-label={QUICK_RESULTS_ARIA}
        >
          {results.map((result, position) => (
            <button
              key={`${result.courseId}:${result.id}`}
              type="button"
              role="option"
              aria-selected={position === index}
              className={`gf-switch-row${position === index ? " is-active" : ""}`}
              onMouseEnter={() => setIndex(position)}
              onClick={() => onSelect(result.id)}
            >
              <StatusIcon status={result.status} size={16} />
              <span className="gf-switch-label">{result.label}</span>
              <span className="gf-switch-course">{result.courseCode}</span>
            </button>
          ))}
          {results.length === 0 && (
            <p className="gf-empty">{QUICK_NO_MATCH}</p>
          )}
        </div>
        <div className="gf-modal-foot">
          <span className="gf-kbd">↑↓</span>
          <span>{QUICK_NAVIGATE}</span>
          <span className="gf-kbd">
            <Icon name="keyboard-return" size={12} />
          </span>
          <span>{QUICK_OPEN}</span>
          <span className="gf-kbd">{STATUS_CLOSE_KEY}</span>
          <span>{QUICK_CLOSE}</span>
        </div>
      </div>
    </md-dialog>
  );
}
