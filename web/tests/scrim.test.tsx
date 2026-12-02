import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { act, useRef } from "react";
import { Scrim, useDialogScrim } from "../src/components/Scrim";
import { createRuntimeDom } from "./runtimeDom";

const css = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");

function DialogScrimHarness({ requested }: { requested: boolean }) {
  const dialogRef = useRef<HTMLElement>(null);
  const open = useDialogScrim(requested, dialogRef);
  return (
    <>
      <div ref={dialogRef} data-testid="dialog" />
      <Scrim open={open} scope="modal" />
    </>
  );
}

describe("Scrim", () => {
  test("renders one portaled layer for the requested scope", async () => {
    const runtime = await createRuntimeDom();
    try {
      await runtime.render(<Scrim open={false} scope="panel" />);
      const scrim = runtime.window.document.querySelector(".gf-scrim");
      expect(scrim).not.toBeNull();
      expect(scrim!.classList.contains("is-panel")).toBe(true);
      expect(scrim!.classList.contains("is-open")).toBe(false);
      expect(scrim!.getAttribute("aria-hidden")).toBe("true");

      await runtime.render(<Scrim open scope="modal" />);
      expect(scrim!.classList.contains("is-modal")).toBe(true);
      expect(scrim!.classList.contains("is-open")).toBe(true);

      await runtime.render(<Scrim open={false} scope="modal" />);
      expect(scrim!.classList.contains("is-open")).toBe(false);
    } finally {
      await runtime.cleanup();
    }
  });

  test("hides the scrim when a Material dialog starts closing", async () => {
    const runtime = await createRuntimeDom();
    try {
      await runtime.render(<DialogScrimHarness requested />);
      const scrim = runtime.window.document.querySelector(".gf-scrim");
      expect(scrim!.classList.contains("is-open")).toBe(true);

      await act(async () => {
        runtime
          .query<HTMLElement>('[data-testid="dialog"]')
          .dispatchEvent(new runtime.window.Event("close"));
      });
      expect(scrim!.classList.contains("is-open")).toBe(false);

      await runtime.render(<DialogScrimHarness requested={false} />);
      await runtime.render(<DialogScrimHarness requested />);
      expect(scrim!.classList.contains("is-open")).toBe(true);
    } finally {
      await runtime.cleanup();
    }
  });

  test("keeps one scrim layer above shell chrome with panel cutouts", () => {
    const scrim = css.match(/\n\.gf-scrim \{([\s\S]*?)\n\}/)?.[1] ?? "";
    const panel = css.match(/\n\.gf-scrim\.is-panel \{([\s\S]*?)\n\}/)?.[1] ?? "";
    const modal = css.match(/\n\.gf-scrim\.is-modal \{([\s\S]*?)\n\}/)?.[1] ?? "";

    expect(css).toContain("--gf-scrim-z: 100");
    expect(css).toContain("--gf-scrim-color: color-mix(");
    expect(css).toContain("var(--md-sys-color-scrim) 40%");
    expect(scrim).toContain("position: fixed");
    expect(scrim).toContain("inset: 0");
    expect(scrim).toContain("z-index: var(--gf-scrim-z)");
    expect(scrim).toContain("pointer-events: none");
    expect(scrim).toContain("opacity: 0");
    expect(scrim).toContain("transition: opacity var(--gf-panel-duration) linear");
    expect(css).toContain(".gf-scrim.is-open {\n  opacity: 1;\n}");
    expect(panel).toContain("linear-gradient");
    expect(panel).toContain("transparent var(--gf-rail-width)");
    expect(panel).toContain("var(--gf-scrim-color) var(--gf-rail-width)");
    expect(modal).toContain("background: var(--gf-scrim-color)");
    expect(css).toContain("transparent var(--gf-mobile-nav-height)");
  });

  test("keeps native backdrops clear and drawer shadows directional", () => {
    const backdrop = css.match(/\n\.gf-drawer::backdrop \{([\s\S]*?)\n\}/)?.[1] ?? "";
    const drawerPanel =
      css.match(
        /\n\.gf-drawer > \.gf-sidebar,\n\.gf-drawer > \.gf-detail \{([\s\S]*?)\n\}/,
      )?.[1] ?? "";
    const startEdge =
      css.match(
        /\n\.gf-drawer\.is-start > \.gf-sidebar::after \{([\s\S]*?)\n\}/,
      )?.[1] ?? "";
    const endEdge =
      css.match(/\n\.gf-drawer\.is-end > \.gf-detail::after \{([\s\S]*?)\n\}/)?.[1] ??
      "";
    const materialDialog = css.match(/\nmd-dialog \{([\s\S]*?)\n\}/)?.[1] ?? "";

    expect(backdrop).toContain("background: transparent");
    expect(backdrop).not.toContain("linear-gradient");
    expect(drawerPanel).toContain("position: relative");
    expect(drawerPanel).not.toContain("box-shadow");
    expect(startEdge).toContain("left: 100%");
    expect(startEdge).toContain(
      "linear-gradient(to right, var(--gf-panel-edge-shadow), transparent)",
    );
    expect(endEdge).toContain("right: 100%");
    expect(endEdge).toContain(
      "linear-gradient(to left, var(--gf-panel-edge-shadow), transparent)",
    );
    expect(materialDialog).toContain("--md-sys-color-scrim: transparent");
    expect(css).toContain(".gf-workspace.has-start-panel .gf-rail {");
    expect(css).toContain("border-right-color: transparent");
  });
});
