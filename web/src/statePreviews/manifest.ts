export interface PreviewMeta {
  id: string;
  group: string;
  title: string;
  description: string;
  compact?: boolean;
}

export interface StaticPreviewMeta extends PreviewMeta {
  bodyHtml: string;
}

export const REACT_PREVIEWS = [
  {
    id: "boot-loading",
    group: "Full page",
    title: "Boot loading",
    description:
      "The full viewport loading state before the course list arrives.",
  },
  {
    id: "boot-error",
    group: "Full page",
    title: "Boot error",
    description:
      "The shared error page shown when the course list cannot load or returns no courses.",
  },
  {
    id: "not-found",
    group: "Full page",
    title: "Page not found",
    description: "The custom 404 page served for unmatched non-API paths.",
  },
  {
    id: "error-preview",
    group: "Full page",
    title: "Error preview route",
    description:
      "The direct /error.html route, which uses the same error page as a failed boot.",
  },
  {
    id: "header-loading",
    group: "Loading",
    title: "Header loading fallback",
    description:
      "The course header while the selected course name is still unavailable.",
  },
  {
    id: "view-loading-matrix",
    group: "Loading",
    title: "Matrix view loading",
    description:
      "The Matrix skeleton with two shimmer bars and Loading Grafit text.",
  },
  {
    id: "view-loading-graph",
    group: "Loading",
    title: "Graph view loading",
    description:
      "The graph viewport skeleton before a view response is available.",
  },
  {
    id: "view-loading-study",
    group: "Loading",
    title: "Study view loading",
    description:
      "The reading-page skeleton with title, meta, and body shimmer bars.",
  },
  {
    id: "detail-loading",
    group: "Loading",
    title: "Details loading",
    description:
      "The Details panel placeholder while course, topic, view, or statuses are incomplete.",
  },
  {
    id: "status-pending",
    group: "Loading",
    title: "Status bar pending",
    description:
      "The Updating view status used while a view refresh is in flight.",
  },
  {
    id: "graph-measuring",
    group: "Loading",
    title: "Graph measuring",
    description:
      "The internal graph skeleton shown while fonts, canvas text, layout, and viewport measurements settle.",
  },
  {
    id: "content-error",
    group: "Error",
    title: "Content error",
    description:
      "A course load failure with the full pane error, pending status bar, and Details placeholder.",
  },
  {
    id: "content-error-compact",
    compact: true,
    group: "Error",
    title: "Content error banner",
    description:
      "The compact floating content error banner with Retry over the content error pane.",
  },
  {
    id: "content-error-stale",
    group: "Error",
    title: "Stale content with error",
    description:
      "A failed view refresh after a successful view, leaving the old Matrix content visible with a status bar error.",
  },
  {
    id: "content-error-stale-compact",
    compact: true,
    group: "Error",
    title: "Stale content error banner",
    description:
      "The compact floating content error banner over stale Matrix content.",
  },
  {
    id: "storage-error",
    group: "Error",
    title: "Storage error",
    description:
      "The status bar warning when progress cannot be written to localStorage.",
  },
  {
    id: "storage-error-compact",
    compact: true,
    group: "Error",
    title: "Storage error banner",
    description:
      "The compact floating storage warning when progress cannot be saved.",
  },
  {
    id: "graph-measurement-error",
    group: "Error",
    title: "Graph measurement error",
    description:
      "The graph viewport error when text measurement is unavailable.",
  },
  {
    id: "overview-data-error",
    group: "Error",
    title: "Overview data operation error",
    description:
      "The inline error notice inside Manage data after an export or import failure.",
  },
  {
    id: "view-validation-error",
    group: "Error",
    title: "View validation errors",
    description:
      "Backend validation errors rendered above the Matrix table.",
  },
  {
    id: "warning-mixed",
    group: "Error",
    title: "Mixed validation errors and warnings",
    description:
      "Matrix notices with validation errors, a warning group, and the collapsed warning summary.",
  },
  {
    id: "warning-single",
    group: "Warning",
    title: "Single prerequisite warning",
    description:
      "One standalone warning row with coverage copy and an Inspect action.",
  },
  {
    id: "warning-multiple-collapsed",
    group: "Warning",
    title: "Multiple warnings collapsed",
    description:
      "The collapsed prerequisite warning group with a Review summary.",
  },
  {
    id: "warning-multiple-expanded",
    group: "Warning",
    title: "Multiple warnings expanded",
    description:
      "The expanded prerequisite warning list with one bullet row per warning.",
  },
  {
    id: "sidebar-no-match",
    group: "Empty",
    title: "Course list no matches",
    description: "The Course list filter result with no matching courses.",
  },
  {
    id: "quick-search-no-match",
    group: "Empty",
    title: "Quick search no matches",
    description: "The quick search dialog with no fuzzy matches.",
  },
  {
    id: "overview-no-courses",
    group: "Empty",
    title: "Overview no courses",
    description:
      "The Overview Courses section without course progress entries.",
  },
  {
    id: "overview-zero-progress",
    group: "Empty",
    title: "Overview zero progress",
    description:
      "The Overview summary and course cards when every topic is Missing.",
  },
  {
    id: "detail-no-prerequisites",
    group: "Empty",
    title: "Details foundational topic",
    description:
      "The Details prerequisites section with its zero count and Foundational topic copy.",
  },
  {
    id: "detail-no-unlocks-collapsed",
    group: "Empty",
    title: "Details no unlocks collapsed",
    description:
      "The Details Unlocks section with a zero count and its empty body collapsed.",
  },
  {
    id: "detail-no-unlocks-expanded",
    group: "Empty",
    title: "Details no unlocks expanded",
    description:
      "The Details Unlocks section expanded to show No unlocked topics.",
  },
  {
    id: "study-no-prerequisites",
    group: "Empty",
    title: "Study foundational topic",
    description:
      "The Study prerequisites line with its Foundational topic fallback.",
  },
  {
    id: "study-empty-readings",
    group: "Empty",
    title: "Study empty readings",
    description: "The Study Readings section with zero published items.",
  },
  {
    id: "study-empty-exercises",
    group: "Empty",
    title: "Study empty exercises",
    description: "The Study Exercises section with zero published items.",
  },
  {
    id: "study-empty-recommended",
    group: "Empty",
    title: "Study empty recommended resources",
    description:
      "The Study Recommended resources section with zero published items.",
  },
  {
    id: "study-empty-materials",
    group: "Empty",
    title: "Study empty materials",
    description: "The Study Materials section with zero published items.",
  },
  {
    id: "study-empty-bibliography-collapsed",
    group: "Empty",
    title: "Study empty bibliography collapsed",
    description:
      "The collapsed course bibliography with a zero count and no empty copy.",
  },
  {
    id: "study-empty-bibliography-expanded",
    group: "Empty",
    title: "Study empty bibliography expanded",
    description:
      "The expanded course bibliography with its no published sources copy.",
  },
  {
    id: "matrix-break-row",
    group: "Empty",
    title: "Matrix midterm break row",
    description:
      "The full-width non-teaching week row between topic weeks.",
  },
] as const satisfies readonly PreviewMeta[];

