import { useEffect, useRef, type MouseEvent, type ReactNode } from "react";
import { Scrim } from "./Scrim";

interface Props {
  open: boolean;
  label: string;
  side: "start" | "end";
  fallbackFocus?: string;
  onClose: () => void;
  children: ReactNode;
}

function canFocus(element: HTMLElement | null): element is HTMLElement {
  if (!element || !document.contains(element)) return false;
  if (element.hasAttribute("disabled") || element.closest("[hidden]")) {
    return false;
  }
  const style = window.getComputedStyle(element);
  return style.display !== "none" && style.visibility !== "hidden";
}

function maxTransitionMs(element: HTMLElement): number {
  const durations = window.getComputedStyle(element).transitionDuration;
  let max = 0;
  for (const part of durations.split(",")) {
    const value = part.trim();
    if (!value) continue;
    const amount = Number.parseFloat(value);
    if (!Number.isFinite(amount)) continue;
    const ms = value.endsWith("ms") ? amount : amount * 1000;
    max = Math.max(max, ms);
  }
  return max;
}

function showDialog(dialog: HTMLDialogElement) {
  if (typeof dialog.showModal === "function") {
    dialog.showModal();
  } else {
    dialog.setAttribute("open", "");
  }
}

function closeDialog(dialog: HTMLDialogElement) {
  if (!dialog.open) return;
  if (typeof dialog.close === "function") {
    dialog.close();
  } else {
    dialog.removeAttribute("open");
  }
}

export function ModalDrawer({
  open,
  label,
  side,
  fallbackFocus,
  onClose,
  children,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const fallbackFocusRef = useRef(fallbackFocus);

  fallbackFocusRef.current = fallbackFocus;

  function restoreFocus() {
    const opener = openerRef.current;
    const fallback = fallbackFocusRef.current
      ? document.querySelector<HTMLElement>(fallbackFocusRef.current)
      : null;
    const target = canFocus(opener)
      ? opener
      : canFocus(fallback)
        ? fallback
        : document.querySelector<HTMLElement>(".gf-main");
    target?.focus();
    openerRef.current = null;
  }

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      if (!dialog.open) {
        openerRef.current = document.activeElement as HTMLElement | null;
        showDialog(dialog);
      }
      return;
    }

    if (!dialog.open) return;

    // Keep the native dialog open while the closed styles run the exit transition.
    const element = dialog;
    const duration = maxTransitionMs(element);
    let finished = false;

    function finish() {
      if (finished) return;
      finished = true;
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      element.removeEventListener("transitionend", onTransitionEnd);
      closeDialog(element);
      restoreFocus();
    }

    function onTransitionEnd(event: TransitionEvent) {
      if (event.target === element && event.propertyName === "opacity") {
        finish();
      }
    }

    if (duration <= 0) {
      finish();
      return;
    }

    dialog.addEventListener("transitionend", onTransitionEnd);
    closeTimerRef.current = window.setTimeout(finish, duration + 50);

    return () => {
      dialog.removeEventListener("transitionend", onTransitionEnd);
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    return () => {
      if (!dialog?.open) return;
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      closeDialog(dialog);
      restoreFocus();
    };
  }, []);

  function handleClick(event: MouseEvent<HTMLDialogElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const outside =
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom;
    if (outside) onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      className={`gf-drawer is-${side}${open ? " is-open" : ""}`}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={handleClick}
    >
      <Scrim open={open} scope="panel" />
      {children}
    </dialog>
  );
}
