import { useEffect, useRef, type ReactNode } from "react";
import {
  APP_GRAPH,
  APP_MATRIX,
  APP_STUDY,
  APP_VIEW_ARIA,
  SIDEBAR_ARIA,
} from "../strings";
import type { ViewMode } from "../types";
import { CourseSidebar } from "../components/CourseSidebar";
import { DismissalProvider } from "../components/DismissalProvider";
import { Icon } from "../components/Icon";
import { Ribbon } from "../components/Ribbon";
import { SidePanel } from "../components/SidePanel";
import { StatusBar } from "../components/StatusBar";
import { previewCourse, previewCourseMeta } from "./fixtures";

const VIEW_INDEX: Record<ViewMode, number> = {
  matrix: 0,
  graph: 1,
  study: 2,
};

function PreviewTabs({ viewMode }: { viewMode: ViewMode }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const tabs = ref.current as (HTMLElement & { activeTabIndex?: number }) | null;
    if (tabs) tabs.activeTabIndex = VIEW_INDEX[viewMode];
  }, [viewMode]);

  return (
    <md-tabs ref={ref} class="gf-tabs" aria-label={APP_VIEW_ARIA}>
      <md-primary-tab inline-icon>
        <Icon slot="icon" name="table-view" size={18} />
        {APP_MATRIX}
      </md-primary-tab>
      <md-primary-tab inline-icon>
        <Icon slot="icon" name="account-tree" size={18} />
        {APP_GRAPH}
      </md-primary-tab>
      <md-primary-tab inline-icon>
        <Icon slot="icon" name="menu-book" size={18} />
        {APP_STUDY}
      </md-primary-tab>
    </md-tabs>
  );
}

interface Props {
  children: ReactNode;
  viewMode?: ViewMode;
  mainClass?: string;
  title?: string;
  subtitle?: string;
  showTabs?: boolean;
  sidebarOpen?: boolean;
  detail?: ReactNode;
  mobileAlert?: ReactNode;
  overlay?: ReactNode;
  overviewOpen?: boolean;
  helpOpen?: boolean;
  aboutOpen?: boolean;
  statusBar?: Partial<React.ComponentProps<typeof StatusBar>>;
}

export function PreviewShell({
  children,
  viewMode = "matrix",
  mainClass,
  title = previewCourse.name,
  subtitle = previewCourse.term,
  showTabs = true,
  sidebarOpen = true,
  detail,
  mobileAlert,
  overlay,
  overviewOpen = false,
  helpOpen = false,
  aboutOpen = false,
  statusBar,
}: Props) {
  const detailOpen = Boolean(detail);

  return (
    <DismissalProvider>
      <div className="gf-app">
        <div
          className={`gf-workspace${showTabs ? " has-view-bar" : ""}${sidebarOpen ? " has-start-panel" : ""}`}
        >
          <Ribbon
            sidebarOpen={sidebarOpen}
            detailOpen={detailOpen}
            overviewOpen={overviewOpen}
            helpOpen={helpOpen}
            aboutOpen={aboutOpen}
            onToggleSidebar={() => {}}
            onOpenSwitcher={() => {}}
            onToggleOverview={() => {}}
            onToggleDetail={() => {}}
            onToggleHelp={() => {}}
          />

          {sidebarOpen && (
            <SidePanel
              side="start"
              mode="docked"
              open
              label={SIDEBAR_ARIA}
              fallbackFocus="button[aria-label='Courses']"
              onClose={() => {}}
            >
              <CourseSidebar
                courses={[previewCourseMeta]}
                activeId={previewCourseMeta.id}
                onSelect={() => {}}
              />
            </SidePanel>
          )}

          <main className={`gf-main ${mainClass ?? `is-${viewMode}`}`} tabIndex={-1}>
            <header className="gf-course-head">
              <div>
                <h1>{title}</h1>
                {subtitle && (
                  <div className="gf-course-meta">
                    <span>{subtitle}</span>
                  </div>
                )}
              </div>
            </header>

            {showTabs && (
              <div className="gf-pane-head">
                <PreviewTabs viewMode={viewMode} />
              </div>
            )}

            {mobileAlert}
            {children}
          </main>

          {detail && (
            <SidePanel
              side="end"
              mode="docked"
              open
              label="Topic details"
              fallbackFocus="button[aria-label='Details']"
              onClose={() => {}}
            >
              {detail}
            </SidePanel>
          )}
        </div>

        <StatusBar
          viewMode={viewMode}
          overviewOpen={overviewOpen}
          helpOpen={helpOpen}
          aboutOpen={aboutOpen}
          chainOnly={false}
          pending={false}
          storageError={false}
          error={null}
          onRetry={() => {}}
          {...statusBar}
        />
      </div>
      {overlay}
    </DismissalProvider>
  );
}
