"""Pure domain logic for Grafit, with no UI or server dependency."""

from grafit_engine.course.course_loader import discover_courses, load_course
from grafit_engine.course.model import (
    DEFAULT_STATUS,
    STATUSES,
    BibliographyEntry,
    Course,
    CourseError,
    Edge,
    MaterialPointer,
    Reference,
    StudyItem,
    StudyMaterial,
    Topic,
    TopicStudy,
)
from grafit_engine.course.validation import validate
from grafit_engine.graph import (
    Recommendation,
    Warning,
    ancestors,
    dependents,
    labels,
    prerequisites,
    recommend,
)
from grafit_engine.progress import (
    SCHEMA_VERSION,
    ProgressError,
    export_all_progress,
    import_all_progress,
)

__all__ = [
    "DEFAULT_STATUS",
    "SCHEMA_VERSION",
    "STATUSES",
    "BibliographyEntry",
    "Course",
    "CourseError",
    "Edge",
    "MaterialPointer",
    "ProgressError",
    "Recommendation",
    "Reference",
    "StudyItem",
    "StudyMaterial",
    "Topic",
    "TopicStudy",
    "Warning",
    "ancestors",
    "dependents",
    "discover_courses",
    "export_all_progress",
    "import_all_progress",
    "labels",
    "load_course",
    "prerequisites",
    "recommend",
    "validate",
]
