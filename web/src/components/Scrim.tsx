import { useEffect, useState, type RefObject } from "react";
import { createPortal } from "react-dom";

export type ScrimScope = "panel" | "modal";

interface Props {
  open: boolean;
  scope: ScrimScope;
}

export function Scrim({ open, scope }: Props) {
  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className={`gf-scrim is-${scope}${open ? " is-open" : ""}`}
      aria-hidden="true"
    />,
    document.body,
  );
}

export function useDialogScrim(
  requested: boolean,
  dialogRef: RefObject<HTMLElement | null>,
): boolean {
  const [visible, setVisible] = useState(requested);

  useEffect(() => {
    setVisible(requested);
  }, [requested]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const show = () => setVisible(true);
    const hide = () => setVisible(false);
    dialog.addEventListener("open", show);
    dialog.addEventListener("close", hide);
    return () => {
      dialog.removeEventListener("open", show);
      dialog.removeEventListener("close", hide);
    };
  }, [dialogRef]);

  return visible;
}
