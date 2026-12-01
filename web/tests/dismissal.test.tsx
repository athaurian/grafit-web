import { describe, expect, test } from "bun:test";
import { act, useState } from "react";
import {
  DismissalProvider,
  useDismissLayer,
} from "../src/components/DismissalProvider";
import { createRuntimeDom } from "./runtimeDom";

function Layer({ open, onClose }: { open: boolean; onClose: () => void }) {
  useDismissLayer(open, onClose);
  return null;
}

function Stack() {
  const [first, setFirst] = useState(true);
  const [second, setSecond] = useState(true);
  return (
    <>
      <span data-first={String(first)} data-second={String(second)} />
      <Layer open={first} onClose={() => setFirst(false)} />
      <Layer open={second} onClose={() => setSecond(false)} />
    </>
  );
}

async function dispatchEscape(
  runtime: Awaited<ReturnType<typeof createRuntimeDom>>,
  target: EventTarget = runtime.window,
) {
  const event = new runtime.window.KeyboardEvent("keydown", {
    key: "Escape",
    bubbles: true,
    cancelable: true,
  });
  await act(async () => {
    target.dispatchEvent(event);
  });
  return event;
}

describe("DismissalProvider", () => {
  test("closes only the top layer and then the next one", async () => {
    const runtime = await createRuntimeDom();

    try {
      await runtime.render(
        <DismissalProvider>
          <Stack />
        </DismissalProvider>,
      );
      expect(runtime.query("[data-first]").getAttribute("data-first")).toBe(
        "true",
      );
      expect(runtime.query("[data-second]").getAttribute("data-second")).toBe(
        "true",
      );

      await dispatchEscape(runtime);
      expect(runtime.query("[data-first]").getAttribute("data-first")).toBe(
        "true",
      );
      expect(runtime.query("[data-second]").getAttribute("data-second")).toBe(
        "false",
      );

      await dispatchEscape(runtime);
      expect(runtime.query("[data-first]").getAttribute("data-first")).toBe(
        "false",
      );
      expect(runtime.query("[data-second]").getAttribute("data-second")).toBe(
        "false",
      );
    } finally {
      await runtime.cleanup();
    }
  });

  test("consumes Escape before target and bubble handlers", async () => {
    const runtime = await createRuntimeDom();

    try {
      let targetRuns = 0;
      let bubbleRuns = 0;
      const bubble = () => {
        bubbleRuns += 1;
      };

      function LocalLayer() {
        useDismissLayer(true, () => {});
        return (
          <button
            data-layer
            onKeyDown={() => {
              targetRuns += 1;
            }}
          >
            Layer
          </button>
        );
      }

      await runtime.render(
        <DismissalProvider>
          <LocalLayer />
        </DismissalProvider>,
      );
      runtime.window.addEventListener("keydown", bubble);
      const button = runtime.query("[data-layer]");
      button.addEventListener("keydown", () => {
        targetRuns += 1;
      });

      const event = await dispatchEscape(runtime, button);

      expect(event.defaultPrevented).toBe(true);
      expect(targetRuns).toBe(0);
      expect(bubbleRuns).toBe(0);
      runtime.window.removeEventListener("keydown", bubble);
    } finally {
      await runtime.cleanup();
    }
  });

  test("leaves other keys and an empty stack untouched", async () => {
    const runtime = await createRuntimeDom();

    try {
      let closes = 0;
      await runtime.render(
        <DismissalProvider>
          <Layer open onClose={() => (closes += 1)} />
        </DismissalProvider>,
      );
      const enter = new runtime.window.KeyboardEvent("keydown", {
        key: "Enter",
        bubbles: true,
        cancelable: true,
      });
      await act(async () => {
        runtime.window.dispatchEvent(enter);
      });
      expect(enter.defaultPrevented).toBe(false);
      expect(closes).toBe(0);

      await runtime.render(
        <DismissalProvider>
          <span>Empty</span>
        </DismissalProvider>,
      );
      const escape = await dispatchEscape(runtime);
      expect(escape.defaultPrevented).toBe(false);
    } finally {
      await runtime.cleanup();
    }
  });

  test("unregisters a layer when it closes without Escape", async () => {
    const runtime = await createRuntimeDom();

    function Toggle() {
      const [open, setOpen] = useState(true);
      const [closes, setCloses] = useState(0);
      useDismissLayer(open, () => setCloses((value) => value + 1));
      return (
        <button data-toggle data-closes={String(closes)} onClick={() => setOpen(false)}>
          Toggle
        </button>
      );
    }

    try {
      await runtime.render(
        <DismissalProvider>
          <Toggle />
        </DismissalProvider>,
      );
      await act(async () => {
        runtime.query("[data-toggle]").dispatchEvent(
          new runtime.window.MouseEvent("click", { bubbles: true }),
        );
      });
      await dispatchEscape(runtime);
      expect(runtime.query("[data-toggle]").getAttribute("data-closes")).toBe(
        "0",
      );
    } finally {
      await runtime.cleanup();
    }
  });

  test("works without a provider", async () => {
    const runtime = await createRuntimeDom();

    try {
      await runtime.render(<Layer open onClose={() => {}} />);
      const event = await dispatchEscape(runtime);
      expect(event.defaultPrevented).toBe(false);
    } finally {
      await runtime.cleanup();
    }
  });
});
