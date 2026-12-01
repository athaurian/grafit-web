import { APP_RETRY } from "../../strings";
import { Icon } from "../Icon";

interface Props {
  className?: string;
  onClick: () => void;
}

export function RetryAction({ className, onClick }: Props) {
  return (
    <button
      type="button"
      className={`gf-text-link${className ? ` ${className}` : ""}`}
      onClick={onClick}
    >
      <Icon name="restart-alt" size={16} />
      {APP_RETRY}
    </button>
  );
}
