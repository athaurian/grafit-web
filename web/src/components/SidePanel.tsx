import type { ReactNode } from "react";
import { useDismissLayer } from "./DismissalProvider";
import { ModalDrawer } from "./ModalDrawer";

export type PanelMode = "docked" | "overlay";

interface Props {
  side: "start" | "end";
  mode: PanelMode;
  open: boolean;
  label: string;
  fallbackFocus?: string;
  onClose: () => void;
  children: ReactNode;
}

export function SidePanel({
  side,
  mode,
  open,
  label,
  fallbackFocus,
  onClose,
  children,
}: Props) {
  useDismissLayer(open, onClose);

  if (mode === "overlay") {
    return (
      <ModalDrawer
        open={open}
        label={label}
        side={side}
        fallbackFocus={fallbackFocus}
        onClose={onClose}
      >
        {children}
      </ModalDrawer>
    );
  }

  return (
    <div
      className={`gf-dock is-${side}${open ? " is-open" : ""}`}
      inert={!open}
    >
      {children}
    </div>
  );
}
