import { useEffect, type ReactNode } from "react";
import { APP_LOADING, STATUS_NOT_SAVED } from "../strings";
import type { Status, ViewData } from "../types";
import { AppStatusPage } from "../components/AppStatusPage";
import { CourseViewLoading } from "../components/CourseViewLoading";
import { DagView } from "../components/DagView";
import { DetailPanel } from "../components/DetailPanel";
import { Matrix } from "../components/Matrix";
import { OverviewView } from "../components/OverviewView";
import { QuickSwitcher } from "../components/QuickSwitcher";
import { CompactAlert } from "../components/feedback/CompactAlert";
import { DetailLoading } from "../components/feedback/DetailLoading";
import { ErrorPane } from "../components/feedback/ErrorPane";
import { StudyView } from "../components/StudyView";
import type { PreviewStateId } from "./manifest";
import {
  mixedView,
  previewCourse,
  previewCourseMeta,
  previewStatuses,
  previewStatusesByCourse,
  previewView,
  studyCourse,
  validationErrorView,
  viewWithoutDependents,
  viewWithoutPrerequisites,
  warningView,
  zeroProgressStatuses,
} from "./fixtures";
import { PreviewShell } from "./PreviewShell";

const SELECTED = "topic-alpha";

function MatrixPreview({
  view = previewView,
  statuses = previewStatuses,
}: {
  view?: ViewData;
  statuses?: Record<string, Status>;
}) {
  return (
    <PreviewShell>
      <Matrix
        course={previewCourse}
        view={view}
        statuses={statuses}
        selectedTopic={SELECTED}
        chainOnly={false}
        onSelectTopic={() => {}}
        onInspect={() => {}}
      />
    </PreviewShell>
  );
}

function StudyPreview({
  course = previewCourse,
  view = previewView,
  selected = SELECTED,
}: {
  course?: typeof previewCourse;
  view?: ViewData;
  selected?: string;
}) {
  const topic = course.topics.find((item) => item.id === selected) ?? course.topics[0];
  return (
    <PreviewShell viewMode="study">
      <StudyView
        course={course}
        topic={topic}
        view={view}
        statuses={previewStatuses}
        onSelectTopic={() => {}}
      />
    </PreviewShell>
  );
}

function useFieldValue(selector: string, value: string) {
  useEffect(() => {
    const interval = window.setInterval(() => {
      const field = document.querySelector<HTMLInputElement>(selector);
      if (!field) return;
      window.clearInterval(interval);
      field.value = value;
      field.dispatchEvent(new Event("input", { bubbles: true }));
    }, 50);
    return () => window.clearInterval(interval);
  }, [selector, value]);
}

function useClickWhenReady(selector: string, text?: string) {
  useEffect(() => {
    const interval = window.setInterval(() => {
      const elements = Array.from(
        document.querySelectorAll<HTMLElement>(selector),
      );
      const target = text
        ? elements.find((element) => element.textContent?.includes(text))
        : elements[0];
      if (!target) return;
      window.clearInterval(interval);
      target.click();
    }, 50);
    return () => window.clearInterval(interval);
  }, [selector, text]);
}

function SidebarNoMatchPreview() {
  useFieldValue(".gf-field", "zzzz-no-match");
  return <MatrixPreview />;
}

function QuickSearchNoMatchPreview() {
  useFieldValue(".gf-switch-field", "zzzz-no-match");
  return (
    <PreviewShell
      overlay={
        <QuickSwitcher
          open
          courses={[previewCourseMeta]}
          statusesByCourse={previewStatusesByCourse}
          activeCourseId={previewCourseMeta.id}
          onClose={() => {}}
          onSelect={() => {}}
        />
      }
    >
      <Matrix
        course={previewCourse}
        view={previewView}
        statuses={previewStatuses}
        selectedTopic={SELECTED}
        chainOnly={false}
        onSelectTopic={() => {}}
        onInspect={() => {}}
      />
    </PreviewShell>
  );
}

function WarningExpandedPreview() {
  useClickWhenReady(".gf-warning-summary");
  return <MatrixPreview view={warningView(3)} />;
}

function DetailNoUnlocksExpandedPreview() {
  useClickWhenReady(".gf-section-head", "Unlocks");
  return (
    <PreviewShell
      detail={
        <DetailPanel
          course={previewCourse}
          topic={previewCourse.topics[1]}
          view={viewWithoutDependents}
          statuses={previewStatuses}
          onSelectTopic={() => {}}
          onStatusChange={() => {}}
          onClose={() => {}}
          onOpenStudy={() => {}}
        />
      }
    >
      <Matrix
        course={previewCourse}
        view={viewWithoutDependents}
        statuses={previewStatuses}
        selectedTopic="topic-beta"
        chainOnly={false}
        onSelectTopic={() => {}}
        onInspect={() => {}}
      />
    </PreviewShell>
  );
}

