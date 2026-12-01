// All user-facing copy lives here. Keep this module small and framework free.

// Shared
export const QUICK_SEARCH = "Quick search";
export const STATUS_LABEL = "Status";

export function requestFailed(status: number): string {
  return `Request failed (${status})`;
}

// App shell
export const APP_LOADING = "Loading Grafit…";
export const APP_LOAD_ERROR = "Grafit could not be loaded.";
export const APP_ERROR_DESCRIPTION =
  "Something went wrong while loading Grafit. Check the connection, then try again.";
export const APP_NO_COURSES = "No course files found.";
export const APP_RETRY = "Retry";

// Status pages
export const NOT_FOUND_TITLE = "Page not found";
export const NOT_FOUND_DESCRIPTION =
  "The address may be mistyped, or the page may have moved.";
export const NOT_FOUND_ACTION = "Back to Grafit";
export const APP_VIEW_ARIA = "Course views";
export const APP_MATRIX = "Matrix";
export const APP_GRAPH = "Graph";
export const APP_STUDY = "Study";
export const APP_OVERVIEW = "Overview";
export const APP_CHAIN_TITLE =
  "Show the selected topic with its earlier topics";

// Ribbon
export const RIBBON_NAV_ARIA = "Main navigation";
export const RIBBON_SEARCH = "Search";
export const RIBBON_DETAILS = "Details";

// Course sidebar
export const SIDEBAR_ARIA = "Course list";
export const SIDEBAR_TITLE = "Courses";
export const SIDEBAR_FILTER = "Filter courses";
export const SIDEBAR_NO_MATCH = "No matches.";

export function topicCount(count: number): string {
  return `${count} ${count === 1 ? "topic" : "topics"}`;
}

// Matrix
export const MATRIX_BREAK = "Midterm break";
export const MATRIX_WEEK = "Week";
export const MATRIX_TOPIC = "Topic";
export const MATRIX_TITLE = "Weekly matrix";
export const MATRIX_SUBTITLE =
  "Select a topic, then use Details to update its status.";

export function weekRange(from: number, to: number): string {
  return from === to ? String(from) : `${from}-${to}`;
}

// Graph view
export const DAG_ARIA = "Topic prerequisite graph";
export const DAG_NO_PREREQUISITES = "No prerequisites";
export const DAG_NO_DEPENDENTS = "No unlocked topics";
export const DAG_ISOLATED_LABEL = "No learning progression links";
export const DAG_MODE_CHAIN = "Earlier topics";
export const DAG_DIRECT = "Direct link";
export const DAG_CONTEXT = "Context link";
export const DAG_REQUIRES = "Prerequisites";
export const DAG_UNLOCKS = "Unlocks";
export const DAG_ZOOM_ARIA = "Graph zoom";
export const DAG_ZOOM_IN = "Zoom in";
export const DAG_ZOOM_OUT = "Zoom out";
export const DAG_ZOOM_FIT = "Fit graph";
export const DAG_METRICS_ERROR =
  "The graph cannot measure text in this browser.";

export function zoomPercent(percent: number): string {
  return `${percent}%`;
}

export function weekStatus(week: number, status: string): string {
  return `Week ${week}, ${status}`;
}

export function prerequisiteList(labels: string): string {
  return `Prerequisites: ${labels}`;
}

export function dependentList(labels: string): string {
  return `Unlocks: ${labels}`;
}

// Summary alerts
export const SUMMARY_INSPECT = "Inspect";
export const SUMMARY_REVIEW = "Review";

export function coverageWarning(topic: string, prerequisite: string): string {
  return `${topic} is marked Covered, but ${prerequisite} is not Covered.`;
}

export function prerequisiteWarningSummary(count: number): string {
  return `${count} prerequisite chain warning${count === 1 ? "" : "s"}`;
}

// Detail panel
export const DETAIL_ARIA = "Topic details";
export const DETAIL_PREREQUISITES = "Prerequisites";
export const DETAIL_NO_PREREQUISITES = "Foundational topic";
export const DETAIL_UNLOCKS = "Unlocks";
export const DETAIL_NO_DEPENDENTS = "No unlocked topics";
export const DETAIL_TRANSPARENCY = "Transparency";
export const DETAIL_SCOPE = "Scope";
export const DETAIL_AUDIT_STATUS = "Audit status";
export const DETAIL_NOT_AUDITED = "Not audited";
export const DETAIL_REVIEWED = "Reviewed";
export const DETAIL_PUBLICATION_READY = "Archive readiness";
export const DETAIL_YES = "Yes";
export const DETAIL_NO = "No";
export const DETAIL_CLOSE = "Close topic details";
export const DETAIL_OPEN_STUDY = "Open in Study";

