import { Icon } from "../Icon";
import { RetryAction } from "./RetryAction";

interface Props {
  message: string;
  onRetry?: () => void;
}

export function CompactAlert({ message, onRetry }: Props) {
  return (
    <div className="gf-mobile-alert" role="alert">
      <Icon name="warning" size={16} />
      <span>{message}</span>
      {onRetry && (
        <RetryAction
          className="gf-mobile-alert-retry"
          onClick={onRetry}
        />
      )}
    </div>
  );
}