function StudyBibliographyExpandedPreview() {
  useClickWhenReady(".gf-study-bibliography-head");
  return (
    <StudyPreview
      course={studyCourse({}, [])}
      view={previewView}
    />
  );
}

function OverviewDataErrorPreview() {
  useEffect(() => {
    const originalFetch = window.fetch;
    window.fetch = () => Promise.reject(new Error("Request failed (422)"));
    const interval = window.setInterval(() => {
      const button = Array.from(
        document.querySelectorAll<HTMLElement>("md-outlined-button"),
      ).find((element) => element.textContent?.includes("Download JSON"));
      if (!button) return;
      window.clearInterval(interval);
      button.click();
    }, 50);
    return () => {
      window.clearInterval(interval);
      window.fetch = originalFetch;
    };
  }, []);

  return (
    <PreviewShell
      mainClass="is-overview"
      title="Overview"
      subtitle="1 course"
      showTabs={false}
      overviewOpen
      statusBar={{ viewMode: "matrix", overviewOpen: true }}
    >
      <OverviewView
        courses={[previewCourseMeta]}
        course={previewCourseMeta}
        statusesByCourse={previewStatusesByCourse}
        onOpenCourse={() => {}}
        onImported={() => {}}
        onReset={() => {}}
        onClose={() => {}}
      />
    </PreviewShell>
  );
}

function DetailPreview({
  view,
  selected,
}: {
  view: ViewData;
  selected: string;
}) {
  const topic =
    previewCourse.topics.find((item) => item.id === selected) ??
    previewCourse.topics[0];
  return (
    <PreviewShell
      detail={
        <DetailPanel
          course={previewCourse}
          topic={topic}
          view={view}
          statuses={previewStatuses}
          onSelectTopic={() => {}}
          onStatusChange={() => {}}
          onClose={() => {}}
          onOpenStudy={() => {}}
        />
      }
    >
      <Matrix
        course={previewCourse}
        view={view}
        statuses={previewStatuses}
        selectedTopic={selected}
        chainOnly={false}
        onSelectTopic={() => {}}
        onInspect={() => {}}
      />
    </PreviewShell>
  );
}

function OverviewPreview({
  courses,
  statusesByCourse,
  subtitle,
}: {
  courses: typeof previewCourseMeta[];
  statusesByCourse: Record<string, Record<string, Status>>;
  subtitle: string;
}) {
  return (
    <PreviewShell
      mainClass="is-overview"
      title="Overview"
      subtitle={subtitle}
      showTabs={false}
      overviewOpen
      statusBar={{ viewMode: "matrix", overviewOpen: true }}
    >
      <OverviewView
        courses={courses}
        course={previewCourseMeta}
        statusesByCourse={statusesByCourse}
        onOpenCourse={() => {}}
        onImported={() => {}}
        onReset={() => {}}
        onClose={() => {}}
      />
    </PreviewShell>
  );
}

function GraphPreview() {
  return (
    <PreviewShell viewMode="graph">
      <DagView
        course={previewCourse}
        view={previewView}
        statuses={previewStatuses}
        selectedTopic={SELECTED}
        chainOnly={false}
        onSelectTopic={() => {}}
      />
    </PreviewShell>
  );
}

function ContentErrorPreview({ compact = false }: { compact?: boolean }) {
  const message = "Unknown course: preview-course";
  return (
    <PreviewShell
      detail={<DetailLoading />}
      mobileAlert={
        compact ? <CompactAlert message={message} onRetry={() => {}} /> : undefined
      }
      statusBar={{ pending: true, error: message }}
    >
      <ErrorPane message={message} onRetry={() => {}} />
    </PreviewShell>
  );
}

function StaleContentErrorPreview({ compact = false }: { compact?: boolean }) {
  const message = "Request failed (503)";
  return (
    <PreviewShell
      mobileAlert={
        compact ? <CompactAlert message={message} onRetry={() => {}} /> : undefined
      }
      statusBar={{ error: message }}
    >
      <Matrix
        course={previewCourse}
        view={previewView}
        statuses={previewStatuses}
        selectedTopic={SELECTED}
        chainOnly={false}
        onSelectTopic={() => {}}
        onInspect={() => {}}
      />
    </PreviewShell>
  );
}

function StorageErrorPreview({ compact = false }: { compact?: boolean }) {
  return (
    <PreviewShell
      mobileAlert={compact ? <CompactAlert message={STATUS_NOT_SAVED} /> : undefined}
      statusBar={{ storageError: true }}
    >
      <Matrix
        course={previewCourse}
        view={previewView}
        statuses={previewStatuses}
        selectedTopic={SELECTED}
        chainOnly={false}
        onSelectTopic={() => {}}
        onInspect={() => {}}
      />
    </PreviewShell>
  );
}

function ViewLoadingPreview({ mode }: { mode: "matrix" | "graph" | "study" }) {
  return (
    <PreviewShell viewMode={mode}>
      <CourseViewLoading mode={mode} />
    </PreviewShell>
  );
}