export function weekDetail(week: number): string {
  return `Week ${week}`;
}

// Overview
export const PROGRESS_ARIA = "All-courses progress";
export const PROGRESS_OVERALL = "Overall coverage";
export const PROGRESS_COURSES = "Courses";
export const PROGRESS_CURRENT = "Current course";
export const PROGRESS_OPEN = "Open";
export const PROGRESS_EMPTY = "No courses available.";
export const PROGRESS_MANAGE_DATA = "Manage data";
export const PROGRESS_EXPORT = "Download JSON";
export const PROGRESS_LOAD = "Load JSON";
export const PROGRESS_RESET = "Reset all progress";
export const PROGRESS_EXPORTED = "All progress downloaded as JSON.";
export const PROGRESS_RESET_DONE =
  "All progress reset. Every topic is now Missing.";
export const PROGRESS_STORAGE = "Progress is stored only in this browser.";
export const PROGRESS_CONFIRM_LOAD_TITLE = "Load progress JSON?";
export const PROGRESS_CONFIRM_RESET_TITLE = "Reset all progress?";
export const PROGRESS_CONFIRM_ACTION = "Confirm";
export const PROGRESS_CONFIRM_CANCEL = "Cancel";

export function courseCountLabel(count: number): string {
  return `${count} ${count === 1 ? "course" : "courses"}`;
}

export function progressStartedLabel(started: number, total: number): string {
  return `${started} of ${total} started`;
}

export function progressTopicsCovered(covered: number, total: number): string {
  return `${covered} of ${total} topics covered`;
}

export function progressDataScope(): string {
  return "Export, import, and reset apply to every course.";
}

export function progressConfirmLoadBody(): string {
  return "Loading replaces progress for every course in the file.";
}

export function progressConfirmResetBody(): string {
  return "This sets every topic in every course to Missing.";
}

export function progressImportSummary(
  changed: number,
  courses: number,
): string {
  if (changed === 0) {
    return `Progress loaded. No status changes across ${courseCountLabel(courses)}.`;
  }
  return `Progress loaded. ${changed} ${
    changed === 1 ? "status" : "statuses"
  } changed across ${courseCountLabel(courses)}.`;
}

// Study view
export const STUDY_ARIA = "Topic study";
export const STUDY_READINGS = "Readings";
export const STUDY_EXERCISES = "Exercises";
export const STUDY_RECOMMENDED = "Recommended resources";
export const STUDY_MATERIALS = "Materials";
export const STUDY_BIBLIOGRAPHY = "Course bibliography";
export const STUDY_NO_PUBLIC_LINK = "No public link";
export const STUDY_EXTERNAL_LINK = "Opens in a new tab";
export const STUDY_PREREQUISITES = "Prerequisites";
export const STUDY_NO_PREREQUISITES = "Foundational topic";
export const STUDY_EMPTY_READINGS =
  "No published readings for this topic yet.";
export const STUDY_EMPTY_EXERCISES =
  "No published exercises for this topic yet.";
export const STUDY_EMPTY_RECOMMENDED =
  "No published recommendations for this topic yet.";
export const STUDY_EMPTY_MATERIALS =
  "No published materials for this topic yet.";
export const STUDY_EMPTY_BIBLIOGRAPHY =
  "No sources have been published for this course yet.";

export function exerciseKindLabel(kind: string): string {
  const labels: Record<string, string> = {
    textbook: "Textbook",
    practice_set: "Practice",
    past_exam: "Past exam",
    quiz: "Quiz",
    lab: "Lab",
  };
  return labels[kind] ?? kind;
}

export function bibliographyKindLabel(kind: string): string {
  const labels: Record<string, string> = {
    book: "Book",
    open_textbook: "Textbook",
    course_notes: "Course notes",
    documentation: "Docs",
    video: "Video",
    website: "Website",
    tool: "Tool",
  };
  return labels[kind] ?? kind;
}

export function materialKindLabel(kind: string): string {
  const labels: Record<string, string> = {
    slide: "Slide",
    lab: "Lab",
    material: "Material",
    practice: "Practice",
  };
  return labels[kind] ?? kind;
}

