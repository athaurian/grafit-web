import { useEffect, useState, type ReactNode } from "react";
import { MOTION_DURATION_SHORT4 } from "../theme/motion";

interface Props {
  open: boolean;
  id?: string;
  className?: string;
  innerClassName?: string;
  children: ReactNode;
}

export function Collapse({
  open,
  id,
  className,
  innerClassName,
  children,
}: Props) {
  const [rendered, setRendered] = useState(open);
  const [skipEntry, setSkipEntry] = useState(open);

  if (open && !rendered) setRendered(true);

  useEffect(() => {
    setSkipEntry(false);
  }, []);

  useEffect(() => {
    if (open || !rendered) return;
    const timer = window.setTimeout(
      () => setRendered(false),
      MOTION_DURATION_SHORT4 + 20,
    );
    return () => window.clearTimeout(timer);
  }, [open, rendered]);

  if (!rendered) return null;

  return (
    <div
      id={id}
      className={`gf-disclosure${open ? " is-open" : ""}${skipEntry ? " is-initial" : ""}${className ? ` ${className}` : ""}`}
    >
      <div
        className={`gf-disclosure-inner${innerClassName ? ` ${innerClassName}` : ""}`}
      >
        {children}
      </div>
    </div>
  );
}