export const STATIC_PREVIEWS = [
  {
    id: "server-build-missing-index",
    group: "Full page",
    title: "Server diagnostic: missing app build",
    description:
      "The plain FastAPI response for / when web/dist/index.html is missing.",
    bodyHtml:
      "<h1>Grafit UI has not been built</h1>\n<p>Run <code>bun run build</code> in <code>web/</code> to build the React app.</p>",
  },
  {
    id: "server-build-missing-not-found",
    group: "Full page",
    title: "Server diagnostic: missing 404 build",
    description:
      "The plain FastAPI 404 response when web/dist/404.html is missing.",
    bodyHtml:
      '<h1>Page not found</h1>\n<p>The address may be mistyped, or the page may have moved.</p>',
  },
  {
    id: "server-build-missing-error",
    group: "Full page",
    title: "Server diagnostic: missing error preview build",
    description:
      "The plain FastAPI response for /error.html when web/dist/error.html is missing.",
    bodyHtml:
      "<h1>Grafit UI has not been built</h1>\n<p>Run <code>bun run build</code> in <code>web/</code> to build the React app.</p>",
  },
] as const satisfies readonly StaticPreviewMeta[];

export const STATE_PREVIEWS = [...REACT_PREVIEWS, ...STATIC_PREVIEWS];

export type PreviewStateId = (typeof REACT_PREVIEWS)[number]["id"];
