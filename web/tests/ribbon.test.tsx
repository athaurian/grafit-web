import { describe, expect, test } from "bun:test";
import { Ribbon } from "../src/components/Ribbon";
import { createRuntimeDom } from "./runtimeDom";

function renderRibbon(matchesCompact: boolean, railWidth: number) {
  return createRuntimeDom().then(async (runtime) => {
    runtime.mockProperty(runtime.window, "matchMedia", (query: string) => ({
      matches: matchesCompact && query.includes("max-width: 599px"),
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }));
    runtime.mockProperty(
      runtime.window.HTMLElement.prototype,
      "getBoundingClientRect",
      function (this: HTMLElement) {
        const width = this.classList.contains("gf-rail") ? railWidth : 0;
        return new runtime.window.DOMRect(0, 0, width, 900);
      },
    );
    await runtime.render(
      <Ribbon
        sidebarOpen={false}
        detailOpen={false}
        overviewOpen={false}
        helpOpen={false}
        aboutOpen={false}
        onToggleSidebar={() => {}}
        onOpenSwitcher={() => {}}
        onToggleOverview={() => {}}
        onToggleDetail={() => {}}
        onToggleHelp={() => {}}
      />,
    );
    return runtime;
  });
}

describe("Ribbon width sync", () => {
  test("publishes the measured rail width for pane offsets", async () => {
    const runtime = await renderRibbon(false, 82);
    try {
      expect(
        runtime.window.document.documentElement.style.getPropertyValue(
          "--gf-rail-width",
        ),
      ).toBe("82px");
    } finally {
      await runtime.cleanup();
    }
  });

  test("clears the measured width in compact layouts", async () => {
    const runtime = await renderRibbon(true, 390);
    try {
      expect(
        runtime.window.document.documentElement.style.getPropertyValue(
          "--gf-rail-width",
        ),
      ).toBe("");
    } finally {
      await runtime.cleanup();
    }
  });
});
