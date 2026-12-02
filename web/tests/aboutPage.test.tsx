import { readFileSync } from "node:fs";
import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { AboutPage } from "../src/components/AboutPage";
import type { Theme } from "../src/theme/theme";

function renderAbout(theme: Theme = "dark"): string {
  return renderToStaticMarkup(
    <AboutPage theme={theme} onBack={() => {}} onToggleTheme={() => {}} />,
  );
}

describe("AboutPage name", () => {
  test("defines Grafit with its pronunciation and meaning", () => {
    const markup = renderAbout();

    expect(markup).toContain('class="gf-page gf-about"');
    expect(markup).toContain('class="gf-about-nav"');
    expect(markup).toContain('class="gf-about-back" href="#app"');
    expect(markup).toContain("Back to app");
    expect(markup).not.toContain("#landing");
    expect(markup).toContain('width="16" height="16"');
    expect(markup).toContain(
      'class="gf-about-pronunciation">/ˈɡræf.ɪt/</span>',
    );
    const mark = markup.match(/<img class="gf-about-mark"[^>]*>/)?.[0];
    expect(mark).toContain('alt=""');
    expect(mark).toContain('width="36"');
    expect(mark).toContain('height="36"');
    expect(mark).toContain("favicon.svg");
    const name =
      markup.match(/<h1 class="gf-about-name">.*?<\/h1>/)?.[0] ?? "";
    expect(name).toContain("gf-about-mark");
    expect(name.indexOf('class="gf-about-mark"')).toBeLessThan(
      name.indexOf(">Grafit "),
    );
    expect(markup.indexOf('class="gf-about-back"')).toBeLessThan(
      markup.indexOf('class="gf-about-name"'),
    );
    expect(markup.indexOf('class="gf-about-name"')).toBeLessThan(
      markup.indexOf('class="gf-about-intro"'),
    );
    expect(markup.indexOf('class="gf-about-intro"')).toBeLessThan(
      markup.indexOf('class="gf-bullet-list gf-about-meaning"'),
    );
    const meaning =
      markup.match(
        /<ul class="gf-bullet-list gf-about-meaning">[\s\S]*?<\/ul>/,
      )?.[0] ?? "";
    expect(meaning.match(/<li>/g)).toHaveLength(3);
    expect(meaning).toContain("<strong>graphite</strong>");
    expect(meaning).toContain("The mineral at the heart of pencil lead.");
    expect(meaning).toContain("<strong>graf (Indonesian)</strong>");
    expect(meaning).toContain("From <em>graph</em>, the data structure at the heart of Grafit.");
    expect(meaning).toContain("<strong>&quot;graph it&quot;</strong>");
    expect(meaning).toContain("How the name reads in English.");
    expect(
      markup.indexOf('class="gf-bullet-list gf-about-meaning"'),
    ).toBeLessThan(markup.indexOf('id="about-features-title"'));
  });
});

describe("AboutPage appearance", () => {
  test("offers a light mode switch and swaps the mark with the theme", () => {
    const dark = renderAbout("dark");
    const light = renderAbout("light");
    const darkSwitch = dark.match(/<md-switch[^>]*>/)?.[0] ?? "";
    const lightSwitch = light.match(/<md-switch[^>]*>/)?.[0] ?? "";

    expect(dark).toContain('id="about-appearance-title">Appearance</h2>');
    expect(dark).toContain('aria-label="Light mode"');
    expect(dark).toContain("Switch between the dark and light themes.");
    expect(darkSwitch).not.toContain("selected=");
    expect(lightSwitch).toContain("selected=");
    expect(dark).toContain("favicon.svg");
    expect(light).toContain("favicon-light.svg");
    expect(dark).not.toContain("favicon-light.svg");
  });
});

