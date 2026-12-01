import { ICONS, type IconName } from "../icons";

interface Props {
  name: IconName;
  size?: number;
  className?: string;
  slot?: string;
}

export function Icon({ name, size = 20, className, slot }: Props) {
  const icon = ICONS[name];
  const svg = (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox={`0 0 ${icon.width} ${icon.height}`}
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <g dangerouslySetInnerHTML={{ __html: icon.body }} />
    </svg>
  );
  return slot ? <span slot={slot}>{svg}</span> : svg;
}
