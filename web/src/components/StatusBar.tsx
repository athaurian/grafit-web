import {
  APP_RETRY,
  STATUS_ABOUT,
  STATUS_CHAIN,
  STATUS_GRAPH,
  STATUS_HELP,
  STATUS_HINT_CLOSE,
  STATUS_HINT_SEARCH,
  STATUS_LOCAL,
  STATUS_MATRIX,
  STATUS_NOT_SAVED,
  STATUS_OVERVIEW,
  STATUS_SEARCH_KEY,
  STATUS_CLOSE_KEY,
  STATUS_STUDY,
  STATUS_UPDATING,
} from "../strings";
import type { ViewMode } from "../types";
import { Icon } from "./Icon";

interface Props {
  viewMode: ViewMode;
  overviewOpen: boolean;
  helpOpen: boolean;
  aboutOpen: boolean;
  chainOnly: boolean;
  pending: boolean;
  storageError: boolean;
  error: string | null;
  onRetry: () => void;
}

export function StatusBar({
  viewMode,
  overviewOpen,
  helpOpen,
  aboutOpen,
  chainOnly,
  pending,
  storageError,
  error,
  onRetry,
}: Props) {
  return (
    <footer className="gf-statusbar">
      <div className="gf-statusbar-side">
        <span
          className={`gf-stat${storageError ? " gf-statusbar-error" : ""}`}
          role={pending || storageError ? "status" : undefined}
        >
          <Icon
            name={storageError ? "warning" : pending ? "pending" : "check-circle"}
            size={12}
          />
          {storageError
            ? STATUS_NOT_SAVED
            : pending
              ? STATUS_UPDATING
              : STATUS_LOCAL}
        </span>
        <span className="gf-statusbar-divider" aria-hidden="true" />
        <span className="gf-stat">
          {chainOnly &&
          viewMode !== "study" &&
          !overviewOpen &&
          !helpOpen &&
          !aboutOpen ? (
            <Icon name="center-focus-strong" size={12} />
          ) : null}
          {aboutOpen
            ? STATUS_ABOUT
            : helpOpen
              ? STATUS_HELP
              : overviewOpen
                ? STATUS_OVERVIEW
                : viewMode === "study"
                  ? STATUS_STUDY
                  : chainOnly
                    ? STATUS_CHAIN
                    : viewMode === "graph"
                      ? STATUS_GRAPH
                      : STATUS_MATRIX}
        </span>
      </div>
      <div className="gf-statusbar-side">
        {error ? (
          <span className="gf-stat gf-statusbar-error" role="alert">
            <span className="gf-statusbar-message" title={error}>
              {error}
            </span>
            <button type="button" onClick={onRetry}>
              {APP_RETRY}
            </button>
          </span>
        ) : (
          <span className="gf-stat gf-statusbar-shortcuts">
            <span className="gf-statusbar-shortcut">
              <span className="gf-kbd">{STATUS_SEARCH_KEY}</span>
              {STATUS_HINT_SEARCH}
            </span>
            <span className="gf-statusbar-shortcut">
              <span className="gf-kbd">{STATUS_CLOSE_KEY}</span>
              {STATUS_HINT_CLOSE}
            </span>
          </span>
        )}
      </div>
    </footer>
  );
}
