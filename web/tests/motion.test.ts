import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  getDialogCloseAnimation,
  getDialogOpenAnimation,
} from "../src/theme/dialogMotion";
import {
  MOTION_DURATION_SHORT3,
  MOTION_DURATION_SHORT4,
  MOTION_EASING_STANDARD,
  prefersReducedMotion,
} from "../src/theme/motion";
import { createRuntimeDom } from "./runtimeDom";

const css = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");

type AnimationPair = [Keyframe[], KeyframeAnimationOptions];

function dialogAnimation(
  group: ReturnType<typeof getDialogOpenAnimation>,
): KeyframeAnimationOptions | undefined {
  return (group as { dialog?: AnimationPair[] }).dialog?.[0]?.[1];
}

describe("motion tokens", () => {
  test("defines the M3 duration and easing tokens", () => {
    for (const [token, value] of [
      ["short1", "50ms"],
      ["short2", "100ms"],
      ["short3", "150ms"],
      ["short4", "200ms"],
      ["medium1", "250ms"],
      ["medium2", "300ms"],
      ["medium3", "350ms"],
      ["medium4", "400ms"],
      ["long1", "450ms"],
      ["long2", "500ms"],
      ["long3", "550ms"],
      ["long4", "600ms"],
    ] as const) {
      expect(css).toContain(`--md-sys-motion-duration-${token}: ${value}`);
    }
    expect(css).toContain(
      "--md-sys-motion-easing-standard: cubic-bezier(0.2, 0, 0, 1)",
    );
    expect(css).toContain(
      "--md-sys-motion-easing-standard-decelerate: cubic-bezier(0, 0, 0, 1)",
    );
    expect(css).toContain(
      "--md-sys-motion-easing-standard-accelerate: cubic-bezier(0.3, 0, 1, 1)",
    );
    expect(css).toContain(
      "--md-sys-motion-easing-emphasized-decelerate: cubic-bezier(0.05, 0.7, 0.1, 1)",
    );
    expect(css).toContain(
      "--md-sys-motion-easing-emphasized-accelerate: cubic-bezier(0.3, 0, 0.8, 0.15)",
    );
  });

  test("removes the global reduced motion reset", () => {
    expect(css).not.toContain("animation-duration: 1ms !important");
    expect(css).not.toContain("transition-duration: 1ms !important");
  });

  test("gates view panel movement and the skeleton pulse", () => {
    const panel = css.match(/\.gf-main > \.gf-scroll \{([\s\S]*?)\n\}/)?.[1];
    expect(panel).toBeDefined();
    expect(panel).toContain("opacity var(--md-sys-motion-duration-medium4)");
    expect(panel).toContain("translate var(--md-sys-motion-duration-medium4)");
    expect(panel).not.toContain("display var(");
    expect(panel).not.toContain("allow-discrete");

    expect(css).toContain("@starting-style");
    expect(css).toContain(".gf-main > .gf-scroll:not([hidden])");
    expect(css).not.toContain(".gf-main > .gf-scroll[hidden]");

    const reduceBlocks = Array.from(
      css.matchAll(
        /@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/g,
      ),
      (match) => match[1],
    );
    const panelReduce = reduceBlocks.find((block) =>
      block.includes(".gf-main > .gf-scroll"),
    );
    expect(panelReduce).toBeDefined();
    expect(panelReduce).toContain("translate: none");
    expect(panelReduce).toContain(
      "transition-duration: var(--md-sys-motion-duration-short2)",
    );

    const pulse = css.match(
      /@media \(prefers-reduced-motion: no-preference\) \{([\s\S]*?)\n\}/,
    )?.[1];
    expect(pulse).toBeDefined();
    expect(pulse).toContain("animation: gf-loading 1.4s ease-in-out infinite");
  });

  test("adds shared open and close motion for drawers and docked panes", () => {
    expect(css).toContain(
      "--gf-panel-duration: var(--md-sys-motion-duration-short4)",
    );
    expect(css).toContain(
      "--gf-panel-easing: var(--md-sys-motion-easing-emphasized-decelerate)",
    );
    expect(css).toContain("--gf-panel-shift: var(--gf-space-16)");

    const drawer = css.match(/\n\.gf-drawer \{([\s\S]*?)\n\}/)?.[1] ?? "";
    expect(drawer).toContain("opacity: 1");
    expect(drawer).toContain("translate: 0 0");
    expect(drawer).toContain("opacity var(--gf-panel-duration)");
    expect(drawer).toContain("translate var(--gf-panel-duration)");
    expect(css).toContain(".gf-drawer:not(.is-open)");
    expect(css).toContain(".gf-drawer:not(.is-open)::backdrop");
    expect(css).toContain(".gf-drawer[open].is-start");
    expect(css).toContain(".gf-drawer[open].is-end");
    expect(css).toContain(".gf-drawer[open]::backdrop");

    const dock = css.match(/\n\.gf-dock \{([\s\S]*?)\n\}/)?.[1] ?? "";
    expect(dock).toContain("width: 0");
    expect(dock).toContain("width var(--gf-panel-duration)");
    expect(css).toContain(".gf-dock.is-open {");
    expect(css).toContain(".gf-dock.is-start:not(.is-open)");

    const disclosure =
      css.match(/\n\.gf-disclosure \{([\s\S]*?)\n\}/)?.[1] ?? "";
    expect(disclosure).toContain("grid-template-rows: 0fr");
    expect(disclosure).toContain("visibility: hidden");
    expect(disclosure).toContain(
      "grid-template-rows var(--md-sys-motion-duration-short4)",
    );

    const openDisclosure =
      css.match(/\n\.gf-disclosure\.is-open \{([\s\S]*?)\n\}/)?.[1] ?? "";
    expect(openDisclosure).toContain("grid-template-rows: 1fr");
    expect(openDisclosure).toContain("visibility: visible");
    expect(css).toContain(".gf-disclosure.is-open:not(.is-initial)");
  });
});

describe("JavaScript motion", () => {
  test("reads the reduced motion media query and disables dialog animation", async () => {
    const dom = await createRuntimeDom();
    try {
      dom.mockProperty(dom.window, "matchMedia", () => ({
        matches: true,
        media: "(prefers-reduced-motion: reduce)",
      }));
      expect(prefersReducedMotion()).toBe(true);
      expect(getDialogOpenAnimation()).toEqual({});
      expect(getDialogCloseAnimation()).toEqual({});
    } finally {
      await dom.cleanup();
    }
  });

  test("uses the shared easing and duration constants when motion is allowed", async () => {
    const dom = await createRuntimeDom();
    try {
      dom.mockProperty(dom.window, "matchMedia", () => ({
        matches: false,
        media: "(prefers-reduced-motion: reduce)",
      }));
      expect(prefersReducedMotion()).toBe(false);
      expect(dialogAnimation(getDialogOpenAnimation())).toMatchObject({
        duration: MOTION_DURATION_SHORT4,
        easing: MOTION_EASING_STANDARD,
      });
      expect(dialogAnimation(getDialogCloseAnimation())).toMatchObject({
        duration: MOTION_DURATION_SHORT3,
        easing: MOTION_EASING_STANDARD,
      });
    } finally {
      await dom.cleanup();
    }
  });
});
