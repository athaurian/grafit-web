import type { ReactNode } from "react";
import type { IconName } from "../icons";
import {
  APP_GRAPH,
  APP_MATRIX,
  APP_OVERVIEW,
  APP_STUDY,
  HELP_ABOUT,
  HELP_ARIA,
  HELP_CLOSE,
  HELP_EARLIER_TOPICS,
  HELP_GRAPH_INTERACTIONS,
  HELP_HIGHLIGHT_CHAIN,
  HELP_INTRO,
  HELP_INTERACTIONS_GROUP,
  HELP_MATRIX_INTERACTIONS,
  HELP_MOVE_DOWN_KEY,
  HELP_MOVE_RESULTS,
  HELP_MOVE_UP_KEY,
  HELP_OPEN_IN_STUDY,
  HELP_OPEN_KEY,
  HELP_OPEN_SEARCH,
  HELP_OPEN_TOPIC,
  HELP_OVERVIEW_INTERACTIONS,
  HELP_PANELS_GROUP,
  HELP_PROGRESS_HEADING,
  HELP_SEARCH_ALT_KEY,
  HELP_SELECT_TOPIC,
  HELP_SHORTCUTS_HEADING,
  HELP_SHOW_REFERENCES,
  HELP_STATUS_COVERED,
  HELP_STATUS_EDGES,
  HELP_STATUS_HEADING,
  HELP_STATUS_MISSING,
  HELP_STATUS_PARTIAL,
  HELP_STORAGE,
  HELP_STUDY_INTERACTIONS,
  HELP_SWITCH_VIEW,
  HELP_SWITCH_VIEW_KEY,
  HELP_THEME_DESCRIPTION,
  HELP_THEME_LABEL,
  HELP_TOUCH,
  HELP_TOUCH_INTERACTIONS,
  HELP_VIEWS_GROUP,
  HELP_VIEWS_HEADING,
  RIBBON_DETAILS,
  STATUS_CLOSE_KEY,
  STATUS_SEARCH_KEY,
  progressDataScope,
} from "../strings";
import type { Theme } from "../theme/theme";
import type { Status } from "../types";
import { useDismissLayer } from "./DismissalProvider";
import { Icon } from "./Icon";
import { StatusIcon } from "./StatusIcon";

interface Props {
  theme: Theme;
  onToggleTheme: (theme: Theme) => void;
  onOpenAbout: () => void;
  onClose: () => void;
}

const STATUS_ROWS: Array<{ status: Status; text: string }> = [
  { status: "Covered", text: HELP_STATUS_COVERED },
  { status: "Partial", text: HELP_STATUS_PARTIAL },
  { status: "Missing", text: HELP_STATUS_MISSING },
];

interface KeyRowData {
  keys: string[];
  text: string;
}

interface SymbolRowData {
  icon: IconName;
  label: string;
  text: string;
}

const KEYBOARD_ROWS: KeyRowData[] = [
  { keys: [STATUS_SEARCH_KEY, HELP_SEARCH_ALT_KEY], text: HELP_OPEN_SEARCH },
  { keys: [HELP_SWITCH_VIEW_KEY], text: HELP_SWITCH_VIEW },
  { keys: [HELP_MOVE_UP_KEY, HELP_MOVE_DOWN_KEY], text: HELP_MOVE_RESULTS },
  { keys: [HELP_OPEN_KEY], text: HELP_OPEN_TOPIC },
  { keys: [STATUS_CLOSE_KEY], text: HELP_CLOSE },
];

const VIEW_ROWS: SymbolRowData[] = [
  { icon: "table-view", label: APP_MATRIX, text: HELP_MATRIX_INTERACTIONS },
  { icon: "account-tree", label: APP_GRAPH, text: HELP_GRAPH_INTERACTIONS },
  { icon: "menu-book", label: APP_STUDY, text: HELP_STUDY_INTERACTIONS },
];

const PANEL_ROWS: SymbolRowData[] = [
  { icon: "dashboard", label: APP_OVERVIEW, text: HELP_OVERVIEW_INTERACTIONS },
  { icon: "right-panel-open", label: RIBBON_DETAILS, text: HELP_OPEN_IN_STUDY },
  {
    icon: "center-focus-strong",
    label: HELP_EARLIER_TOPICS,
    text: HELP_HIGHLIGHT_CHAIN,
  },
];

