import { useLayoutEffect, useRef } from "react";
import {
  APP_OVERVIEW,
  HELP_ARIA,
  RIBBON_DETAILS,
  RIBBON_NAV_ARIA,
  RIBBON_SEARCH,
  SIDEBAR_TITLE,
} from "../strings";
import { Icon } from "./Icon";

interface Props {
  sidebarOpen: boolean;
  detailOpen: boolean;
  overviewOpen: boolean;
  helpOpen: boolean;
  aboutOpen: boolean;
  onToggleSidebar: () => void;
  onOpenSwitcher: () => void;
  onToggleOverview: () => void;
  onToggleDetail: () => void;
  onToggleHelp: () => void;
}

function RailItem({
  icon,
  label,
  active,
  controls,
  disabled,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  controls?: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`gf-rail-item${active ? " is-active" : ""}`}
      onClick={onClick}
      aria-pressed={active ?? undefined}
      aria-controls={controls}
      aria-label={label}
      title={label}
      disabled={disabled}
    >
      <span className="gf-rail-icon">{icon}</span>
      <span className="gf-rail-label">{label}</span>
    </button>
  );
}

export function Ribbon({
  sidebarOpen,
  detailOpen,
  overviewOpen,
  helpOpen,
  aboutOpen,
  onToggleSidebar,
  onOpenSwitcher,
  onToggleOverview,
  onToggleDetail,
  onToggleHelp,
}: Props) {
  const railRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    const compact = window.matchMedia("(max-width: 599px)");
    const sync = () => {
      if (compact.matches) {
        document.documentElement.style.removeProperty("--gf-rail-width");
        return;
      }
      const width = Math.ceil(rail.getBoundingClientRect().width);
      if (width > 0) {
        document.documentElement.style.setProperty(
          "--gf-rail-width",
          `${width}px`,
        );
      } else {
        document.documentElement.style.removeProperty("--gf-rail-width");
      }
    };
    sync();
    if (typeof ResizeObserver === "undefined") {
      return () => {
        document.documentElement.style.removeProperty("--gf-rail-width");
      };
    }
    const observer = new ResizeObserver(sync);
    observer.observe(rail);
    return () => {
      observer.disconnect();
      document.documentElement.style.removeProperty("--gf-rail-width");
    };
  }, []);

  return (
    <nav ref={railRef} className="gf-rail" aria-label={RIBBON_NAV_ARIA}>
      <RailItem
        icon={
          <Icon
            name={sidebarOpen ? "left-panel-close" : "left-panel-open"}
            size={24}
          />
        }
        label={SIDEBAR_TITLE}
        controls="course-sidebar"
        active={sidebarOpen}
        onClick={onToggleSidebar}
      />
      <RailItem
        icon={<Icon name="dashboard" size={24} />}
        label={APP_OVERVIEW}
        active={overviewOpen}
        onClick={onToggleOverview}
      />
      <RailItem
        icon={<Icon name="search" size={24} />}
        label={RIBBON_SEARCH}
        onClick={onOpenSwitcher}
      />
      <RailItem
        icon={
          <Icon
            name={detailOpen ? "right-panel-close" : "right-panel-open"}
            size={24}
          />
        }
        label={RIBBON_DETAILS}
        controls="detail-panel"
        active={detailOpen}
        disabled={helpOpen || aboutOpen || overviewOpen}
        onClick={onToggleDetail}
      />
      <RailItem
        icon={<Icon name="description" size={24} />}
        label={HELP_ARIA}
        active={helpOpen}
        onClick={onToggleHelp}
      />
    </nav>
  );
}