export function bibliographyCitation(entry: {
  authors: string[];
  edition: string | null;
  year: number | null;
  publisher: string | null;
}): string {
  const parts = [...entry.authors];
  if (entry.edition) parts.push(`${entry.edition} edition`);
  if (entry.year) parts.push(String(entry.year));
  if (entry.publisher && !parts.includes(entry.publisher)) {
    parts.push(entry.publisher);
  }
  return parts.join(", ");
}

export function deckSlidePointer(numbers: number[]): string {
  const label = numbers.length === 1 ? "Deck slide" : "Deck slides";
  return `${label} ${numbers.join(", ")}`;
}

export function auditStatusLabel(status: string): string {
  return status === "Not Audited" ? DETAIL_NOT_AUDITED : status;
}

export function sourceFootnote(source: string): string {
  return `Source: ${source}.`;
}

// Quick switcher
export const QUICK_HEADLINE = "Search topics";
export const QUICK_RESULTS_ARIA = "Search results";
export const QUICK_NO_MATCH = "No matching topics.";
export const QUICK_NAVIGATE = "navigate";
export const QUICK_OPEN = "open";
export const QUICK_CLOSE = "close";

// About page
export const ABOUT_TITLE = "About Grafit";
export const ABOUT_BACK = "Back to app";
export const ABOUT_APPEARANCE_TITLE = "Appearance";
export const ABOUT_THEME_LABEL = "Light mode";
export const ABOUT_THEME_DESCRIPTION =
  "Switch between the dark and light themes.";
export const ABOUT_INTRO =
  "Grafit is a curated study navigator for first-year Fasilkom UI courses.";
export const ABOUT_MEANING: ReadonlyArray<{
  term: string;
  description: ReadonlyArray<{ text: string; em?: boolean }>;
}> = [
  {
    term: "graphite",
    description: [{ text: "The mineral at the heart of pencil lead." }],
  },
  {
    term: "graf (Indonesian)",
    description: [
      { text: "From " },
      { text: "graph", em: true },
      { text: ", the data structure at the heart of Grafit." },
    ],
  },
  {
    term: "\"graph it\"",
    description: [{ text: "How the name reads in English." }],
  },
];
export const ABOUT_NAME_PRONUNCIATION = "/ˈɡræf.ɪt/";
export const ABOUT_FEATURES_TITLE = "Inside Grafit";
export const ABOUT_MATRIX_TITLE = "Weekly matrix";
export const ABOUT_MATRIX_TEXT =
  "Browse topics by week, review coverage, and update progress in one compact study plan.";
export const ABOUT_GRAPH_TITLE = "Prerequisite graph";
export const ABOUT_GRAPH_TEXT =
  "Explore topic relationships and trace prerequisite chains back to the foundations you need.";
export const ABOUT_M3_TITLE = "Material 3";
export const ABOUT_M3_TEXT =
  "Grafit uses Material Web components and Material 3 color, type, shape, elevation, and motion tokens.";
export const ABOUT_LIMITATIONS_TITLE = "Disclaimer";
export const ABOUT_LIMITATIONS_PREREQUISITES =
  "Prerequisite links are illustrative and unaudited.";
export const ABOUT_LIMITATIONS_RECOMMENDATIONS =
  "Recommendations reflect the available course data and are";
export const ABOUT_LIMITATIONS_GUIDANCE = "not official academic guidance.";
export const ABOUT_LIMITATIONS_PROGRESS =
  "Progress is stored only in this browser unless you export it.";
export const ABOUT_CONTRIBUTORS_TITLE = "Contributors";
export const ABOUT_CONTRIBUTOR_NAME = "Hanif Ilham Athaurrahman";
export const ABOUT_CONTRIBUTOR_ROLE = "Project author";
export const ABOUT_GITHUB = "GitHub";
export const ABOUT_CONTRIBUTOR_LINK =
  "Hanif Ilham Athaurrahman on GitHub";
export const ABOUT_ATTRIBUTIONS_TITLE = "Attributions";
export const ABOUT_ATTRIBUTIONS_INTRO =
  "Grafit takes cues from these projects. Credit goes to their authors.";
export const ABOUT_REFERENCE_CS_UI = "CourseViz";
export const ABOUT_REFERENCE_CS_UI_DESCRIPTION =
  "Interactive curriculum map with course prerequisites";
export const ABOUT_REFERENCE_ALGEBRICA = "Algebrica";
export const ABOUT_REFERENCE_ALGEBRICA_DESCRIPTION =
  "Open mathematical knowledge base";
