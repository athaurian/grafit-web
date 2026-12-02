import { readFileSync } from "node:fs";
import { describe, expect, test } from "bun:test";

const css = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");

describe("section counts", () => {
  test("share one inline sans treatment", () => {
    const count =
      css.match(
        /\.gf-section-count,\n\.gf-study-section-count,\n\.gf-study-bibliography-count \{([\s\S]*?)\n\}/,
      )?.[1] ?? "";

    expect(count).toContain("color: var(--md-sys-color-on-surface-variant)");
    expect(count).toContain("font-family: var(--font-sans)");
    expect(count).toContain("font-size: 12px");
    expect(count).toContain("font-weight: 400");
    expect(count).toContain("font-variant-numeric: tabular-nums");
    expect(count).toContain("line-height: 16px");
    expect(count).not.toContain("margin-left: auto");
    expect(css.match(/\.gf-section-count\b/g)).toHaveLength(1);
    expect(css.match(/\.gf-study-section-count\b/g)).toHaveLength(1);
    expect(css.match(/\.gf-study-bibliography-count\b/g)).toHaveLength(1);
  });

  test("sit 8px after their headings", () => {
    const detailsHead =
      css.match(/\.gf-section-head \{([\s\S]*?)\n\}/)?.[1] ?? "";
    const studyHead =
      css.match(/\.gf-study-section-head \{([\s\S]*?)\n\}/)?.[1] ?? "";
    const bibliographyHead =
      css.match(/\.gf-study-bibliography-head \{([\s\S]*?)\n\}/)?.[1] ?? "";

    expect(detailsHead).toContain("gap: var(--gf-space-8)");
    expect(studyHead).toContain("gap: var(--gf-space-8)");
    expect(bibliographyHead).toContain("gap: var(--gf-space-8)");
  });
});
