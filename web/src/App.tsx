import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { api } from "./lib/api";
import { AboutPage } from "./components/AboutPage";
import { AppStatusPage } from "./components/AppStatusPage";
import { CourseSidebar } from "./components/CourseSidebar";
import { DagView } from "./components/DagView";
import { DetailPanel } from "./components/DetailPanel";
import { HelpPage } from "./components/HelpPage";
import { Icon } from "./components/Icon";
import { Matrix } from "./components/Matrix";
import { OverviewView } from "./components/OverviewView";
import { QuickSwitcher } from "./components/QuickSwitcher";
import { Ribbon } from "./components/Ribbon";
import { CompactAlert } from "./components/feedback/CompactAlert";
import { DetailLoading } from "./components/feedback/DetailLoading";
import { ErrorPane } from "./components/feedback/ErrorPane";
import { SidePanel } from "./components/SidePanel";
import type { PanelMode } from "./components/SidePanel";
import { StatusBar } from "./components/StatusBar";
import { StudyView } from "./components/StudyView";
import { CourseViewLoading } from "./components/CourseViewLoading";
import { DismissalProvider } from "./components/DismissalProvider";
import { statusesForTopics } from "./lib/progress";
import { useMediaQuery } from "./hooks/useMediaQuery";
import { prefersReducedMotion } from "./theme/motion";
import {
  applyTheme,
  prefersLight,
  readStoredTheme,
  resolveTheme,
  writeStoredTheme,
  type Theme,
} from "./theme/theme";
import {
  ABOUT_TITLE,
  APP_CHAIN_TITLE,
  APP_GRAPH,
  APP_LOADING,
  APP_MATRIX,
  APP_NO_COURSES,
  APP_OVERVIEW,
  APP_STUDY,
  APP_VIEW_ARIA,
  courseCountLabel,
  HELP_ARIA,
  HELP_HEADLINE,
  RIBBON_DETAILS,
  SIDEBAR_ARIA,
  STATUS_NOT_SAVED,
} from "./strings";
import type { Course, CourseMeta, Status, ViewData, ViewMode } from "./types";

const VIEW_MODES: ViewMode[] = ["matrix", "graph", "study"];
const SIDEBAR_DOCK_QUERY = "(min-width: 1200px)";
const DETAIL_DOCK_QUERY = "(min-width: 840px)";

function progressKey(courseId: string): string {
  return `grafit:progress:${courseId}`;
}

