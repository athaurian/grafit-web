import { APP_LOADING } from "../strings";
import type { ViewMode } from "../types";

export function CourseViewLoading({ mode }: { mode: ViewMode }) {
  if (mode === "study") {
    return (
      <div
        className="gf-scroll"
        role="status"
        aria-label={APP_LOADING}
        aria-busy="true"
      >
        <span className="gf-sr-only">{APP_LOADING}</span>
        <div className="gf-page gf-reading-page gf-study-loading" aria-hidden="true">
          <span className="gf-loading-bar gf-loading-title" />
          <span className="gf-loading-bar gf-loading-meta" />
          <span className="gf-loading-bar" />
          <span className="gf-loading-bar" />
          <span className="gf-loading-bar is-short" />
        </div>
      </div>
    );
  }

  if (mode === "graph") {
    return (
      <div
        className="gf-scroll"
        role="status"
        aria-label={APP_LOADING}
        aria-busy="true"
      >
        <span className="gf-sr-only">{APP_LOADING}</span>
        <div className="gf-dag-viewport gf-dag-loading" aria-hidden="true">
          <span className="gf-loading-bar gf-loading-graph" />
        </div>
      </div>
    );
  }

  return (
    <div
      className="gf-view-loading"
      role="status"
      aria-label={APP_LOADING}
      aria-busy="true"
    >
      <span className="gf-loading-bar" aria-hidden="true" />
      <span className="gf-loading-bar is-short" aria-hidden="true" />
      <span>{APP_LOADING}</span>
    </div>
  );
}
