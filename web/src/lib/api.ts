import { requestFailed } from "../strings";
import type {
  Course,
  CourseMeta,
  CourseStatuses,
  ProgressDocument,
  Status,
  ViewData,
} from "../types";

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    const detail =
      payload && typeof payload.detail === "string"
        ? payload.detail
        : requestFailed(response.status);
    throw new Error(detail);
  }
  return (await response.json()) as T;
}

export const api = {
  courses: () => request<{ courses: CourseMeta[] }>("/api/courses"),

  course: (courseId: string) =>
    request<Course>(`/api/courses/${encodeURIComponent(courseId)}`),

  view: (
    courseId: string,
    statuses: Record<string, Status>,
    selectedTopic: string,
  ) =>
    request<ViewData>(`/api/courses/${encodeURIComponent(courseId)}/view`, {
      method: "POST",
      body: JSON.stringify({
        statuses,
        selected_topic: selectedTopic,
      }),
    }),

  exportProgress: (courses: Record<string, CourseStatuses>) =>
    request<ProgressDocument>("/api/progress/export", {
      method: "POST",
      body: JSON.stringify({ courses }),
    }),

  importProgress: (document: string) =>
    request<{ courses: Record<string, CourseStatuses> }>(
      "/api/progress/import",
      { method: "POST", body: JSON.stringify({ document }) },
    ),
};
