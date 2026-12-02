import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { AppStatusPage } from "../src/components/AppStatusPage";
import { createRuntimeDom } from "./runtimeDom";

describe("AppStatusPage", () => {
  test("keeps the description to a readable mobile measure", () => {
    const css = readFileSync(
      new URL("../src/index.css", import.meta.url),
      "utf8",
    );
    const description =
      css.match(/\n\.gf-status-description \{([\s\S]*?)\n\}/)?.[1] ?? "";

    expect(description).toContain("max-width: 52ch");
    expect(css).toMatch(
      /@media \(max-width: 599px\) \{\n  \.gf-status-description \{\n    max-width: 34ch;/,
    );
  });

  test("renders the not-found page with a home action", () => {
    const markup = renderToStaticMarkup(
      <AppStatusPage variant="not-found" />,
    );

    expect(markup).toContain('class="gf-status-page is-not-found"');
    expect(markup).not.toContain(">404<");
    expect(markup).not.toContain("gf-status-eyebrow");
    expect(markup).toContain('class="gf-status-page-icon"');
    expect(markup).not.toContain('class="gf-status-icon"');
    expect(markup).toContain('width="64"');
    expect(markup).toContain("Page not found");
    expect(markup).toContain("The address may be mistyped");
    expect(markup).toContain("Back to Grafit");
    expect(markup).toContain('href="/"');
  });

  test("renders the error page as the same structure with a retry link", async () => {
    const runtime = await createRuntimeDom();

    try {
      await runtime.render(<AppStatusPage variant="error" />);

      const page = runtime.query<HTMLElement>(".gf-status-page");
      expect(page.className).toContain("is-error");
      expect(page.getAttribute("role")).toBe("alert");
      expect(page.textContent).toContain("Grafit could not be loaded.");
      expect(page.textContent).toContain(
        "Something went wrong while loading Grafit.",
      );
      expect(page.textContent).not.toContain("course data");
      expect(page.textContent).not.toContain("This is a preview");

      const action = runtime.query<HTMLAnchorElement>("a.gf-status-action");
      expect(action.getAttribute("href")).toBe("/");
      expect(action.textContent).toContain("Retry");
      expect(action.firstElementChild?.tagName.toLowerCase()).toBe("svg");
      expect(page.querySelector("md-text-button")).toBeNull();
      expect(page.querySelector(".gf-status-page-icon")).not.toBeNull();
    } finally {
      await runtime.cleanup();
    }
  });

  test("matches the 404 surface without an error background or icon tile", () => {
    const css = readFileSync(
      new URL("../src/index.css", import.meta.url),
      "utf8",
    );
    const page =
      css.match(/\n\.gf-status-page \{([\s\S]*?)\n\}/)?.[1] ?? "";
    const icon =
      css.match(/\n\.gf-status-page-icon \{([\s\S]*?)\n\}/)?.[1] ?? "";
    const errorIcon =
      css.match(
        /\n\.gf-status-page\.is-error \.gf-status-page-icon \{([\s\S]*?)\n\}/,
      )?.[1] ?? "";

    expect(page).toContain("background: var(--md-sys-color-surface)");
    expect(css).not.toMatch(/\n\.gf-status-page\.is-error \{/);
    expect(icon).not.toContain("background");
    expect(icon).not.toContain("border-radius");
    expect(errorIcon).toContain("color-mix");
    expect(errorIcon).not.toContain("background");
  });

  test("centers every element on both status pages", () => {
    const css = readFileSync(
      new URL("../src/index.css", import.meta.url),
      "utf8",
    );
    const centered =
      css.match(/\n\.gf-status-page-inner \{([\s\S]*?)\n\}/)?.[1] ?? "";

    expect(centered).toContain("align-items: center");
    expect(centered).toContain("text-align: center");
  });

  test("does not apply page sizing to the shared status icons", () => {
    const css = readFileSync(
      new URL("../src/index.css", import.meta.url),
      "utf8",
    );
    const pageIcon =
      css.match(/\n\.gf-status-page-icon \{([\s\S]*?)\n\}/)?.[1] ?? "";

    expect(pageIcon).toContain("width: 96px");
    expect(css).not.toMatch(/\n\.gf-status-icon \{/);
  });

  test("the dedicated entries select the not-found and error pages", () => {
    const html = readFileSync(new URL("../404.html", import.meta.url), "utf8");
    const error = readFileSync(
      new URL("../error.html", import.meta.url),
      "utf8",
    );
    const main = readFileSync(
      new URL("../src/main.tsx", import.meta.url),
      "utf8",
    );

    expect(html).toContain('data-grafit-page="not-found"');
    expect(html).toContain("Page not found");
    expect(error).toContain('data-grafit-page="error"');
    expect(error).toContain("Error preview");
    expect(error).not.toContain("data-grafit-detail");
    expect(main).toContain("document.body.dataset.grafitPage");
    expect(main).toContain('<AppStatusPage variant="not-found" />');
    expect(main).toContain('<AppStatusPage variant="error" />');
  });
});
