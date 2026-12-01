import {
  HELP_ABOUT,
  HELP_ARIA,
  HELP_CLICK_TOPIC,
  HELP_CLOSE,
  HELP_FOCUS_KEY,
  HELP_GRAPH,
  HELP_GRAPH_COMPACT,
  HELP_GRAPH_COMPACT_INTERACTIONS,
  HELP_GRAPH_INTERACTIONS,
  HELP_HIGHLIGHT_CHAIN,
  HELP_INTRO,
  HELP_MATRIX,
  HELP_MATRIX_INTERACTIONS,
  HELP_MOVE_DOWN_KEY,
  HELP_OPEN_IN_STUDY,
  HELP_MOVE_RESULTS,
  HELP_MOVE_UP_KEY,
  HELP_OPEN_KEY,
  HELP_OPEN_SEARCH,
  HELP_OPEN_TOPIC,
  HELP_OVERVIEW,
  HELP_OVERVIEW_INTERACTIONS,
  HELP_PROGRESS_HEADING,
  HELP_SEARCH_ALT_KEY,
  HELP_SHORTCUTS_HEADING,
  HELP_SHOW_REFERENCES,
  HELP_STATUS_COVERED,
  HELP_STATUS_EDGES,
  HELP_STATUS_HEADING,
  HELP_STATUS_MISSING,
  HELP_STATUS_PARTIAL,
  HELP_STORAGE,
  HELP_STUDY,
  HELP_STUDY_INTERACTIONS,
  HELP_SWITCH_VIEW,
  HELP_SWITCH_VIEW_KEY,
  HELP_VIEWS_HEADING,
  RIBBON_DETAILS,
  STATUS_CLOSE_KEY,
  STATUS_SEARCH_KEY,
  progressDataScope,
} from "../strings";
import type { Status } from "../types";
import { useDismissLayer } from "./DismissalProvider";
import { Icon } from "./Icon";
import { StatusIcon } from "./StatusIcon";

interface Props {
  onOpenAbout: () => void;
  onClose: () => void;
}

const STATUS_ROWS: Array<{ status: Status; text: string }> = [
  { status: "Covered", text: HELP_STATUS_COVERED },
  { status: "Partial", text: HELP_STATUS_PARTIAL },
  { status: "Missing", text: HELP_STATUS_MISSING },
];

interface HelpRowData {
  keys: string[];
  text: string;
}

const KEYBOARD_ROWS: HelpRowData[] = [
  { keys: [STATUS_SEARCH_KEY, HELP_SEARCH_ALT_KEY], text: HELP_OPEN_SEARCH },
  { keys: [HELP_SWITCH_VIEW_KEY], text: HELP_SWITCH_VIEW },
  { keys: [HELP_MOVE_UP_KEY, HELP_MOVE_DOWN_KEY], text: HELP_MOVE_RESULTS },
  { keys: [HELP_OPEN_KEY], text: HELP_OPEN_TOPIC },
  { keys: [STATUS_CLOSE_KEY], text: HELP_CLOSE },
];

const INTERACTION_ROWS: HelpRowData[] = [
  { keys: [HELP_MATRIX], text: HELP_MATRIX_INTERACTIONS },
  { keys: [HELP_CLICK_TOPIC], text: HELP_SHOW_REFERENCES },
  { keys: [HELP_FOCUS_KEY], text: HELP_HIGHLIGHT_CHAIN },
  { keys: [HELP_GRAPH], text: HELP_GRAPH_INTERACTIONS },
  {
    keys: [HELP_GRAPH_COMPACT],
    text: HELP_GRAPH_COMPACT_INTERACTIONS,
  },
  { keys: [HELP_STUDY], text: HELP_STUDY_INTERACTIONS },
  { keys: [HELP_OVERVIEW], text: HELP_OVERVIEW_INTERACTIONS },
  { keys: [RIBBON_DETAILS], text: HELP_OPEN_IN_STUDY },
];

function HelpRow({ keys, text }: HelpRowData) {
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

export function HelpPage({ onOpenAbout, onClose }: Props) {
  useDismissLayer(true, onClose);

  return (
    <div className="gf-scroll" role="region" aria-label={HELP_ARIA}>
      <article className="gf-page gf-help-page">
        <p className="gf-help-intro">{HELP_INTRO}</p>

        <section
          className="gf-help-section gf-help-shortcuts"
          aria-labelledby="help-shortcuts-title"
        >
          <h2 id="help-shortcuts-title">{HELP_SHORTCUTS_HEADING}</h2>
          {KEYBOARD_ROWS.map((row) => (
            <HelpRow key={row.text} {...row} />
          ))}
        </section>

        <section
          className="gf-help-section gf-help-views"
          aria-labelledby="help-views-title"
        >
          <h2 id="help-views-title">{HELP_VIEWS_HEADING}</h2>
          {INTERACTION_ROWS.map((row) => (
            <HelpRow key={row.text} {...row} />
          ))}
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
        </section>
      </article>
    </div>
  );
}
