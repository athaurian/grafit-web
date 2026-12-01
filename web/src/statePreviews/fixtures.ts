import type {
  BibliographyEntry,
  Course,
  CourseMeta,
  Status,
  StudyItem,
  Topic,
  TopicStudy,
  ViewData,
  Warning,
} from "../types";

function studyItem(
  id: string,
  title: string,
  kind: StudyItem["kind"] = null,
  extras: Partial<StudyItem> = {},
): StudyItem {
  return {
    id,
    title,
    kind,
    source: null,
    locator: null,
    url: null,
    note: null,
    ...extras,
  };
}

function topic(
  id: string,
  week: number,
  title: string,
  prerequisites: string[],
  study: TopicStudy,
): Topic {
  return {
    id,
    week,
    sub_cpmk: "Apply the topic in a guided exercise",
    title,
    prerequisites,
    reference: {
      availability: "none",
      slide_file_titles: [],
      slide_numbers_by_key: {},
      lab_topic: null,
      location_label: null,
      question_codes: [],
      provenance: "Preview fixture",
      publication_ready: false,
      material_keys: [],
      supporting_materials: [],
    },
    study,
  };
}

const readings: StudyItem[] = [
  studyItem("reading-alpha", "Course notes, chapter 1", null, {
    source: "Course notes",
    locator: "Chapter 1",
    url: "https://example.com/notes",
  }),
  studyItem("reading-beta", "Open textbook, section 1.2", null, {
    source: "Open textbook",
    locator: "Section 1.2",
    url: "https://example.com/textbook",
  }),
];

const exercises: StudyItem[] = [
  studyItem("exercise-alpha", "Practice set 1", "practice_set", {
    source: "Practice set",
    locator: "Items 1-8",
    url: "https://example.com/practice",
  }),
  studyItem("exercise-beta", "Past exam 2025", "past_exam", {
    source: "Past exam",
    locator: "Question 2",
  }),
];

const recommended: StudyItem[] = [
  studyItem("recommended-alpha", "Visual explainer", null, {
    source: "Video",
    note: "Short walkthrough of the core idea.",
    url: "https://example.com/video",
  }),
];

const materials: TopicStudy["materials"] = [
  {
    key: "slides-01",
    title: "Lecture slides 01",
    kind: "slide",
    slide_numbers: [1, 2, 3],
  },
];

const filledStudy: TopicStudy = {
  readings,
  exercises,
  recommended,
  materials,
};

const bibliography: BibliographyEntry[] = [
  {
    id: "book-alpha",
    kind: "book",
    title: "Foundations of the topic",
    authors: ["A. Author"],
    edition: "2nd",
    year: 2024,
    publisher: "Example Press",
    url: "https://example.com/book",
  },
  {
    id: "notes-alpha",
    kind: "course_notes",
    title: "Course notes",
    authors: ["Course team"],
    edition: null,
    year: 2026,
    publisher: null,
    url: "https://example.com/notes",
  },
];

export const previewCourseMeta: CourseMeta = {
  id: "preview-course",
  code: "PREV101",
  name: "Preview course",
  term: "Preview term 2026/2027",
  topic_count: 4,
  topic_ids: ["topic-alpha", "topic-beta", "topic-gamma", "topic-delta"],
  topic_labels: {
    "topic-alpha": "Alpha topic",
    "topic-beta": "Beta topic",
    "topic-gamma": "Gamma topic",
    "topic-delta": "Delta topic",
  },
  audit_status: "Audited",
};

