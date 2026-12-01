import type { CourseMeta, CourseStatuses, Status } from "../types";

export interface ProgressCounts {
  total: number;
  covered: number;
  partial: number;
  missing: number;
  percent: number;
}

export interface CourseProgress {
  course: CourseMeta;
  counts: ProgressCounts;
}

export function statusesForTopics(
  topicIds: readonly string[],
  saved: Record<string, Status> = {},
): Record<string, Status> {
  return Object.fromEntries(
    topicIds.map((topicId) => [topicId, saved[topicId] ?? "Missing"]),
  );
}

export function buildExportRequest(
  courses: CourseMeta[],
  statusesByCourse: Record<string, Record<string, Status>>,
): Record<string, CourseStatuses> {
  return Object.fromEntries(
    courses.map((course) => [
      course.id,
      {
        statuses: statusesForTopics(
          course.topic_ids,
          statusesByCourse[course.id],
        ),
      },
    ]),
  );
}

export function countStatusChanges(
  current: Record<string, Record<string, Status>>,
  imported: Record<string, CourseStatuses>,
): number {
  let changed = 0;
  for (const [courseId, entry] of Object.entries(imported)) {
    const before = current[courseId] ?? {};
    for (const [topicId, status] of Object.entries(entry.statuses)) {
      if ((before[topicId] ?? "Missing") !== status) changed += 1;
    }
  }
  return changed;
}

export function summarizeProgress(
  topicIds: readonly string[],
  statuses: Record<string, Status> = {},
): ProgressCounts {
  const total = topicIds.length;
  let covered = 0;
  let partial = 0;

  for (const topicId of topicIds) {
    const status = statuses[topicId];
    if (status === "Covered") covered += 1;
    else if (status === "Partial") partial += 1;
  }

  const missing = total - covered - partial;
  return summarizeProgressFromCounts({ total, covered, partial, missing });
}

export function summarizeCourseProgress(
  courses: CourseMeta[],
  statusesByCourse: Record<string, Record<string, Status>>,
): CourseProgress[] {
  return courses.map((course) => ({
    course,
    counts: summarizeProgress(course.topic_ids, statusesByCourse[course.id]),
  }));
}

export function combineCourseProgress(
  courses: CourseProgress[],
): ProgressCounts {
  return summarizeProgressFromCounts(
    courses.reduce(
      (total, item) => ({
        total: total.total + item.counts.total,
        covered: total.covered + item.counts.covered,
        partial: total.partial + item.counts.partial,
        missing: total.missing + item.counts.missing,
      }),
      { total: 0, covered: 0, partial: 0, missing: 0 },
    ),
  );
}

function summarizeProgressFromCounts(
  counts: Omit<ProgressCounts, "percent">,
): ProgressCounts {
  const percent =
    counts.total === 0
      ? 0
      : counts.covered >= counts.total
        ? 100
        : Math.min(99, Math.floor((counts.covered / counts.total) * 100));
  return { ...counts, percent };
}
