import { readFileSync } from "node:fs";
import { describe, expect, test } from "bun:test";
import {
  parseTheme,
  resolveTheme,
  THEME_STORAGE_KEY,
  themeFromSystem,
} from "../src/theme/theme";

describe("theme resolution", () => {
  test("accepts only the two known themes", () => {
    expect(parseTheme("light")).toBe("light");
    expect(parseTheme("dark")).toBe("dark");
    expect(parseTheme("system")).toBeNull();
    expect(parseTheme(null)).toBeNull();
    expect(THEME_STORAGE_KEY).toBe("grafit:theme");
  });

  test("follows the system only when no override is stored", () => {
    expect(resolveTheme(null, true)).toBe("light");
    expect(resolveTheme(null, false)).toBe("dark");
    expect(resolveTheme("dark", true)).toBe("dark");
    expect(resolveTheme("light", false)).toBe("light");
    expect(themeFromSystem(true)).toBe("light");
    expect(themeFromSystem(false)).toBe("dark");
  });
});

describe("theme tokens", () => {
  test("defines a light role set and light pill tones", () => {
    const css = readFileSync(
      new URL("../src/index.css", import.meta.url),
      "utf8",
    );
    const light =
      css.match(/:root\[data-theme="light"\] \{([\s\S]*?)\n\}/)?.[1] ?? "";

    expect(light).toContain("color-scheme: light");
    expect(light).toContain("--md-sys-color-primary: #2f5fa8");
    expect(light).toContain("--md-sys-color-surface: #fafafa");
    expect((light.match(/--gf-pill-[a-z]+:/g) ?? []).length).toBe(13);
    expect(css).toContain(
      "--md-switch-selected-track-color: var(--md-sys-color-primary)",
    );
  });

  test("keeps the CourseViz icon and light logo visible on light surfaces", () => {
    const css = readFileSync(
      new URL("../src/index.css", import.meta.url),
      "utf8",
    );
    const courseviz =
      css.match(
        /:root\[data-theme="light"\] \.gf-about-reference-icon-courseviz \{([\s\S]*?)\n\}/,
      )?.[1] ?? "";
    const logo = readFileSync(
      new URL("../src/assets/favicon-light.svg", import.meta.url),
      "utf8",
    );

    expect(courseviz).toContain("filter: brightness(0.72)");
    expect(logo).toContain('fill="#e6e6e6"');
    expect(logo).toContain('stroke="#c7c7c7"');
  });

  test("sets the theme attribute before first paint", () => {
    const html = readFileSync(
      new URL("../index.html", import.meta.url),
      "utf8",
    );

    expect(html).toContain(
      '<meta name="color-scheme" content="dark light" />',
    );
    expect(html).toContain('localStorage.getItem("grafit:theme")');
    expect(html).toContain('dataset.theme = light ? "light" : "dark"');
  });
});
