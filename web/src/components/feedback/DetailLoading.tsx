import { APP_LOADING } from "../../strings";

export function DetailLoading() {
  return (
    <aside className="gf-detail gf-detail-loading" aria-label={APP_LOADING}>
      <p className="gf-footnote">{APP_LOADING}</p>
    </aside>
  );
}