export const previewCourse: Course = {
  ...previewCourseMeta,
  reviewed_on: "2026-11-30",
  source_scope_label: "Preview fixture",
  topics: [
    topic("topic-alpha", 1, "Alpha topic", [], filledStudy),
    topic("topic-beta", 2, "Beta topic", ["topic-alpha"], filledStudy),
    topic("topic-gamma", 4, "Gamma topic", ["topic-beta"], filledStudy),
    topic("topic-delta", 5, "Delta topic", ["topic-gamma"], filledStudy),
  ],
  edges: [
    {
      source: "topic-alpha",
      target: "topic-beta",
      basis: "curriculum_document",
      audit_status: "Audited",
    },
    {
      source: "topic-beta",
      target: "topic-gamma",
      basis: "curriculum_document",
      audit_status: "Audited",
    },
    {
      source: "topic-gamma",
      target: "topic-delta",
      basis: "curriculum_document",
      audit_status: "Audited",
    },
  ],
  unassigned_materials: [],
  bibliography,
};

export const previewStatuses: Record<string, Status> = {
  "topic-alpha": "Covered",
  "topic-beta": "Partial",
  "topic-gamma": "Missing",
  "topic-delta": "Missing",
};

export const previewView: ViewData = {
  labels: {
    "topic-alpha": "Alpha topic",
    "topic-beta": "Beta topic",
    "topic-gamma": "Gamma topic",
    "topic-delta": "Delta topic",
  },
  prerequisites: {
    "topic-alpha": [],
    "topic-beta": ["topic-alpha"],
    "topic-gamma": ["topic-beta"],
    "topic-delta": ["topic-gamma"],
  },
  dependents: {
    "topic-alpha": ["topic-beta"],
    "topic-beta": ["topic-gamma"],
    "topic-gamma": ["topic-delta"],
    "topic-delta": [],
  },
  chain: {
    "topic-alpha": 0,
    "topic-beta": 1,
  },
  statuses: previewStatuses,
  recommendation: {
    eligible: ["topic-gamma"],
    next_topic: "topic-gamma",
    blocking: [],
    warnings: [],
  },
  errors: [],
  counts: {
    topics: 4,
    edges: 3,
    covered: 1,
    partial: 1,
    missing: 2,
  },
};

export function warningView(count: number): ViewData {
  const warnings: Warning[] = Array.from({ length: count }, (_, index) => ({
    topic_id: index % 2 === 0 ? "topic-gamma" : "topic-delta",
    prerequisite_id: index % 2 === 0 ? "topic-beta" : "topic-alpha",
  }));
  return {
    ...previewView,
    recommendation: {
      ...previewView.recommendation,
      warnings,
    },
  };
}

export const validationErrorView: ViewData = {
  ...previewView,
  errors: [
    "cycle in prerequisite graph",
    "status for unknown topic: topic-omega",
  ],
};

export const mixedView: ViewData = {
  ...warningView(2),
  errors: ["edge references an unknown topic: topic-gamma -> topic-omega"],
};

export const viewWithoutPrerequisites: ViewData = {
  ...previewView,
  prerequisites: {
    ...previewView.prerequisites,
    "topic-alpha": [],
  },
  dependents: {
    ...previewView.dependents,
    "topic-alpha": ["topic-beta"],
  },
};

export const viewWithoutDependents: ViewData = {
  ...previewView,
  prerequisites: {
    ...previewView.prerequisites,
    "topic-beta": ["topic-alpha"],
  },
  dependents: {
    ...previewView.dependents,
    "topic-beta": [],
  },
};

export function studyCourse(
  study: Partial<TopicStudy> = {},
  courseBibliography: BibliographyEntry[] = bibliography,
): Course {
  return {
    ...previewCourse,
    bibliography: courseBibliography,
    topics: previewCourse.topics.map((item, index) =>
      index === 0
        ? {
            ...item,
            study: {
              ...item.study,
              ...study,
            },
          }
        : item,
    ),
  };
}

export const zeroProgressStatuses: Record<string, Status> = {
  "topic-alpha": "Missing",
  "topic-beta": "Missing",
  "topic-gamma": "Missing",
  "topic-delta": "Missing",
};

export const previewStatusesByCourse: Record<
  string,
  Record<string, Status>
> = {
  "preview-course": previewStatuses,
};
