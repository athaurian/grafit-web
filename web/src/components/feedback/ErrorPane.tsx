import { Icon } from "../Icon";
import { RetryAction } from "./RetryAction";

interface Props {
  message: string;
  onRetry?: () => void;
}

export function ErrorPane({ message, onRetry }: Props) {
  return (
    <div className="gf-view-loading is-error" role="alert">
      <Icon name="warning" size={20} />
      <span>{message}</span>
      {onRetry && <RetryAction className="gf-view-retry" onClick={onRetry} />}
    </div>
  );
}
