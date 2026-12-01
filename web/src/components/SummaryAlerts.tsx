import { useId, useState } from "react";
import {
  coverageWarning,
  prerequisiteWarningSummary,
  SUMMARY_INSPECT,
  SUMMARY_REVIEW,
} from "../strings";
import type { ViewData, Warning } from "../types";
import { polishedTopicLabel } from "../graph/dagLabels";
import { Collapse } from "./Collapse";
import { Icon } from "./Icon";

interface Props {
  view: ViewData;
  onInspect: (id: string) => void;
}

export function SummaryAlerts({ view, onInspect }: Props) {
  const [warningsOpen, setWarningsOpen] = useState(false);
  const warningsId = useId();
  const recommendation = view.recommendation;
  const renderWarning = (warning: Warning, index: number, bullet: boolean) => {
    const topicLabel = polishedTopicLabel(
      warning.topic_id,
      view.labels[warning.topic_id] ?? warning.topic_id,
    );
    const prerequisite = polishedTopicLabel(
      warning.prerequisite_id,
      view.labels[warning.prerequisite_id] ?? warning.prerequisite_id,
    );
    const content = (
      <>
        {bullet ? (
          <span className="gf-warning-bullet" aria-hidden="true">
            •
          </span>
        ) : (
          <Icon name="warning" size={16} />
        )}
        <span className="gf-warning-text">
          {coverageWarning(topicLabel, prerequisite)}
        </span>
        <md-text-button
          className="gf-warning-action"
          aria-label={`${SUMMARY_INSPECT} ${prerequisite}`}
          onClick={() => onInspect(warning.prerequisite_id)}
        >
          {SUMMARY_INSPECT}
        </md-text-button>
      </>
    );

    return bullet ? (
      <li key={`warning-${index}`} className="gf-warning">
        {content}
      </li>
    ) : (
      <div key={`warning-${index}`} className="gf-warning" role="status">
        {content}
      </div>
    );
  };

  if (view.errors.length === 0 && recommendation.warnings.length === 0) {
    return null;
  }

  const warningRows = recommendation.warnings.map((warning, index) =>
    renderWarning(warning, index, true),
  );

  return (
    <div className="gf-matrix-notices">
      {view.errors.map((error, index) => (
        <div key={`error-${index}`} className="gf-warning is-error" role="alert">
          <Icon name="warning" size={16} />
          <span className="gf-warning-text">{error}</span>
        </div>
      ))}

      {recommendation.warnings.length > 1 ? (
        <div className="gf-warning-group">
          <button
            type="button"
            className="gf-warning gf-warning-summary"
            aria-expanded={warningsOpen}
            aria-controls={warningsId}
            onClick={() => setWarningsOpen((value) => !value)}
          >
            <Icon name="warning" size={16} />
            <span className="gf-warning-text" aria-live="polite">
              {prerequisiteWarningSummary(recommendation.warnings.length)}
            </span>
            <span className="gf-warning-review">
              {SUMMARY_REVIEW}
              <Icon
                name="keyboard-arrow-down"
                size={16}
                className={`gf-warning-chevron${warningsOpen ? " is-open" : ""}`}
              />
            </span>
          </button>
          <Collapse
            open={warningsOpen}
            id={warningsId}
            className="gf-warning-body"
          >
            <ul className="gf-warning-list">{warningRows}</ul>
          </Collapse>
        </div>
      ) : recommendation.warnings.length === 1 ? (
        renderWarning(recommendation.warnings[0], 0, false)
      ) : null}
    </div>
  );
}