function HeaderLoadingPreview() {
  return (
    <PreviewShell title={APP_LOADING} subtitle={undefined} detail={<DetailLoading />}>
      <CourseViewLoading mode="matrix" />
    </PreviewShell>
  );
}

function DetailLoadingPreview() {
  return (
    <PreviewShell detail={<DetailLoading />}>
      <Matrix
        course={previewCourse}
        view={previewView}
        statuses={previewStatuses}
        selectedTopic={SELECTED}
        chainOnly={false}
        onSelectTopic={() => {}}
        onInspect={() => {}}
      />
    </PreviewShell>
  );
}

function StudyEmptyPreview({
  course = previewCourse,
  view = previewView,
}: {
  course?: typeof previewCourse;
  view?: ViewData;
}) {
  return <StudyPreview course={course} view={view} />;
}

const RENDERERS: Record<PreviewStateId, () => ReactNode> = {
  "boot-loading": () => (
    <div className="gf-boot" role="status">
      {APP_LOADING}
    </div>
  ),
  "boot-error": () => <AppStatusPage variant="error" />,
  "not-found": () => <AppStatusPage variant="not-found" />,
  "error-preview": () => <AppStatusPage variant="error" />,
  "header-loading": () => <HeaderLoadingPreview />,
  "view-loading-matrix": () => <ViewLoadingPreview mode="matrix" />,
  "view-loading-graph": () => <ViewLoadingPreview mode="graph" />,
  "view-loading-study": () => <ViewLoadingPreview mode="study" />,
  "detail-loading": () => <DetailLoadingPreview />,
  "status-pending": () => (
    <PreviewShell statusBar={{ pending: true }}>
      <Matrix
        course={previewCourse}
        view={previewView}
        statuses={previewStatuses}
        selectedTopic={SELECTED}
        chainOnly={false}
        onSelectTopic={() => {}}
        onInspect={() => {}}
      />
    </PreviewShell>
  ),
  "graph-measuring": () => <GraphPreview />,
  "content-error": () => <ContentErrorPreview />,
  "content-error-compact": () => <ContentErrorPreview compact />,
  "content-error-stale": () => <StaleContentErrorPreview />,
  "content-error-stale-compact": () => <StaleContentErrorPreview compact />,
  "storage-error": () => <StorageErrorPreview />,
  "storage-error-compact": () => <StorageErrorPreview compact />,
  "graph-measurement-error": () => <GraphPreview />,
  "overview-data-error": () => <OverviewDataErrorPreview />,
  "view-validation-error": () => (
    <MatrixPreview view={validationErrorView} />
  ),
  "warning-mixed": () => <MatrixPreview view={mixedView} />,
  "warning-single": () => <MatrixPreview view={warningView(1)} />,
  "warning-multiple-collapsed": () => <MatrixPreview view={warningView(3)} />,
  "warning-multiple-expanded": () => <WarningExpandedPreview />,
  "sidebar-no-match": () => <SidebarNoMatchPreview />,
  "quick-search-no-match": () => <QuickSearchNoMatchPreview />,
  "overview-no-courses": () => (
    <OverviewPreview
      courses={[]}
      statusesByCourse={{}}
      subtitle="0 courses"
    />
  ),
  "overview-zero-progress": () => (
    <OverviewPreview
      courses={[previewCourseMeta]}
      statusesByCourse={{ "preview-course": zeroProgressStatuses }}
      subtitle="1 course"
    />
  ),
  "detail-no-prerequisites": () => (
    <DetailPreview view={viewWithoutPrerequisites} selected="topic-alpha" />
  ),
  "detail-no-unlocks-collapsed": () => (
    <DetailPreview view={viewWithoutDependents} selected="topic-beta" />
  ),
  "detail-no-unlocks-expanded": () => (
    <DetailNoUnlocksExpandedPreview />
  ),
  "study-no-prerequisites": () => (
    <StudyEmptyPreview view={viewWithoutPrerequisites} />
  ),
  "study-empty-readings": () => (
    <StudyEmptyPreview course={studyCourse({ readings: [] })} />
  ),
  "study-empty-exercises": () => (
    <StudyEmptyPreview course={studyCourse({ exercises: [] })} />
  ),
  "study-empty-recommended": () => (
    <StudyEmptyPreview course={studyCourse({ recommended: [] })} />
  ),
  "study-empty-materials": () => (
    <StudyEmptyPreview course={studyCourse({ materials: [] })} />
  ),
  "study-empty-bibliography-collapsed": () => (
    <StudyEmptyPreview course={studyCourse({}, [])} />
  ),
  "study-empty-bibliography-expanded": () => (
    <StudyBibliographyExpandedPreview />
  ),
  "matrix-break-row": () => <MatrixPreview />,
};

export function StatePreview({ state }: { state: string }) {
  const render = RENDERERS[state as PreviewStateId];
  if (!render) {
    return (
      <div className="gf-boot" role="alert">
        Unknown preview state: {state}
      </div>
    );
  }
  return <>{render()}</>;
}
