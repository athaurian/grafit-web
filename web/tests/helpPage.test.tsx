import { readFileSync } from "node:fs";
import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { HelpPage } from "../src/components/HelpPage";
import type { Theme } from "../src/theme/theme";

function renderHelpPage(theme: Theme = "dark"): string {
  return renderToStaticMarkup(
    <HelpPage
      theme={theme}
      onToggleTheme={() => {}}
      onOpenAbout={() => {}}
      onClose={() => {}}
    />,
  );
}

function symbolData(markup: string): Array<{ icon: string; label: string }> {
  return Array.from(
    markup.matchAll(
      /<span class="gf-help-symbol" data-icon="([^"]+)">[\s\S]*?<span>([^<]+)<\/span><\/span>/g,
    ),
    (match) => ({ icon: match[1], label: match[2] }),
  );
}

describe("HelpPage content", () => {
  test("renders a dedicated scroll page with organized sections", () => {
    const markup = renderHelpPage();

    expect(markup).toContain('<div class="gf-scroll"');
    expect(markup).toContain('class="gf-page gf-help-page"');
    expect(markup).toContain('class="gf-help-intro"');
    expect(markup).not.toContain("md-dialog");
    expect(markup).not.toContain('id="help-dialog"');
    expect(markup).not.toContain('class="gf-help-actions"');
    expect(markup).not.toContain(">Close</md-text-button>");

    const headings = Array.from(
      markup.matchAll(/<h2[^>]*>([^<]+)<\/h2>/g),
      (match) => match[1],
    );
    expect(headings).toEqual([
      "Shortcuts",
      "Views and navigation",
      "Topic statuses",
      "Progress and data",
    ]);
    const groups = Array.from(
      markup.matchAll(/<h3[^>]*>([^<]+)<\/h3>/g),
      (match) => match[1],
    );
    expect(groups).toEqual(["Views", "Panels and controls", "Interactions"]);
    expect(markup.match(/class="gf-help-group"/g)).toHaveLength(3);
    expect(markup).toContain('class="gf-help-section gf-help-shortcuts"');
    expect(markup).toContain('class="gf-help-section gf-help-views"');
    expect(markup).toContain('class="gf-help-section gf-help-status"');
    expect(markup).toContain('class="gf-help-section gf-help-progress"');
  });

  test("offers the theme switch at the top of the page", () => {
    const dark = renderHelpPage("dark");
    const light = renderHelpPage("light");
    const darkSwitch = dark.match(/<md-switch[^>]*>/)?.[0] ?? "";
    const lightSwitch = light.match(/<md-switch[^>]*>/)?.[0] ?? "";

    expect(dark).toContain('class="gf-help-theme-row"');
    expect(dark).toContain('aria-label="Light mode"');
    expect(dark).toContain("Switch between the dark and light themes.");
    expect(dark).not.toContain('class="gf-help-theme-label"');
    expect(darkSwitch).not.toContain("selected=");
    expect(lightSwitch).toContain("selected=");
    expect(dark).toContain('data-icon="dark-mode"');
    expect(light).toContain('data-icon="light-mode"');
    expect(dark).not.toContain('data-icon="light-mode"');
    expect(light).not.toContain('data-icon="dark-mode"');
    expect(dark.indexOf('data-icon="dark-mode"')).toBeLessThan(
      dark.indexOf('class="gf-help-theme-switch"'),
    );
    expect(dark.indexOf('class="gf-help-theme-row"')).toBeLessThan(
      dark.indexOf('class="gf-help-intro"'),
    );
    expect(dark.indexOf('class="gf-help-theme-row"')).toBeLessThan(
      dark.indexOf('class="gf-text-link gf-help-about"'),
    );
  });

  test("keeps keyboard rows in the mobile-hidden shortcuts section", () => {
    const markup = renderHelpPage();
    const shortcuts = markup.match(
      /<section class="gf-help-section gf-help-shortcuts"[^>]*>([\s\S]*?)<\/section>/,
    )?.[1];

    expect(shortcuts).toBeDefined();
    expect(shortcuts).toContain("Open quick search across topics in all courses");
    expect(shortcuts).toContain("Switch between matrix, graph, and study views");
    expect(shortcuts).toContain("Move through search results");
    expect(shortcuts).toContain("Open the selected topic");
    expect(shortcuts).toContain("Close Help, a dialog, or a picker");
    for (const key of ["Ctrl K", "Ctrl O", "Ctrl G", "↑", "↓", "Enter", "Esc"]) {
      expect(shortcuts).toContain(`<span class="gf-kbd">${key}</span>`);
    }
    expect(shortcuts).not.toContain("gf-help-symbol");
    expect(shortcuts).not.toContain('<span class="gf-kbd">Matrix</span>');
    expect(shortcuts).not.toContain('<span class="gf-kbd">Touch</span>');
  });

  test("shows component icons, labels, and group guidance", () => {
    const markup = renderHelpPage();
    const views = markup.match(
      /<section class="gf-help-section gf-help-views"[^>]*>([\s\S]*?)<\/section>/,
    )?.[1];

    expect(views).toBeDefined();
    const groups = Array.from(
      views!.matchAll(/<h3[^>]*>([^<]+)<\/h3>/g),
      (match) => match[1],
    );
    expect(groups).toEqual(["Views", "Panels and controls", "Interactions"]);
    expect(symbolData(views!)).toEqual([
      { icon: "table-view", label: "Matrix" },
      { icon: "account-tree", label: "Graph" },
      { icon: "menu-book", label: "Study" },
      { icon: "dashboard", label: "Overview" },
      { icon: "right-panel-open", label: "Details" },
      { icon: "center-focus-strong", label: "Earlier topics" },
      { icon: "ads-click", label: "Select topic" },
      { icon: "touch-app", label: "Touch" },
    ]);
    expect(views).not.toContain("gf-kbd");
    expect(views).toContain("Browse topics by week and track status at a glance");
    expect(views).toContain(
      "Drag to pan, scroll to zoom, or hover to trace. Prerequisites lead in. Unlocks lead out.",
    );
    expect(views).toContain(
      "Drag to pan, pinch or double-tap to zoom, and tap to select a topic.",
    );
    expect(views).toContain("Inspect the selected topic in Details");
    expect(views).toContain(
      "Show the selected topic&#x27;s earlier topics in the matrix or graph",
    );
    expect(views).toContain(
      "Open readings, exercises, recommended resources, and materials for the selected topic",
    );
    expect(views).toContain(
      "Review combined and per-course coverage, then open a course or manage local progress for every course",
    );
    expect(views).toContain("Open the selected topic in Study from Details");
  });

  test("explains topic statuses and graph edges", () => {
    const markup = renderHelpPage();

    expect(markup).toContain("Topic statuses");
    expect(markup).toContain("<strong>Covered:</strong> the topic is complete");
    expect(markup).toContain("<strong>Partial:</strong> the topic is in progress");
    expect(markup).toContain(
      "<strong>Missing:</strong> the topic has no recorded progress",
    );
    expect(markup).toContain(
      "In the graph, edges follow the status of the topic they leave.",
    );
    expect(markup.match(/class="gf-help-status-item"/g)).toHaveLength(3);
  });

  test("moves About to the page lead and keeps progress data", () => {
    const markup = renderHelpPage();
    const progress = markup.match(
      /<section class="gf-help-section gf-help-progress"[^>]*>([\s\S]*?)<\/section>/,
    )?.[1];

    expect(progress).toBeDefined();
    expect(progress).toContain("Export, import, and reset apply to every course.");
    expect(progress).toContain(
      "Progress is stored only in this browser. Use the progress JSON file to move it between browsers or devices.",
    );
    expect(progress).not.toContain("gf-help-about");
    expect(markup).toContain('class="gf-help-lead"');
    expect(markup).toContain('class="gf-help-top"');
    expect(markup).not.toContain('class="gf-help-nav"');
    expect(markup).toContain(
      '<a class="gf-text-link gf-help-about" href="#about">About Grafit',
    );
    expect(markup.indexOf('class="gf-text-link gf-help-about"')).toBeLessThan(
      markup.indexOf('<h2 id="help-shortcuts-title">'),
    );
    expect(markup.indexOf('class="gf-help-theme-row"')).toBeLessThan(
      markup.indexOf('class="gf-help-intro"'),
    );
    expect(markup).toContain('width="16" height="16"');
    expect(markup).not.toContain("<md-text-button");
  });

  test("styles symbol pills and grouped rows with app tokens", () => {
    const css = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
    const row = css.match(/\.gf-help-row \{([\s\S]*?)\n\}/)?.[1] ?? "";
    const symbol = css.match(/\.gf-help-symbol \{([\s\S]*?)\n\}/)?.[1] ?? "";
    const group = css.match(/\.gf-help-group > h3 \{([\s\S]*?)\n\}/)?.[1] ?? "";
    const lead = css.match(/\.gf-help-lead \{([\s\S]*?)\n\}/)?.[1] ?? "";
    const top = css.match(/\.gf-help-top \{([\s\S]*?)\n\}/)?.[1] ?? "";
    const themeRow = css.match(/\.gf-help-theme-row \{([\s\S]*?)\n\}/)?.[1] ?? "";

    expect(row).toContain("grid-template-columns: 160px minmax(0, 1fr)");
    expect(symbol).toContain("box-sizing: border-box");
    expect(symbol).toContain("min-height: var(--gf-control-height-sm)");
    expect(symbol).toContain("justify-self: start");
    expect(symbol).toContain("padding: 0 var(--gf-space-10)");
    expect(symbol).toContain("border-radius: var(--md-sys-shape-corner-full)");
    expect(symbol).toContain("background: var(--md-sys-color-surface-container-high)");
    expect(symbol).toContain("font-size: 14px");
    expect(symbol).toContain("font-weight: 500");
    expect(group).toContain("font-size: 13px");
    expect(group).toContain("font-weight: 500");
    expect(lead).toContain("gap: var(--gf-space-8)");
    expect(top).toContain("flex-wrap: wrap");
    expect(top).toContain("justify-content: space-between");
    expect(themeRow).toContain("display: inline-flex");
    expect(themeRow).toContain("gap: var(--gf-space-8)");
    expect(themeRow).not.toContain("background:");
    expect(css).not.toContain(".gf-help-theme-label");
    expect(css).not.toContain(".gf-help-theme-control");
    expect(css).not.toContain(".gf-help-about {");
  });
});
