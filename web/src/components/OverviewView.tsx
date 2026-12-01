import { useEffect, useRef, useState } from "react";
import type { MdDialog } from "@material/web/dialog/dialog.js";
import { api } from "../lib/api";
import {
  getDialogCloseAnimation,
  getDialogOpenAnimation,
} from "../theme/dialogMotion";
import {
  buildExportRequest,
  combineCourseProgress,
  countStatusChanges,
  statusesForTopics,
  summarizeCourseProgress,
} from "../lib/progress";
import {
  PROGRESS_ARIA,
  PROGRESS_CONFIRM_ACTION,
  PROGRESS_CONFIRM_CANCEL,
  PROGRESS_CONFIRM_LOAD_TITLE,
  PROGRESS_CONFIRM_RESET_TITLE,
  PROGRESS_COURSES,
  PROGRESS_CURRENT,
  PROGRESS_EMPTY,
  PROGRESS_EXPORT,
  PROGRESS_EXPORTED,
  PROGRESS_LOAD,
  PROGRESS_MANAGE_DATA,
  PROGRESS_OPEN,
  PROGRESS_OVERALL,
  PROGRESS_RESET,
  PROGRESS_RESET_DONE,
  PROGRESS_STORAGE,
  progressConfirmLoadBody,
  progressConfirmResetBody,
  progressDataScope,
  progressImportSummary,
  progressStartedLabel,
  progressTopicsCovered,
} from "../strings";
import type { CourseMeta, Status } from "../types";
import { useDismissLayer } from "./DismissalProvider";
import { Icon } from "./Icon";
import { ProgressMeter, ProgressSummary } from "./ProgressSummary";
import { StatusIcon } from "./StatusIcon";

interface Props {
  courses: CourseMeta[];
  course: CourseMeta;
  statusesByCourse: Record<string, Record<string, Status>>;
  onOpenCourse: (id: string) => void;
  onImported: (statusesByCourse: Record<string, Record<string, Status>>) => void;
  onReset: () => void;
  onClose: () => void;
}

interface Notice {
  text: string;
  ok: boolean;
}

type Confirmation = "load" | "reset";

