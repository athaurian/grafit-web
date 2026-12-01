import { act, type ReactNode } from "react";
import type { Root } from "react-dom/client";
import { Window } from "happy-dom";
import { estimateTextWidth } from "../src/graph/dagLayout";

interface RuntimeDom {
  window: Window;
  container: HTMLDivElement;
  render(children: ReactNode): Promise<void>;
  query<T extends Element = Element>(selector: string): T;
  mockProperty(target: object, key: PropertyKey, value: unknown): void;
  captureConsoleErrors(): string[];
  cleanup(): Promise<void>;
}

function restoreProperty(
  target: object,
  key: PropertyKey,
  descriptor?: PropertyDescriptor,
) {
  if (descriptor) {
    Object.defineProperty(target, key, descriptor);
  } else {
    Reflect.deleteProperty(target, key);
  }
}

export async function createRuntimeDom(): Promise<RuntimeDom> {
  const browser = new Window({ url: "http://localhost/" });
  if (!browser.document.fonts) {
    Object.defineProperty(browser.document, "fonts", {
      configurable: true,
      value: { ready: Promise.resolve([]), check: () => true },
    });
  }
  if (!browser.document.createElement("canvas").getContext("2d")) {
    Object.defineProperty(browser.HTMLCanvasElement.prototype, "getContext", {
      configurable: true,
      value() {
        return {
          font: "",
          measureText(text: string) {
            return { width: estimateTextWidth(text) } as TextMetrics;
          },
        };
      },
    });
  }
  Object.defineProperty(browser.HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.setAttribute("open", "");
      this.setAttribute("aria-modal", "true");
      const target = this.querySelector<HTMLElement>(
        "button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])",
      );
      target?.focus();
    },
  });
  Object.defineProperty(browser.HTMLDialogElement.prototype, "close", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.removeAttribute("open");
      this.removeAttribute("aria-modal");
      this.dispatchEvent(new browser.Event("close"));
    },
  });
  const container = browser.document.createElement("div");
  browser.document.body.appendChild(container);

  const globalValues: Record<string, unknown> = {
    window: browser,
    document: browser.document,
    navigator: browser.navigator,
    Node: browser.Node,
    Element: browser.Element,
    HTMLElement: browser.HTMLElement,
    SVGElement: browser.SVGElement,
    SVGSVGElement: browser.SVGSVGElement,
    Event: browser.Event,
    MouseEvent: browser.MouseEvent,
    PointerEvent: browser.PointerEvent,
    WheelEvent: browser.WheelEvent,
    KeyboardEvent: browser.KeyboardEvent,
    FocusEvent: browser.FocusEvent,
    ResizeObserver: browser.ResizeObserver,
    IS_REACT_ACT_ENVIRONMENT: true,
  };
  const globalDescriptors = new Map<string, PropertyDescriptor | undefined>();
  const mockRestorers: Array<() => void> = [];

  function restoreGlobals() {
    for (const [key, descriptor] of globalDescriptors) {
      restoreProperty(globalThis, key, descriptor);
    }
  }

  for (const [key, value] of Object.entries(globalValues)) {
    globalDescriptors.set(
      key,
      Object.getOwnPropertyDescriptor(globalThis, key),
    );
    Object.defineProperty(globalThis, key, {
      configurable: true,
      writable: true,
      value,
    });
  }

  let root: Root;
  try {
    const { createRoot } = await import("react-dom/client");
    root = createRoot(container);
  } catch (error) {
    restoreGlobals();
    await browser.happyDOM.close();
    throw error;
  }

  let cleaned = false;

  function mockProperty(target: object, key: PropertyKey, value: unknown) {
    const descriptor = Object.getOwnPropertyDescriptor(target, key);
    mockRestorers.push(() => restoreProperty(target, key, descriptor));
    Object.defineProperty(target, key, {
      configurable: true,
      writable: true,
      value,
    });
  }

  return {
    window: browser,
    container,
    async render(children) {
      await act(async () => {
        root.render(children);
      });
    },
    query<T extends Element = Element>(selector: string): T {
      const element = container.querySelector<T>(selector);
      if (!element) throw new Error(`Missing runtime element for ${selector}`);
      return element;
    },
    mockProperty,
    captureConsoleErrors() {
      const errors: string[] = [];
      mockProperty(console, "error", (...args: unknown[]) => {
        errors.push(args.map(String).join(" "));
      });
      return errors;
    },
    async cleanup() {
      if (cleaned) return;
      cleaned = true;
      try {
        await act(async () => {
          root.unmount();
        });
      } finally {
        try {
          container.remove();
          await browser.happyDOM.close();
        } finally {
          for (const restore of mockRestorers.reverse()) restore();
          restoreGlobals();
        }
      }
    },
  };
}
