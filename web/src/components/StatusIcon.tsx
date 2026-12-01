import type { IconName } from "../icons";
import type { Status } from "../types";
import { Icon } from "./Icon";

const STATUS_ICON: Record<Status, IconName> = {
  Covered: "check-circle",
  Partial: "contrast",
  Missing: "cancel",
};

export function StatusIcon({
  status,
  size = 14,
}: {
  status: Status;
  size?: number;
}) {
  return (
    <Icon
      name={STATUS_ICON[status]}
      size={size}
      className={`gf-status-icon is-${status.toLowerCase()}`}
    />
  );
}