export function OverviewView({
  courses,
  course,
  statusesByCourse,
  onOpenCourse,
  onImported,
  onReset,
  onClose,
}: Props) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLElement>(null);

  useDismissLayer(true, onClose);
  const courseProgress = summarizeCourseProgress(courses, statusesByCourse);
  const overall = combineCourseProgress(courseProgress);
  const started = courseProgress.filter(
    ({ counts }) => counts.covered + counts.partial > 0,
  ).length;
  const confirmTitle =
    confirmation === "reset"
      ? PROGRESS_CONFIRM_RESET_TITLE
      : PROGRESS_CONFIRM_LOAD_TITLE;
  const confirmBody =
    confirmation === "reset"
      ? progressConfirmResetBody()
      : progressConfirmLoadBody();

  useEffect(() => {
    const dialog = dialogRef.current as MdDialog | null;
    if (!dialog) return;
    dialog.getOpenAnimation = getDialogOpenAnimation;
    dialog.getCloseAnimation = getDialogCloseAnimation;
    const handleClosed = () => setConfirmation(null);
    dialog.addEventListener("closed", handleClosed);
    return () => dialog.removeEventListener("closed", handleClosed);
  }, []);

  useEffect(() => {
    if (!confirmation) return;
    const dialog = dialogRef.current as MdDialog | null;
    if (!dialog || dialog.open || dialog.hasAttribute("open")) return;
    void dialog.show?.();
  }, [confirmation]);

  function closeConfirmation() {
    const dialog = dialogRef.current as MdDialog | null;
    if (dialog?.open || dialog?.hasAttribute("open")) {
      void dialog.close?.();
    }
  }

  useDismissLayer(confirmation !== null, closeConfirmation);

  function confirmAction() {
    if (!confirmation) return;
    const action = confirmation;
    closeConfirmation();
    if (action === "load") {
      fileRef.current?.click();
      return;
    }
    onReset();
    setNotice({ text: PROGRESS_RESET_DONE, ok: true });
  }

  async function handleExport() {
    try {
      const progressDocument = await api.exportProgress(
        buildExportRequest(courses, statusesByCourse),
      );
      const blob = new Blob([JSON.stringify(progressDocument, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "grafit-progress.json";
      anchor.click();
      URL.revokeObjectURL(url);
      setNotice({ text: PROGRESS_EXPORTED, ok: true });
    } catch (error) {
      setNotice({ text: (error as Error).message, ok: false });
    }
  }

  async function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const result = await api.importProgress(await file.text());
      const imported = Object.fromEntries(
        Object.entries(result.courses).map(([courseId, entry]) => {
          const courseMeta = courses.find((item) => item.id === courseId);
          return [
            courseId,
            courseMeta
              ? statusesForTopics(courseMeta.topic_ids, entry.statuses)
              : entry.statuses,
          ];
        }),
      );
      onImported(imported);
      const changed = countStatusChanges(statusesByCourse, result.courses);
      setNotice({
        text: progressImportSummary(changed, Object.keys(imported).length),
        ok: true,
      });
    } catch (error) {
      setNotice({ text: (error as Error).message, ok: false });
    }
  }

  return (
    <div
      className="gf-scroll"
      role="region"
      aria-label={PROGRESS_ARIA}
    >
      <article className="gf-page gf-progress-page">
        <section aria-labelledby="progress-overall-title">
          <div className="gf-progress-section-head">
            <h2 id="progress-overall-title">{PROGRESS_OVERALL}</h2>
            <span>{progressTopicsCovered(overall.covered, overall.total)}</span>
          </div>
          <ProgressSummary counts={overall} />
        </section>

        <section
          className="gf-progress-courses"
          aria-labelledby="progress-courses-title"
        >
          <div className="gf-progress-section-head">
            <h2 id="progress-courses-title">{PROGRESS_COURSES}</h2>
            <span>{progressStartedLabel(started, courses.length)}</span>
          </div>
          {courseProgress.length > 0 ? (
            <div className="gf-course-progress-grid">
              {courseProgress.map(({ course: item, counts }) => (
                <button
                  key={item.id}
                  type="button"
                  className={`gf-course-progress-card${item.id === course.id ? " is-current" : ""}`}
                  aria-current={item.id === course.id ? "true" : undefined}
                  aria-label={`${PROGRESS_OPEN} ${item.name}${item.id === course.id ? `, ${PROGRESS_CURRENT}` : ""}, ${counts.percent}% covered`}
                  onClick={() => onOpenCourse(item.id)}
                >
                  <Icon
                    name="route"
                    size={20}
                    className="gf-course-progress-open"
                  />
                  <span className="gf-course-progress-identity">
                    <span className="gf-course-progress-name">
                      <strong>{item.name}</strong>
                    </span>
                    <span className="gf-course-progress-term">{item.term}</span>
                  </span>
                  <span className="gf-course-progress-counts">
                    {([
                      ["Covered", counts.covered],
                      ["Partial", counts.partial],
                      ["Missing", counts.missing],
                    ] as const).map(([status, value]) => (
                      <span
                        key={status}
                        className={`gf-course-progress-count is-${status.toLowerCase()}`}
                        aria-label={`${status}: ${value}`}
                        title={`${status}: ${value}`}
                      >
                        <StatusIcon status={status} size={14} />
                        <span className="gf-course-progress-count-value">
                          {value}
                        </span>
                        <span
                          className="gf-course-progress-count-label"
                          aria-hidden="true"
                        >
                          {status}
                        </span>
                      </span>
                    ))}
                  </span>
                  <span className="gf-course-progress-percent">
                    {counts.percent}
                    <span>%</span>
                  </span>
                  <ProgressMeter counts={counts} />
                </button>
              ))}
            </div>
          ) : (
            <p className="gf-progress-empty">{PROGRESS_EMPTY}</p>
          )}
        </section>

        <section
          className="gf-progress-manage"
          aria-labelledby="progress-manage-title"
        >
          <div className="gf-progress-manage-summary">
            <h2 id="progress-manage-title" className="gf-progress-manage-label">
              {PROGRESS_MANAGE_DATA}
            </h2>
          </div>
          <div className="gf-progress-data">
            <p className="gf-progress-data-scope">{progressDataScope()}</p>
            <div className="gf-progress-actions">
              <md-outlined-button onClick={handleExport}>
                <span slot="icon">
                  <Icon name="download" size={16} />
                </span>
                {PROGRESS_EXPORT}
              </md-outlined-button>
              <md-outlined-button onClick={() => setConfirmation("load")}>
                <span slot="icon">
                  <Icon name="upload" size={16} />
                </span>
                {PROGRESS_LOAD}
              </md-outlined-button>
              <md-outlined-button
                className="gf-danger-btn"
                onClick={() => setConfirmation("reset")}
              >
                <span slot="icon">
                  <Icon name="restart-alt" size={16} />
                </span>
                {PROGRESS_RESET}
              </md-outlined-button>
              <input
                ref={fileRef}
                className="gf-file"
                type="file"
                accept="application/json,.json"
                onChange={handleFile}
              />
            </div>
            {notice && (
              <p
                className={`gf-msg${notice.ok ? "" : " is-error"}`}
                role={notice.ok ? "status" : "alert"}
              >
                {notice.text}
              </p>
            )}
          </div>
        </section>

        <p className="gf-progress-storage">{PROGRESS_STORAGE}</p>
      </article>

      <md-dialog
        ref={dialogRef}
        id="progress-confirm-dialog"
        class="gf-confirm-dialog"
        aria-labelledby="progress-confirm-title"
        aria-describedby="progress-confirm-body"
      >
        <h2
          slot="headline"
          id="progress-confirm-title"
          className="gf-dialog-head"
        >
          {confirmTitle}
        </h2>
        <div
          slot="content"
          id="progress-confirm-body"
          className="gf-dialog-body gf-confirm-body"
        >
          {confirmBody}
        </div>
        <div slot="actions" className="gf-confirm-actions">
          <md-text-button
            class="gf-dialog-cancel"
            onClick={closeConfirmation}
          >
            {PROGRESS_CONFIRM_CANCEL}
          </md-text-button>
          <md-text-button
            class={`gf-dialog-confirm${confirmation === "reset" ? " gf-danger-text-btn" : ""}`}
            onClick={confirmAction}
          >
            {confirmation === "reset"
              ? PROGRESS_CONFIRM_ACTION
              : PROGRESS_LOAD}
          </md-text-button>
        </div>
      </md-dialog>
    </div>
  );
}
