import { forwardRef } from "react";
import { STATUSES, type Status } from "../types";
import { Icon } from "./Icon";
import { StatusIcon } from "./StatusIcon";

interface Props {
  current: Status;
  onSelect: (status: Status) => void;
}

export const StatusMenu = forwardRef<HTMLElement, Props>(function StatusMenu(
  { current, onSelect },
  ref,
) {
  return (
    <md-menu ref={ref} positioning="fixed">
      {STATUSES.map((status) => (
        <md-menu-item
          key={status}
          role="menuitemradio"
          aria-checked={status === current}
          onClick={() => onSelect(status)}
        >
          <span slot="headline" className="gf-menu-status">
            <StatusIcon status={status} size={16} />
            <span>{status}</span>
            {status === current && (
              <Icon
                name="check-circle"
                size={16}
                className="gf-menu-check"
              />
            )}
          </span>
        </md-menu-item>
      ))}
    </md-menu>
  );
});
