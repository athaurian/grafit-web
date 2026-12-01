import {
  APP_ERROR_DESCRIPTION,
  APP_LOAD_ERROR,
  APP_RETRY,
  NOT_FOUND_ACTION,
  NOT_FOUND_DESCRIPTION,
  NOT_FOUND_TITLE,
} from "../strings";
import { Icon } from "./Icon";

interface Props {
  variant: "not-found" | "error";
}

export function AppStatusPage({ variant }: Props) {
  const notFound = variant === "not-found";
  const homeHref = import.meta.env.BASE_URL ?? "/";

  return (
    <main
      className={`gf-status-page is-${variant}`}
      role={notFound ? undefined : "alert"}
      aria-labelledby="gf-status-title"
    >
      <div className="gf-page gf-status-page-inner">
        <span className="gf-status-page-icon" aria-hidden="true">
          <Icon name={notFound ? "robot-outline" : "warning"} size={64} />
        </span>
        <h1 id="gf-status-title" className="gf-page-title">
          {notFound ? NOT_FOUND_TITLE : APP_LOAD_ERROR}
        </h1>
        <p className="gf-status-description">
          {notFound ? NOT_FOUND_DESCRIPTION : APP_ERROR_DESCRIPTION}
        </p>
        {notFound ? (
          <a className="gf-text-link gf-status-action" href={homeHref}>
            <Icon name="arrow-back" size={16} />
            {NOT_FOUND_ACTION}
          </a>
        ) : (
          <a className="gf-text-link gf-status-action" href={homeHref}>
            <Icon name="restart-alt" size={16} />
            {APP_RETRY}
          </a>
        )}
      </div>
    </main>
  );
}