export const ABOUT_REFERENCE_OBSIDIAN = "Obsidian";
export const ABOUT_REFERENCE_OBSIDIAN_DESCRIPTION =
  "Connected notes and local-first knowledge graphs";
export const ABOUT_REFERENCE_ROADMAP = "roadmap.sh";
export const ABOUT_REFERENCE_ROADMAP_DESCRIPTION =
  "Visual learning paths and progress tracking";
export const ABOUT_FONTS =
  "Adwaita Sans and Adwaita Mono typefaces by the GNOME Project, based on Inter and Iosevka, licensed under the SIL Open Font License 1.1. The full license text is available in the OFL file in the application source.";

// Help page
export const HELP_ARIA = "Help";
export const HELP_HEADLINE = "Shortcuts and interactions";
export const HELP_INTRO =
  "Find keyboard shortcuts, view controls, status meanings, and local progress options.";
export const HELP_SHORTCUTS_HEADING = "Shortcuts";
export const HELP_VIEWS_HEADING = "Views and navigation";
export const HELP_PROGRESS_HEADING = "Progress and data";
export const HELP_ABOUT = "About Grafit";
export const HELP_CLOSE = "Close Help, a dialog, or a picker";
export const HELP_MATRIX = "Matrix";
export const HELP_MATRIX_INTERACTIONS =
  "Browse topics by week and track status at a glance";
export const HELP_CLICK_TOPIC = "Click topic";
export const HELP_OPEN_SEARCH =
  "Open quick search across topics in all courses";
export const HELP_SWITCH_VIEW =
  "Switch between matrix, graph, and study views";
export const HELP_SEARCH_ALT_KEY = "Ctrl O";
export const HELP_SWITCH_VIEW_KEY = "Ctrl G";
export const HELP_MOVE_UP_KEY = "↑";
export const HELP_MOVE_DOWN_KEY = "↓";
export const HELP_OPEN_KEY = "Enter";
export const HELP_FOCUS_KEY = "Focus";
export const HELP_MOVE_RESULTS = "Move through search results";
export const HELP_OPEN_TOPIC = "Open the selected topic";
export const HELP_SHOW_REFERENCES = "Inspect the selected topic in Details";
export const HELP_OPEN_IN_STUDY =
  "Open the selected topic in Study from Details";
export const HELP_STUDY = "Study";
export const HELP_STUDY_INTERACTIONS =
  "Open readings, exercises, recommended resources, and materials for the selected topic";
export const HELP_OVERVIEW = "Overview";
export const HELP_OVERVIEW_INTERACTIONS =
  "Review combined and per-course coverage, then open a course or manage local progress for every course";
export const HELP_HIGHLIGHT_CHAIN =
  "Show the selected topic's earlier topics in the matrix or graph";
export const HELP_GRAPH = "Graph";
export const HELP_GRAPH_INTERACTIONS =
  "Drag to pan, scroll to zoom, or hover to trace. Prerequisites lead in. Unlocks lead out.";
export const HELP_GRAPH_COMPACT = "Touch or compact";
export const HELP_GRAPH_COMPACT_INTERACTIONS =
  "Drag to pan, pinch or double-tap to zoom, and tap to select a topic.";
export const HELP_STATUS_HEADING = "Topic statuses";
export const HELP_STATUS_COVERED = "the topic is complete";
export const HELP_STATUS_PARTIAL = "the topic is in progress";
export const HELP_STATUS_MISSING = "the topic has no recorded progress";
export const HELP_STATUS_EDGES =
  "In the graph, edges follow the status of the topic they leave.";
export const HELP_STORAGE =
  "Progress is stored only in this browser. Use the progress JSON file to move it between browsers or devices.";

// Status bar
export const STATUS_LOCAL = "Progress saved locally";
export const STATUS_NOT_SAVED = "Progress is not saved in this browser";
export const STATUS_UPDATING = "Updating view…";
export const STATUS_CHAIN = "earlier topics";
export const STATUS_GRAPH = "graph";
export const STATUS_MATRIX = "matrix";
export const STATUS_STUDY = "study";
export const STATUS_OVERVIEW = "overview";
export const STATUS_HELP = "help";
export const STATUS_ABOUT = "about";
export const STATUS_HINT_SEARCH = "search";
export const STATUS_HINT_CLOSE = "close";
export const STATUS_SEARCH_KEY = "Ctrl K";
export const STATUS_CLOSE_KEY = "Esc";
