export type Status = "Covered" | "Partial" | "Missing";

export type ViewMode = "matrix" | "graph" | "study";

export type BibliographyKind =
  | "book"
  | "open_textbook"
  | "course_notes"
  | "documentation"
  | "video"
  | "website"
  | "tool";

export type ExerciseKind =
  | "textbook"
  | "practice_set"
  | "past_exam"
  | "quiz"
  | "lab";

export const STATUSES: Status[] = ["Covered", "Partial", "Missing"];

export interface Reference {
  availability: string;
  slide_file_titles: string[];
  slide_numbers_by_key: Record<string, number[]>;
  lab_topic: string | null;
  location_label: string | null;
  question_codes: string[];
  provenance: string;
  publication_ready: boolean;
  material_keys: string[];
  supporting_materials: MaterialPointer[];
}

export interface MaterialPointer {
  key: string;
  title: string;
  kind: "slide" | "lab" | "material" | "practice";
}

export interface BibliographyEntry {
  id: string;
  kind: BibliographyKind;
  title: string;
  authors: string[];
  edition: string | null;
  year: number | null;
  publisher: string | null;
  url: string | null;
}

export interface StudyItem {
  id: string;
  title: string;
  kind: ExerciseKind | null;
  source: string | null;
  locator: string | null;
  url: string | null;
  note: string | null;
}

export interface StudyMaterial {
  key: string;
  title: string;
  kind: "slide" | "lab" | "material" | "practice";
  slide_numbers: number[];
}

export interface TopicStudy {
  readings: StudyItem[];
  exercises: StudyItem[];
  recommended: StudyItem[];
  materials: StudyMaterial[];
}

export interface Topic {
  id: string;
  week: number;
  sub_cpmk: string;
  title: string;
  prerequisites: string[];
  reference: Reference;
  study: TopicStudy;
}

export interface Edge {
  source: string;
  target: string;
  basis: string;
  audit_status: string;
}

export interface CourseMeta {
  id: string;
  code: string;
  name: string;
  term: string;
  topic_count: number;
  topic_ids: string[];
  topic_labels: Record<string, string>;
  audit_status: string;
}

export interface Course
  extends Omit<CourseMeta, "topic_count" | "topic_ids" | "topic_labels"> {
  reviewed_on: string;
  source_scope_label: string;
  topics: Topic[];
  edges: Edge[];
  unassigned_materials: MaterialPointer[];
  bibliography: BibliographyEntry[];
}

export interface Warning {
  topic_id: string;
  prerequisite_id: string;
}

export interface Recommendation {
  eligible: string[];
  next_topic: string | null;
  blocking: string[];
  warnings: Warning[];
}

export interface ViewData {
  labels: Record<string, string>;
  prerequisites: Record<string, string[]>;
  dependents: Record<string, string[]>;
  chain: Record<string, number>;
  statuses: Record<string, Status>;
  recommendation: Recommendation;
  errors: string[];
  counts: {
    topics: number;
    edges: number;
    covered: number;
    partial: number;
    missing: number;
  };
}

export interface CourseStatuses {
  statuses: Record<string, Status>;
}

export interface ProgressDocument {
  schema_version: string;
  courses: Record<string, CourseStatuses>;
}
