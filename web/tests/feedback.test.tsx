import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { CompactAlert } from "../src/components/feedback/CompactAlert";
import { DetailLoading } from "../src/components/feedback/DetailLoading";
import { ErrorPane } from "../src/components/feedback/ErrorPane";

describe("feedback primitives", () => {
  test("renders a compact alert with an optional retry link", () => {
    const storage = renderToStaticMarkup(
      <CompactAlert message="Progress is not saved in this browser" />,
    );
    const content = renderToStaticMarkup(
      <CompactAlert message="Request failed" onRetry={() => {}} />,
    );

    expect(storage).toContain('class="gf-mobile-alert"');
    expect(storage).toContain('role="alert"');
    expect(storage).not.toContain("gf-text-link");
    expect(content).toContain("gf-mobile-alert-retry");
    expect(content).toContain("gf-text-link");
    expect(content).toContain("Retry");
    expect(content).toContain("<svg");
  });

  test("renders a pane message with a retry link", () => {
    const markup = renderToStaticMarkup(
      <ErrorPane message="Request failed (503)" onRetry={() => {}} />,
    );

    expect(markup).toContain('class="gf-view-loading is-error"');
    expect(markup).toContain('role="alert"');
    expect(markup).toContain("Request failed (503)");
    expect(markup).toContain("gf-view-retry");
    expect(markup).toContain("gf-text-link");
    expect(markup).toContain("<svg");
  });

  test("renders the Details loading placeholder", () => {
    const markup = renderToStaticMarkup(<DetailLoading />);

    expect(markup).toContain('class="gf-detail gf-detail-loading"');
    expect(markup).toContain('aria-label="Loading Grafit…"');
    expect(markup).toContain("Loading Grafit…");
  });
});
