import type { ProgressCounts } from "../lib/progress";
import type { Status } from "../types";
import { StatusIcon } from "./StatusIcon";

interface Props {
  counts: ProgressCounts;
}

export function ProgressMeter({ counts }: Props) {
  const coveredWidth = counts.total
    ? Math.min(100, (counts.covered / counts.total) * 100)
    : 0;
  const partialWidth = counts.total
    ? Math.min(100 - coveredWidth, (counts.partial / counts.total) * 100)
    : 0;

  return (
    <span className="gf-meter" aria-hidden="true">
      <span
        className="gf-meter-part is-covered"
        style={{ width: `${coveredWidth}%` }}
      />
      <span
        className="gf-meter-part is-partial"
        style={{ width: `${partialWidth}%` }}
      />
    </span>
  );
}

export function ProgressSummary({ counts }: Props) {
  const values: Array<{ status: Status; value: number }> = [
    { status: "Covered", value: counts.covered },
    { status: "Partial", value: counts.partial },
    { status: "Missing", value: counts.missing },
  ];

  return (
    <section className="gf-progress-page-summary" role="status">
      <div className="gf-progress-percent">
        <span className="gf-progress-number">
          {counts.percent}
          <span>%</span>
        </span>
      </div>
      <div className="gf-progress-counts">
        {values.map(({ status, value }) => (
          <span
            key={status}
            className={`gf-progress-count is-${status.toLowerCase()}`}
            title={`${status}: ${value}`}
          >
            <StatusIcon status={status} size={16} />
            <span className="gf-progress-count-value">{value}</span>
            <span className="gf-progress-count-label">{status}</span>
          </span>
        ))}
      </div>
      <ProgressMeter counts={counts} />
    </section>
  );
}