function loadProgress(
  courseId: string,
  topicIds: readonly string[],
): Record<string, Status> {
  try {
    const raw = localStorage.getItem(progressKey(courseId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as { statuses?: Record<string, unknown> };
    const result: Record<string, Status> = {};
    const validTopicIds = new Set(topicIds);
    for (const [id, value] of Object.entries(parsed.statuses ?? {})) {
      if (
        validTopicIds.has(id) &&
        (value === "Covered" || value === "Partial" || value === "Missing")
      ) {
        result[id] = value;
      }
    }
    return result;
  } catch {
    return {};
  }
}

function saveProgress(courseId: string, statuses: Record<string, Status>): boolean {
  try {
    localStorage.setItem(
      progressKey(courseId),
      JSON.stringify({
        schema_version: "1.0",
        course_id: courseId,
        statuses,
      }),
    );
    return true;
  } catch {
    return false;
  }
}

export default function App() {
  const isLarge = useMediaQuery(SIDEBAR_DOCK_QUERY);
  const isExpanded = useMediaQuery(DETAIL_DOCK_QUERY);
  const [courses, setCourses] = useState<CourseMeta[]>([]);
  const [courseId, setCourseId] = useState<string | null>(null);
  const [course, setCourse] = useState<Course | null>(null);
  const [view, setView] = useState<ViewData | null>(null);
  const [allStatuses, setAllStatuses] = useState<
    Record<string, Record<string, Status>>
  >({});
  const [selectedTopic, setSelectedTopic] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("matrix");
  const [chainOnly, setChainOnly] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(isLarge);
  const [detailOpen, setDetailOpen] = useState(isExpanded);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [overviewOpen, setOverviewOpen] = useState(false);
  const [theme, setTheme] = useState<Theme>(() =>
    resolveTheme(readStoredTheme(), prefersLight()),
  );
  const [bootError, setBootError] = useState<string | null>(null);
  const [viewError, setViewError] = useState<string | null>(null);
  const [viewPending, setViewPending] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [retryToken, setRetryToken] = useState(0);
  const [courseRetryToken, setCourseRetryToken] = useState(0);
  const [tabsElement, setTabsElement] = useState<HTMLElement | null>(null);
  const viewRequest = useRef(0);
  const focusReturnOnAboutClose = useRef(false);
  const pendingTopic = useRef<string | null>(null);
  const sidebarMode: PanelMode = isLarge ? "docked" : "overlay";
  const detailMode: PanelMode = isExpanded ? "docked" : "overlay";
  const previousSidebarMode = useRef(sidebarMode);
  const previousDetailMode = useRef(detailMode);
  const sidebarPreference = useRef<boolean | null>(null);
  const detailPreference = useRef<boolean | null>(null);
  const studyDetailDesired = useRef(false);
  const studyReturnOpen = useRef(false);
  const viewModeRef = useRef(viewMode);
  const detailOpenRef = useRef(detailOpen);
  viewModeRef.current = viewMode;
  detailOpenRef.current = detailOpen;

  function desiredDetailOpen(view: ViewMode): boolean {
    if (view === "study") return studyDetailDesired.current;
    return detailPreference.current ?? detailMode === "docked";
  }

  function applyDetailOpen(open: boolean) {
    detailOpenRef.current = open;
    setDetailOpen(open);
  }

  function changeViewMode(next: ViewMode) {
    const current = viewModeRef.current;
    if (current === next) {
      setViewMode(next);
      return;
    }
    if (next === "study") {
      studyReturnOpen.current = detailOpenRef.current;
      studyDetailDesired.current = false;
      applyDetailOpen(false);
    } else if (current === "study") {
      applyDetailOpen(studyReturnOpen.current);
    }
    viewModeRef.current = next;
    setViewMode(next);
  }

  function handleOpenStudy() {
    if (viewModeRef.current === "study") {
      studyDetailDesired.current = false;
      applyDetailOpen(false);
      return;
    }
    changeViewMode("study");
  }

  useLayoutEffect(() => {
    if (previousSidebarMode.current === sidebarMode) return;
    previousSidebarMode.current = sidebarMode;
    setSidebarOpen(
      sidebarMode === "docked" ? (sidebarPreference.current ?? true) : false,
    );
  }, [sidebarMode]);

  useLayoutEffect(() => {
    if (previousDetailMode.current === detailMode) return;
    previousDetailMode.current = detailMode;
    if (detailMode === "overlay") {
      applyDetailOpen(false);
      return;
    }
    applyDetailOpen(
      !overviewOpen &&
        !helpOpen &&
        !aboutOpen &&
        desiredDetailOpen(viewModeRef.current),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- detail mode changes drive the pane reset
  }, [detailMode, overviewOpen, helpOpen, aboutOpen]);

  useLayoutEffect(() => {
    if (aboutOpen || !focusReturnOnAboutClose.current) return;
    focusReturnOnAboutClose.current = false;
    const help = document.querySelector<HTMLButtonElement>("button[aria-label='Help']");
    const target =
      help && !help.disabled ? help : document.querySelector<HTMLElement>(".gf-main");
    target?.focus();
  }, [aboutOpen]);

  useEffect(() => {
    if (!tabsElement) return;
    function onChange() {
      const index =
        (tabsElement as HTMLElement & { activeTabIndex?: number }).activeTabIndex ?? 0;
      setOverviewOpen(false);
      changeViewMode(VIEW_MODES[index] ?? "matrix");
    }
    tabsElement.addEventListener("change", onChange);
    return () => tabsElement.removeEventListener("change", onChange);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the handler reads the latest view state through refs
  }, [tabsElement]);

  useEffect(() => {
    if (!tabsElement) return;
    const tabs = tabsElement as HTMLElement & { activeTabIndex?: number };
    const index = VIEW_MODES.indexOf(viewMode);
    if (index >= 0 && tabs.activeTabIndex !== index) {
      tabs.activeTabIndex = index;
    }
  }, [tabsElement, viewMode]);

  useLayoutEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    const query = window.matchMedia("(prefers-color-scheme: light)");
    function onChange() {
      if (readStoredTheme() === null) {
        setTheme(prefersLight() ? "light" : "dark");
      }
    }
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    let alive = true;
    setBootError(null);
    api
      .courses()
      .then((data) => {
        if (!alive) return;
        setCourses(data.courses);
        setAllStatuses(
          Object.fromEntries(
            data.courses.map((item) => [
              item.id,
              statusesForTopics(item.topic_ids, loadProgress(item.id, item.topic_ids)),
            ]),
          ),
        );
        if (data.courses.length > 0) {
          setCourseId(data.courses[0].id);
        } else {
          setBootError(APP_NO_COURSES);
        }
      })
      .catch((error: Error) => {
        if (alive) setBootError(error.message);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!courseId) return;
    let alive = true;
    setCourse(null);
    setView(null);
    setViewError(null);
    setViewPending(false);
    setBootError(null);
    setSelectedTopic("");
    api
      .course(courseId)
      .then((data) => {
        if (!alive) return;
        setBootError(null);
        setCourse(data);
        const topicIds = data.topics.map((topic) => topic.id);
        const initial = statusesForTopics(topicIds, loadProgress(courseId, topicIds));
        setAllStatuses((previous) => ({ ...previous, [courseId]: initial }));
        const queued = pendingTopic.current;
        pendingTopic.current = null;
        setSelectedTopic(
          queued && topicIds.includes(queued) ? queued : (data.topics[0]?.id ?? ""),
        );
        setChainOnly(false);
      })
      .catch((error: Error) => {
        if (alive) setBootError(error.message);
      });
    return () => {
      alive = false;
    };
  }, [courseId, courseRetryToken]);

  const statuses = courseId ? allStatuses[courseId] : undefined;
  const activeCourse = course?.id === courseId ? course : null;
  const activeTopic = activeCourse
    ? (activeCourse.topics.find((topic) => topic.id === selectedTopic) ??
      activeCourse.topics[0])
    : null;
  const selectedCourse = courses.find((item) => item.id === courseId) ?? null;
  const contentError = viewError ?? bootError;

  useEffect(() => {
    if (!courseId || !course || course.id !== courseId) return;
    if (!statuses || !selectedTopic) return;
    const sequence = ++viewRequest.current;
    setViewPending(true);
    api
      .view(courseId, statuses, selectedTopic)
      .then((data) => {
        if (sequence !== viewRequest.current) return;
        setView(data);
        setViewError(null);
        setViewPending(false);
      })
      .catch((error: Error) => {
        if (sequence !== viewRequest.current) return;
        setViewError(error.message);
        setViewPending(false);
      });
  }, [courseId, course, statuses, selectedTopic, retryToken]);

  useEffect(() => {
    if (!courseId || !statuses) return;
    setStorageError(!saveProgress(courseId, statuses));
  }, [courseId, statuses]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const modifier = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      if (
        modifier &&
        (key === "k" || key === "o" || key === "g") &&
        document.querySelector("#progress-confirm-dialog[open]")
      ) {
        event.preventDefault();
        return;
      }
      if (modifier && (key === "k" || key === "o")) {
        event.preventDefault();
        setSwitcherOpen((value) => !value);
        return;
      }
      if (modifier && key === "g") {
        event.preventDefault();
        const returningToMatrix = overviewOpen || helpOpen || aboutOpen;
        if (aboutOpen) focusReturnOnAboutClose.current = true;
        setAboutOpen(false);
        setHelpOpen(false);
        if (returningToMatrix) {
          setOverviewOpen(false);
          changeViewMode("matrix");
          applyDetailOpen(desiredDetailOpen("matrix"));
          return;
        }
        const index = VIEW_MODES.indexOf(viewModeRef.current);
        changeViewMode(VIEW_MODES[(index + 1) % VIEW_MODES.length] ?? "matrix");
        return;
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyboard actions read the latest view state through refs
  }, [helpOpen, aboutOpen, overviewOpen, detailMode]);

  function handleStatus(topicId: string, status: Status) {
    if (!courseId) return;
    setAllStatuses((previous) => {
      const current = previous[courseId] ?? {};
      if (current[topicId] === status) return previous;
      return { ...previous, [courseId]: { ...current, [topicId]: status } };
    });
  }

  function persistCourses(entries: Record<string, Record<string, Status>>) {
    let failed = false;
    for (const [id, value] of Object.entries(entries)) {
      if (!saveProgress(id, value)) failed = true;
    }
    setStorageError(failed);
  }

  function handleImported(imported: Record<string, Record<string, Status>>) {
    setAllStatuses((previous) => ({ ...previous, ...imported }));
    persistCourses(imported);
  }

  function handleReset() {
    const reset = Object.fromEntries(
      courses.map((item) => [item.id, statusesForTopics(item.topic_ids)]),
    );
    setAllStatuses((previous) => ({ ...previous, ...reset }));
    persistCourses(reset);
  }

  function handleInspect(topicId: string) {
    setAboutOpen(false);
    setHelpOpen(false);
    setSelectedTopic(topicId);
    if (overviewOpen) {
      setOverviewOpen(false);
      changeViewMode("matrix");
    } else if (viewModeRef.current === "study") {
      return;
    }
    detailPreference.current = true;
    applyDetailOpen(true);
  }

  function handleMatrixSelect(topicId: string) {
    setAboutOpen(false);
    setHelpOpen(false);
    setSelectedTopic(topicId);
    if (detailMode === "docked") {
      detailPreference.current = true;
      applyDetailOpen(true);
    }
  }

  function handleGraphSelect(topicId: string) {
    setAboutOpen(false);
    setHelpOpen(false);
    setSelectedTopic(topicId);
    if (detailMode === "docked") {
      detailPreference.current = true;
      applyDetailOpen(true);
    }
  }

  function handleCourseSelect(id: string) {
    pendingTopic.current = null;
    setAboutOpen(false);
    setOverviewOpen(false);
    setHelpOpen(false);
    setCourseId(id);
    changeViewMode("matrix");
    if (sidebarMode === "overlay") {
      setSidebarOpen(false);
    }
  }

  function handleSwitcherSelect(topicId: string) {
    const match = courses.find((item) => item.topic_ids.includes(topicId));
    setSwitcherOpen(false);
    setHelpOpen(false);
    setAboutOpen(false);
    setOverviewOpen(false);
    changeViewMode("matrix");
    detailPreference.current = true;
    applyDetailOpen(true);
    if (sidebarMode === "overlay") {
      setSidebarOpen(false);
    }
    if (!match) return;
    if (match.id === courseId) {
      if (course?.id === courseId) {
        pendingTopic.current = null;
        setSelectedTopic(topicId);
      } else {
        pendingTopic.current = topicId;
      }
    } else {
      pendingTopic.current = topicId;
      setCourseId(match.id);
    }
  }

  function handleToggleOverview() {
    const next = !overviewOpen;
    setAboutOpen(false);
    setHelpOpen(false);
    setOverviewOpen(next);
    applyDetailOpen(next ? false : desiredDetailOpen(viewModeRef.current));
  }

  function handleToggleHelp() {
    const next = !helpOpen;
    setAboutOpen(false);
    setOverviewOpen(false);
    setHelpOpen(next);
    applyDetailOpen(next ? false : desiredDetailOpen(viewModeRef.current));
  }

  function handleCloseOverview() {
    setOverviewOpen(false);
    applyDetailOpen(desiredDetailOpen(viewModeRef.current));
  }

  function handleCloseHelp() {
    setHelpOpen(false);
    applyDetailOpen(desiredDetailOpen(viewModeRef.current));
  }

  function handleOpenAbout() {
    setHelpOpen(false);
    setAboutOpen(true);
    setOverviewOpen(false);
    setSidebarOpen(false);
    applyDetailOpen(false);
  }

  function handleCloseAbout() {
    focusReturnOnAboutClose.current = true;
    setAboutOpen(false);
    applyDetailOpen(desiredDetailOpen(viewModeRef.current));
  }

  function handleToggleSidebar() {
    const next = !sidebarOpen;
    sidebarPreference.current = next;
    setSidebarOpen(next);
  }

  function handleSidebarClose() {
    sidebarPreference.current = false;
    setSidebarOpen(false);
  }

  function handleToggleDetail() {
    if (overviewOpen || aboutOpen || helpOpen) return;
    const next = !detailOpenRef.current;
    detailPreference.current = next;
    if (viewModeRef.current === "study") {
      studyDetailDesired.current = next;
      studyReturnOpen.current = next;
    }
    applyDetailOpen(next);
  }

  function handleDetailClose() {
    detailPreference.current = false;
    if (viewModeRef.current === "study") {
      studyDetailDesired.current = false;
      studyReturnOpen.current = false;
    }
    applyDetailOpen(false);
  }

  function handleToggleTheme(next: Theme) {
    writeStoredTheme(next);
    const update = () => {
      applyTheme(next);
      flushSync(() => setTheme(next));
    };
    if (typeof document.startViewTransition !== "function" || prefersReducedMotion()) {
      update();
      return;
    }
    try {
      document.startViewTransition(update);
    } catch {
      update();
    }
  }

  function handleContentRetry() {
    if (activeCourse) setRetryToken((value) => value + 1);
    else setCourseRetryToken((value) => value + 1);
  }

  if (!courseId) {
    if (bootError) {
      return <AppStatusPage variant="error" />;
    }

    return (
      <div className="gf-boot" role="status">
        {APP_LOADING}
      </div>
    );
  }

  const detailContent =
    activeCourse && activeTopic && view && statuses ? (
      <DetailPanel
        key={`${activeCourse.id}:${activeTopic.id}`}
        course={activeCourse}
        topic={activeTopic}
        view={view}
        statuses={statuses}
        onSelectTopic={setSelectedTopic}
        onStatusChange={handleStatus}
        onClose={handleDetailClose}
        onOpenStudy={handleOpenStudy}
      />
    ) : (
      <DetailLoading />
    );

  const showViewBar = !aboutOpen && !helpOpen && !overviewOpen;

  function renderChainToggle(className: string, id?: string) {
    return (
      <md-icon-button
        id={id}
        className={`gf-chain-toggle ${className}${chainOnly ? " is-active" : ""}`}
        title={APP_CHAIN_TITLE}
        aria-label={APP_CHAIN_TITLE}
        aria-pressed={chainOnly}
        onClick={() => setChainOnly((value) => !value)}
      >
        <Icon name="center-focus-strong" size={20} />
      </md-icon-button>
    );
  }

  return (
    <DismissalProvider>
      <div className="gf-app">
        <div
          className={`gf-workspace${showViewBar ? " has-view-bar" : ""}${sidebarOpen ? " has-start-panel" : ""}`}
        >
          <Ribbon
            sidebarOpen={sidebarOpen}
            detailOpen={detailOpen}
            overviewOpen={overviewOpen}
            helpOpen={helpOpen}
            aboutOpen={aboutOpen}
            onToggleSidebar={handleToggleSidebar}
            onOpenSwitcher={() => setSwitcherOpen(true)}
            onToggleOverview={handleToggleOverview}
            onToggleDetail={handleToggleDetail}
            onToggleHelp={handleToggleHelp}
          />

          <SidePanel
            side="start"
            mode={sidebarMode}
            open={sidebarOpen}
            label={SIDEBAR_ARIA}
            fallbackFocus="button[aria-label='Courses']"
            onClose={handleSidebarClose}
          >
            <CourseSidebar
              courses={courses}
              activeId={courseId}
              onSelect={handleCourseSelect}
            />
          </SidePanel>

          <main
            className={`gf-main is-${aboutOpen ? "about" : helpOpen ? "help" : overviewOpen ? "overview" : viewMode}`}
            tabIndex={-1}
          >
            <header className="gf-course-head">
              <div>
                <h1>
                  {aboutOpen
                    ? ABOUT_TITLE
                    : helpOpen
                      ? HELP_ARIA
                      : overviewOpen
                        ? APP_OVERVIEW
                        : (selectedCourse?.name ?? APP_LOADING)}
                </h1>
                {!aboutOpen && (helpOpen || selectedCourse) && (
                  <div className="gf-course-meta">
                    <span>
                      {helpOpen
                        ? HELP_HEADLINE
                        : overviewOpen
                          ? courseCountLabel(courses.length)
                          : selectedCourse?.term}
                    </span>
                  </div>
                )}
              </div>
              {showViewBar && (viewMode === "matrix" || viewMode === "graph") && (
                <div className="gf-course-head-actions">
                  {renderChainToggle("gf-chain-toggle-mobile")}
                </div>
              )}
            </header>

            {showViewBar && (
              <div className="gf-pane-head">
                <md-tabs
                  ref={setTabsElement}
                  class="gf-tabs"
                  aria-label={APP_VIEW_ARIA}
                >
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
                {(viewMode === "matrix" || viewMode === "graph") && (
                  <div className="gf-pane-actions">
                    {renderChainToggle("gf-chain-toggle-desktop", "chain-toggle")}
                  </div>
                )}
              </div>
            )}

            {!aboutOpen &&
              !helpOpen &&
              (storageError || (!overviewOpen && contentError)) && (
                <CompactAlert
                  message={
                    overviewOpen ? STATUS_NOT_SAVED : (contentError ?? STATUS_NOT_SAVED)
                  }
                  onRetry={
                    !overviewOpen && contentError ? handleContentRetry : undefined
                  }
                />
              )}

            {!aboutOpen && helpOpen ? (
              <HelpPage
                theme={theme}
                onToggleTheme={handleToggleTheme}
                onOpenAbout={handleOpenAbout}
                onClose={handleCloseHelp}
              />
            ) : !aboutOpen && overviewOpen && selectedCourse ? (
              <OverviewView
                courses={courses}
                course={selectedCourse}
                statusesByCourse={allStatuses}
                onOpenCourse={handleCourseSelect}
                onImported={handleImported}
                onReset={handleReset}
                onClose={handleCloseOverview}
              />
            ) : activeCourse && view && statuses ? (
              <>
                <Matrix
                  course={activeCourse}
                  view={view}
                  statuses={statuses}
                  selectedTopic={activeTopic?.id ?? ""}
                  chainOnly={chainOnly}
                  onSelectTopic={handleMatrixSelect}
                  onInspect={handleInspect}
                  hidden={aboutOpen || viewMode !== "matrix"}
                />
                <DagView
                  key={activeCourse.id}
                  course={activeCourse}
                  view={view}
                  statuses={statuses}
                  selectedTopic={activeTopic?.id ?? ""}
                  chainOnly={chainOnly}
                  onSelectTopic={handleGraphSelect}
                  hidden={aboutOpen || viewMode !== "graph"}
                />
                {activeTopic && (
                  <StudyView
                    course={activeCourse}
                    topic={activeTopic}
                    view={view}
                    statuses={statuses}
                    onSelectTopic={setSelectedTopic}
                    hidden={aboutOpen || viewMode !== "study"}
                  />
                )}
              </>
            ) : !aboutOpen && !overviewOpen ? (
              contentError ? (
                <ErrorPane message={contentError} onRetry={handleContentRetry} />
              ) : (
                <CourseViewLoading mode={viewMode} />
              )
            ) : null}

            <AboutPage hidden={!aboutOpen} theme={theme} onBack={handleCloseAbout} />
          </main>

          <SidePanel
            side="end"
            mode={detailMode}
            open={detailOpen}
            label={RIBBON_DETAILS}
            fallbackFocus="button[aria-label='Details']"
            onClose={handleDetailClose}
          >
            {detailContent}
          </SidePanel>
        </div>

        <StatusBar
          viewMode={viewMode}
          overviewOpen={overviewOpen}
          helpOpen={helpOpen}
          aboutOpen={aboutOpen}
          chainOnly={chainOnly}
          pending={
            !overviewOpen && !helpOpen && !aboutOpen && (viewPending || !activeCourse)
          }
          storageError={storageError}
          error={overviewOpen || helpOpen || aboutOpen ? null : contentError}
          onRetry={handleContentRetry}
        />

        {courses.length > 0 && (
          <QuickSwitcher
            open={switcherOpen}
            courses={courses}
            statusesByCourse={allStatuses}
            activeCourseId={courseId}
            onClose={() => setSwitcherOpen(false)}
            onSelect={handleSwitcherSelect}
          />
        )}
      </div>
    </DismissalProvider>
  );
}
