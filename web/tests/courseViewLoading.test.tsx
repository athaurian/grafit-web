import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { CourseViewLoading } from "../src/components/CourseViewLoading";

describe("CourseViewLoading", () => {
  test("uses the shared page column while loading", () => {
    const markup = renderToStaticMarkup(<CourseViewLoading mode="study" />);

    expect(markup).toContain('class="gf-scroll"');
    expect(markup).toContain('aria-busy="true"');
    expect(markup).toContain(
      'class="gf-page gf-reading-page gf-study-loading"',
    );
    expect(markup).not.toContain('class="gf-view-loading"');
  });

  test("preserves the Graph viewport while loading", () => {
    const markup = renderToStaticMarkup(<CourseViewLoading mode="graph" />);

    expect(markup).toContain('aria-busy="true"');
    expect(markup).toContain('class="gf-dag-viewport gf-dag-loading"');
    expect(markup).toContain('class="gf-loading-bar gf-loading-graph"');
  });

  test("keeps the Matrix loading state", () => {
    const markup = renderToStaticMarkup(<CourseViewLoading mode="matrix" />);

    expect(markup).toContain('class="gf-view-loading"');
    expect(markup).toContain("Loading Grafit");
  });
});
