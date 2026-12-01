import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { HelpPage } from "../src/components/HelpPage";

function renderHelpPage(): string {
  return renderToStaticMarkup(
    <HelpPage onOpenAbout={() => {}} onClose={() => {}} />,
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
    expect(markup).toContain('class="gf-help-section gf-help-shortcuts"');
    expect(markup).toContain('class="gf-help-section gf-help-views"');
    expect(markup).toContain('class="gf-help-section gf-help-status"');
    expect(markup).toContain('class="gf-help-section gf-help-progress"');
  });

  test("keeps the keyboard rows in the mobile-hidden shortcuts section", () => {
    const markup = renderHelpPage();
    const shortcuts = markup.match(
      /<section class="gf-help-section gf-help-shortcuts"[^>]*>([\s\S]*?)<\/section>/,
    )?.[1];

    expect(shortcuts).toBeDefined();
    expect(shortcuts).toContain(
      "Open quick search across topics in all courses",
    );
    expect(shortcuts).toContain("Switch between matrix, graph, and study views");
    expect(shortcuts).toContain("Move through search results");
    expect(shortcuts).toContain("Open the selected topic");
    expect(shortcuts).toContain("Close Help, a dialog, or a picker");
    for (const key of ["Ctrl K", "Ctrl O", "Ctrl G", "↑", "↓", "Enter", "Esc"]) {
      expect(shortcuts).toContain(`<span class="gf-kbd">${key}</span>`);
    }
    expect(shortcuts).not.toContain('<span class="gf-kbd">Graph</span>');
    expect(shortcuts).not.toContain(
      '<span class="gf-kbd">Touch or compact</span>',
    );
  });

  test("includes Matrix and the existing view interaction guidance", () => {
    const markup = renderHelpPage();
    const views = markup.match(
      /<section class="gf-help-section gf-help-views"[^>]*>([\s\S]*?)<\/section>/,
    )?.[1];

    expect(views).toBeDefined();
    const labels = Array.from(
      views!.matchAll(/<span class="gf-kbd">([^<]+)<\/span>/g),
      (match) => match[1],
    );
    expect(labels).toEqual([
      "Matrix",
      "Click topic",
      "Focus",
      "Graph",
      "Touch or compact",
      "Study",
      "Overview",
      "Details",
    ]);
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
    expect(views).toContain(
      "Open the selected topic in Study from Details",
    );
  });

  test("explains topic statuses and graph edges", () => {
    const markup = renderHelpPage();

    expect(markup).toContain("Topic statuses");
    expect(markup).toContain("<strong>Covered:</strong> the topic is complete");
    expect(markup).toContain(
      "<strong>Partial:</strong> the topic is in progress",
    );
    expect(markup).toContain(
      "<strong>Missing:</strong> the topic has no recorded progress",
    );
    expect(markup).toContain(
      "In the graph, edges follow the status of the topic they leave.",
    );
    expect(markup.match(/class="gf-help-status-item"/g)).toHaveLength(3);
  });

  test("explains app-wide data controls and links to About", () => {
    const markup = renderHelpPage();

    expect(markup).toContain("Progress and data");
    expect(markup).toContain(
      "Export, import, and reset apply to every course.",
    );
    expect(markup).toContain(
      "Progress is stored only in this browser. Use the progress JSON file to move it between browsers or devices.",
    );
    expect(markup).toContain(
      '<a class="gf-text-link gf-help-about" href="#about">About Grafit',
    );
    expect(markup).toContain('width="16" height="16"');
    expect(markup).not.toContain("<md-text-button");
  });
});
