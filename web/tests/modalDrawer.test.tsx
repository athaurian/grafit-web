import { describe, expect, test } from "bun:test";
import { act, StrictMode, useState } from "react";
import { ModalDrawer } from "../src/components/ModalDrawer";
import { createRuntimeDom } from "./runtimeDom";

function DrawerHarness({ fallbackFocus }: { fallbackFocus?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button id="opener" onClick={() => setOpen(true)}>
        Open drawer
      </button>
      <button id="fallback">Fallback</button>
      <ModalDrawer
        open={open}
        label="Test drawer"
        side="start"
        fallbackFocus={fallbackFocus}
        onClose={() => setOpen(false)}
      >
        <button>Inside</button>
      </ModalDrawer>
    </>
  );
}

describe("ModalDrawer", () => {
  test("closes on cancel and returns focus to the opener", async () => {
    const runtime = await createRuntimeDom();
    try {
      await runtime.render(<DrawerHarness />);
      const opener = runtime.query<HTMLButtonElement>("#opener");
      opener.focus();
      await act(async () => {
        opener.dispatchEvent(new runtime.window.MouseEvent("click", { bubbles: true }));
      });

      const drawer = runtime.query<HTMLDialogElement>("dialog.gf-drawer");
      const scrim = runtime.window.document.querySelector(".gf-scrim.is-panel");
      expect(drawer.open).toBe(true);
      expect(drawer.getAttribute("aria-modal")).toBe("true");
      expect(drawer.contains(runtime.window.document.activeElement)).toBe(true);
      expect(scrim).not.toBeNull();
      expect(scrim!.classList.contains("is-open")).toBe(true);

      await act(async () => {
        drawer.dispatchEvent(new runtime.window.Event("cancel", { cancelable: true }));
      });

      expect(runtime.container.querySelector("dialog.gf-drawer")).toBe(drawer);
      expect(drawer.open).toBe(false);
      expect(scrim!.classList.contains("is-open")).toBe(false);
      expect(runtime.window.document.activeElement).toBe(opener);
    } finally {
      await runtime.cleanup();
    }
  });

  test("uses the fallback when the opener becomes disabled", async () => {
    const runtime = await createRuntimeDom();
    try {
      await runtime.render(<DrawerHarness fallbackFocus="#fallback" />);
      const opener = runtime.query<HTMLButtonElement>("#opener");
      opener.focus();
      await act(async () => {
        opener.dispatchEvent(new runtime.window.MouseEvent("click", { bubbles: true }));
      });
      opener.disabled = true;
      const drawer = runtime.query<HTMLDialogElement>("dialog.gf-drawer");

      await act(async () => {
        drawer.dispatchEvent(new runtime.window.Event("cancel", { cancelable: true }));
      });

      expect(runtime.window.document.activeElement).toBe(runtime.query("#fallback"));
    } finally {
      await runtime.cleanup();
    }
  });

  test("keeps focus restore under StrictMode effect replay", async () => {
    const runtime = await createRuntimeDom();
    try {
      await runtime.render(
        <StrictMode>
          <DrawerHarness />
        </StrictMode>,
      );
      const opener = runtime.query<HTMLButtonElement>("#opener");
      opener.focus();
      await act(async () => {
        opener.dispatchEvent(new runtime.window.MouseEvent("click", { bubbles: true }));
      });
      const drawer = runtime.query<HTMLDialogElement>("dialog.gf-drawer");

      await act(async () => {
        drawer.dispatchEvent(new runtime.window.Event("cancel", { cancelable: true }));
      });

      expect(runtime.window.document.activeElement).toBe(opener);
    } finally {
      await runtime.cleanup();
    }
  });

  test("keeps the dialog mounted until the close transition ends", async () => {
    const runtime = await createRuntimeDom();
    try {
      await runtime.render(<DrawerHarness />);
      const opener = runtime.query<HTMLButtonElement>("#opener");
      opener.focus();
      await act(async () => {
        opener.dispatchEvent(new runtime.window.MouseEvent("click", { bubbles: true }));
      });
      const drawer = runtime.query<HTMLDialogElement>("dialog.gf-drawer");
      const originalGetComputedStyle = runtime.window.getComputedStyle.bind(
        runtime.window,
      );

      runtime.mockProperty(
        runtime.window,
        "getComputedStyle",
        (element: Element, pseudo?: string | null) => {
          const style = originalGetComputedStyle(element, pseudo);
          if (element !== drawer || pseudo) return style;
          return new Proxy(style, {
            get(target, property) {
              if (property === "transitionDuration") return "0.2s";
              return Reflect.get(target, property);
            },
          });
        },
      );

      await act(async () => {
        drawer.dispatchEvent(new runtime.window.Event("cancel", { cancelable: true }));
      });

      expect(drawer.open).toBe(true);
      expect(drawer.classList.contains("is-open")).toBe(false);

      await act(async () => {
        const event = new runtime.window.Event("transitionend", {
          bubbles: true,
        });
        Object.defineProperty(event, "propertyName", { value: "opacity" });
        drawer.dispatchEvent(event);
      });

      expect(drawer.open).toBe(false);
      expect(runtime.window.document.activeElement).toBe(opener);
    } finally {
      await runtime.cleanup();
    }
  });

  test("cancels a pending close when the drawer reopens", async () => {
    const runtime = await createRuntimeDom();
    try {
      await runtime.render(<DrawerHarness />);
      const opener = runtime.query<HTMLButtonElement>("#opener");
      opener.focus();
      await act(async () => {
        opener.dispatchEvent(new runtime.window.MouseEvent("click", { bubbles: true }));
      });
      const drawer = runtime.query<HTMLDialogElement>("dialog.gf-drawer");
      const originalGetComputedStyle = runtime.window.getComputedStyle.bind(
        runtime.window,
      );

      runtime.mockProperty(
        runtime.window,
        "getComputedStyle",
        (element: Element, pseudo?: string | null) => {
          const style = originalGetComputedStyle(element, pseudo);
          if (element !== drawer || pseudo) return style;
          return new Proxy(style, {
            get(target, property) {
              if (property === "transitionDuration") return "0.2s";
              return Reflect.get(target, property);
            },
          });
        },
      );

      await act(async () => {
        drawer.dispatchEvent(new runtime.window.Event("cancel", { cancelable: true }));
      });
      expect(drawer.classList.contains("is-open")).toBe(false);

      await act(async () => {
        opener.dispatchEvent(new runtime.window.MouseEvent("click", { bubbles: true }));
      });
      expect(drawer.open).toBe(true);
      expect(drawer.classList.contains("is-open")).toBe(true);

      await act(async () => {
        const event = new runtime.window.Event("transitionend", {
          bubbles: true,
        });
        Object.defineProperty(event, "propertyName", { value: "opacity" });
        drawer.dispatchEvent(event);
      });
      expect(drawer.open).toBe(true);
    } finally {
      await runtime.cleanup();
    }
  });
});