describe("AboutPage bullet lists", () => {
  test("uses one disc list style for the meaning and disclaimer", () => {
    const markup = renderAbout();
    expect(markup).toContain('<ul class="gf-bullet-list gf-about-meaning">');
    expect(markup).toContain('<ul class="gf-bullet-list">');

    const css = readFileSync(
      new URL("../src/index.css", import.meta.url),
      "utf8",
    );
    const shared = css.match(/\.gf-bullet-list \{[\s\S]*?\}/)?.[0] ?? "";
    expect(shared).toContain("list-style: disc");
    expect(shared).toContain("padding-left: var(--gf-space-20)");
    expect(shared).toContain(
      "color: var(--md-sys-color-on-surface-variant)",
    );
    expect(css).toMatch(/\.gf-about-limitations ul \{\s*line-height: 24px/);
    expect(css).toMatch(/\.gf-about-meaning \{\s*font-size: 16px/);
  });
});

describe("AboutPage typography", () => {
  test("credits and uses the bundled Adwaita fonts", () => {
    const markup = renderAbout();
    expect(markup).toContain(
      "Adwaita Sans and Adwaita Mono typefaces by the GNOME Project",
    );

    const css = readFileSync(
      new URL("../src/index.css", import.meta.url),
      "utf8",
    );
    expect(css).toContain('font-family: "Adwaita Sans"');
    expect(css).toContain('font-family: "Adwaita Mono"');
    expect(css).toContain(
      '--font-sans: "Adwaita Sans", system-ui, sans-serif',
    );
    expect(css).toContain(
      '--font-mono: "Adwaita Mono", ui-monospace, monospace',
    );
    expect(css).not.toContain("Geist");
  });
});

describe("AboutPage card spacing", () => {
  test("matches the leading gap to the 16px card inset", () => {
    const css = readFileSync(
      new URL("../src/index.css", import.meta.url),
      "utf8",
    );
    const contributor =
      css.match(/\n\.gf-contributor \{([\s\S]*?)\n\}/)?.[1] ?? "";
    const heading =
      css.match(/\n\.gf-about-card-heading \{([\s\S]*?)\n\}/)?.[1] ?? "";
    const reference =
      css.match(/\n\.gf-about-reference \{([\s\S]*?)\n\}/)?.[1] ?? "";

    expect(contributor).toContain("gap: var(--gf-space-16)");
    expect(heading).toContain("gap: var(--gf-space-16)");
    expect(reference).toContain("gap: var(--gf-space-16)");
    expect(reference).toContain(
      "padding: var(--gf-space-12) var(--gf-space-16)",
    );
    expect(css.match(/\.gf-contributor \{/g)).toHaveLength(1);
  });
});

describe("AboutPage references", () => {
  test("credits external reference projects with safe links", () => {
    const markup = renderAbout();

    expect(markup).toContain(
      'id="about-attributions-title">Attributions</h2>',
    );
    expect(markup).toContain(
      "Grafit takes cues from these projects. Credit goes to their authors.",
    );
    expect(markup).not.toContain("gf-about-reference-domain");
    expect(markup).toContain(
      'class="gf-about-section gf-about-attributions"',
    );
    const courseMap =
      markup.match(
        /<a class="gf-about-card gf-about-reference" href="https:\/\/course\.csui\.dev"[\s\S]*?<\/a>/,
      )?.[0] ?? "";
    expect(courseMap).toContain('target="_blank" rel="noreferrer"');
    expect(courseMap).toContain(
      'class="gf-about-reference-icon gf-about-reference-icon-courseviz" src="',
    );
    expect(courseMap).toContain('alt="" width="40" height="40"');
    expect(courseMap).not.toContain("is-fallback");
    expect(courseMap).not.toContain("account-tree");
    expect(courseMap).toContain(
      '<span class="gf-about-reference-name">CourseViz</span><span class="gf-about-reference-description">Interactive curriculum map with course prerequisites</span>',
    );
    expect(markup).toContain(
      'class="gf-about-card gf-about-reference" href="https://algebrica.org" target="_blank" rel="noreferrer"',
    );
    expect(markup).toContain(
      'src="https://algebrica.org/wp-content/themes/algebrica-dev/images/icon-algebrica.svg"',
    );
    expect(markup).toContain(
      '<span class="gf-about-reference-name">Algebrica</span><span class="gf-about-reference-description">Open mathematical knowledge base</span>',
    );
    expect(markup).toContain(
      'class="gf-about-card gf-about-reference" href="https://obsidian.md" target="_blank" rel="noreferrer"',
    );
    expect(markup).toContain(
      'src="https://obsidian.md/favicon.svg"',
    );
    expect(markup).toContain(
      '<span class="gf-about-reference-name">Obsidian</span><span class="gf-about-reference-description">Connected notes and local-first knowledge graphs</span>',
    );
    expect(markup).toContain(
      'class="gf-about-card gf-about-reference" href="https://roadmap.sh" target="_blank" rel="noreferrer"',
    );
    expect(markup).toContain(
      'src="https://roadmap.sh/manifest/icon196.png"',
    );
    expect(markup).toContain(
      '<span class="gf-about-reference-name">roadmap.sh</span><span class="gf-about-reference-description">Visual learning paths and progress tracking</span>',
    );
    expect(markup.match(/class="gf-about-card gf-about-reference"/g)).toHaveLength(4);
  });
});