const INTERACTION_ROWS: SymbolRowData[] = [
  { icon: "ads-click", label: HELP_SELECT_TOPIC, text: HELP_SHOW_REFERENCES },
  { icon: "touch-app", label: HELP_TOUCH, text: HELP_TOUCH_INTERACTIONS },
];

function HelpKeyRow({ keys, text }: KeyRowData) {
  return (
    <div className="gf-help-row">
      <div className="gf-help-keys">
        {keys.map((key) => (
          <span key={key} className="gf-kbd">
            {key}
          </span>
        ))}
      </div>
      <span>{text}</span>
    </div>
  );
}

function HelpSymbolRow({ icon, label, text }: SymbolRowData) {
  return (
    <div className="gf-help-row">
      <span className="gf-help-symbol" data-icon={icon}>
        <Icon name={icon} size={18} />
        <span>{label}</span>
      </span>
      <span>{text}</span>
    </div>
  );
}

function HelpGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="gf-help-group">
      <h3>{title}</h3>
      {children}
    </div>
  );
}

export function HelpPage({ theme, onToggleTheme, onOpenAbout, onClose }: Props) {
  useDismissLayer(true, onClose);

  return (
    <div className="gf-scroll" role="region" aria-label={HELP_ARIA}>
      <article className="gf-page gf-help-page">
        <div className="gf-help-lead">
          <div className="gf-help-top">
            <label className="gf-help-theme-row">
              <span className="gf-help-theme-label">{HELP_THEME_LABEL}</span>
              <span className="gf-help-theme-control">
                <md-switch
                  className="gf-help-theme-switch"
                  aria-label={HELP_THEME_LABEL}
                  selected={theme === "light"}
                  onChange={() => onToggleTheme(theme === "light" ? "dark" : "light")}
                />
                <span
                  className="gf-help-theme-icon"
                  data-icon={theme === "light" ? "light-mode" : "dark-mode"}
                >
                  <Icon
                    name={theme === "light" ? "light-mode" : "dark-mode"}
                    size={20}
                  />
                </span>
              </span>
              <span className="gf-sr-only">{HELP_THEME_DESCRIPTION}</span>
            </label>
            <a
              className="gf-text-link gf-help-about"
              href="#about"
              onClick={(event) => {
                event.preventDefault();
                onOpenAbout();
              }}
            >
              {HELP_ABOUT}
              <Icon name="arrow-outward" size={16} />
            </a>
          </div>
          <p className="gf-help-intro">{HELP_INTRO}</p>
        </div>

        <section
          className="gf-help-section gf-help-shortcuts"
          aria-labelledby="help-shortcuts-title"
        >
          <h2 id="help-shortcuts-title">{HELP_SHORTCUTS_HEADING}</h2>
          {KEYBOARD_ROWS.map((row) => (
            <HelpKeyRow key={row.text} {...row} />
          ))}
        </section>

        <section
          className="gf-help-section gf-help-views"
          aria-labelledby="help-views-title"
        >
          <h2 id="help-views-title">{HELP_VIEWS_HEADING}</h2>
          <HelpGroup title={HELP_VIEWS_GROUP}>
            {VIEW_ROWS.map((row) => (
              <HelpSymbolRow key={row.label} {...row} />
            ))}
          </HelpGroup>
          <HelpGroup title={HELP_PANELS_GROUP}>
            {PANEL_ROWS.map((row) => (
              <HelpSymbolRow key={row.label} {...row} />
            ))}
          </HelpGroup>
          <HelpGroup title={HELP_INTERACTIONS_GROUP}>
            {INTERACTION_ROWS.map((row) => (
              <HelpSymbolRow key={row.label} {...row} />
            ))}
          </HelpGroup>
        </section>

        <section
          className="gf-help-section gf-help-status"
          aria-labelledby="help-status-title"
        >
          <h2 id="help-status-title">{HELP_STATUS_HEADING}</h2>
          <div className="gf-help-status-list">
            {STATUS_ROWS.map((row) => (
              <div key={row.status} className="gf-help-status-item">
                <StatusIcon status={row.status} size={16} />
                <span>
                  <strong>{row.status}:</strong> {row.text}
                </span>
              </div>
            ))}
          </div>
          <p className="gf-help-status-note">{HELP_STATUS_EDGES}</p>
        </section>

        <section
          className="gf-help-section gf-help-progress"
          aria-labelledby="help-progress-title"
        >
          <h2 id="help-progress-title">{HELP_PROGRESS_HEADING}</h2>
          <p>{progressDataScope()}</p>
          <p>{HELP_STORAGE}</p>
        </section>
      </article>
    </div>
  );
}
