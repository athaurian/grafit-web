import { describe, expect, test } from "bun:test";
import { SidePanel } from "../src/components/SidePanel";
import { createRuntimeDom } from "./runtimeDom";

function Body({ label }: { label: string }) {
  return <button>{label}</button>;
}

describe("SidePanel", () => {
  test("keeps docked content mounted and inert while closed", async () => {
    const runtime = await createRuntimeDom();

    try {
      await runtime.render(
        <SidePanel
          side="start"
          mode="docked"
          open
          label="Courses"
          onClose={() => {}}
        >
          <Body label="Docked" />
        </SidePanel>,
      );
      const dock = runtime.query(".gf-dock.is-start");
      expect(dock.classList.contains("is-open")).toBe(true);
      expect(dock.hasAttribute("inert")).toBe(false);
      expect(dock.textContent).toBe("Docked");

      await runtime.render(
        <SidePanel
          side="start"
          mode="docked"
          open={false}
          label="Courses"
          onClose={() => {}}
        >
          <Body label="Docked" />
        </SidePanel>,
      );

      expect(dock.classList.contains("is-open")).toBe(false);
      expect(dock.hasAttribute("inert")).toBe(true);
      expect(dock.textContent).toBe("Docked");
    } finally {
      await runtime.cleanup();
    }
  });

  test("uses the modal drawer only in overlay mode", async () => {
    const runtime = await createRuntimeDom();

    try {
      await runtime.render(
        <SidePanel
          side="end"
          mode="overlay"
          open={false}
          label="Details"
          onClose={() => {}}
        >
          <Body label="Overlay" />
        </SidePanel>,
      );
      const drawer = runtime.query<HTMLDialogElement>(
        "dialog.gf-drawer.is-end",
      );
      expect(drawer.open || drawer.hasAttribute("open")).toBe(false);
      expect(drawer.textContent).toBe("Overlay");

      await runtime.render(
        <SidePanel
          side="end"
          mode="overlay"
          open
          label="Details"
          onClose={() => {}}
        >
          <Body label="Overlay" />
        </SidePanel>,
      );
      expect(drawer.open || drawer.hasAttribute("open")).toBe(true);
      expect(drawer.textContent).toBe("Overlay");
    } finally {
      await runtime.cleanup();
    }
  });
});
