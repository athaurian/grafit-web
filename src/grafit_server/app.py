"""FastAPI application for Grafit.

The API is stateless. Topic statuses come from the client on every view
request and are never stored on the server.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse

from grafit_engine import (
    DEFAULT_STATUS,
    ProgressError,
    ancestors,
    dependents,
    discover_courses,
    export_all_progress,
    import_all_progress,
    labels,
    prerequisites,
    recommend,
    validate,
)
from grafit_server import schema
from grafit_server.serialize import (
    _course_detail,
    _published_study_items,
    _reference_out,
    _study_material_out,
    _study_out,
)

COURSES = discover_courses()

INDEX_PATH = Path(__file__).resolve().parents[2] / "web" / "dist" / "index.html"
NOT_FOUND_PATH = (
    Path(__file__).resolve().parents[2] / "web" / "dist" / "404.html"
)
ERROR_PREVIEW_PATH = (
    Path(__file__).resolve().parents[2] / "web" / "dist" / "error.html"
)

DIAGNOSTIC_HTML = """<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Grafit</title></head>
<body>
<h1>Grafit UI has not been built</h1>
<p>Run <code>bun run build</code> in <code>web/</code> to build the React app.</p>
</body>
</html>
"""

DIAGNOSTIC_NOT_FOUND_HTML = """<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Page not found - Grafit</title></head>
<body data-grafit-page="not-found">
<h1>Page not found</h1>
<p>The address may be mistyped, or the page may have moved.</p>
</body>
</html>
"""

DIAGNOSTIC_ERROR_PREVIEW_HTML = """<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Error preview - Grafit</title></head>
<body data-grafit-page="error">
<h1>Grafit UI has not been built</h1>
<p>Run <code>bun run build</code> in <code>web/</code> to build the React app.</p>
</body>
</html>
"""

app = FastAPI(title="Grafit API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://athaurian.github.io"],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


def _course_or_404(course_id: str):
    course = COURSES.get(course_id)
    if course is None:
        raise HTTPException(status_code=404, detail=f"Unknown course: {course_id}")
    return course


@app.get("/api/courses", response_model=schema.CourseList)
def list_courses() -> dict[str, Any]:
    return {
        "courses": [
            {
                "id": course.id,
                "code": course.code,
                "name": course.name,
                "term": course.term,
                "topic_count": len(course.topics),
                "topic_ids": [topic.id for topic in course.topics],
                "topic_labels": {
                    topic.id: topic.title for topic in course.topics
                },
                "audit_status": course.audit_status,
            }
            for course in COURSES.values()
        ]
    }


@app.get("/api/courses/{course_id}", response_model=schema.CourseDetail)
def get_course(course_id: str) -> dict[str, Any]:
    return _course_detail(_course_or_404(course_id))


@app.post("/api/courses/{course_id}/view", response_model=schema.ViewResponse)
def view_course(course_id: str, payload: schema.ViewRequest) -> dict[str, Any]:
    course = _course_or_404(course_id)
    errors = list(validate(course, payload.statuses))
    statuses = {
        topic.id: payload.statuses.get(topic.id, DEFAULT_STATUS) for topic in course.topics
    }
    selected = payload.selected_topic
    chain = ancestors(course, selected) if selected in statuses else {}
    recommendation = recommend(course, statuses)
    return {
        "labels": labels(course),
        "prerequisites": {key: list(value) for key, value in prerequisites(course).items()},
        "dependents": {key: list(value) for key, value in dependents(course).items()},
        "chain": chain,
        "statuses": statuses,
        "recommendation": {
            "eligible": list(recommendation.eligible),
            "next_topic": recommendation.next_topic,
            "blocking": list(recommendation.blocking),
            "warnings": [
                {"topic_id": item.topic_id, "prerequisite_id": item.prerequisite_id}
                for item in recommendation.warnings
            ],
        },
        "errors": errors,
        "counts": {
            "topics": len(course.topics),
            "edges": len(course.edges),
            "covered": sum(value == "Covered" for value in statuses.values()),
            "partial": sum(value == "Partial" for value in statuses.values()),
            "missing": sum(value == "Missing" for value in statuses.values()),
        },
    }


@app.post("/api/progress/export", response_model=schema.ExportAllResponse)
def export_app_progress(payload: schema.AllStatusesRequest) -> dict[str, Any]:
    unknown_courses = sorted(set(payload.courses) - set(COURSES))
    if unknown_courses:
        raise HTTPException(
            status_code=422,
            detail=f"unknown course ids: {', '.join(unknown_courses)}",
        )
    missing_courses = sorted(set(COURSES) - set(payload.courses))
    if missing_courses:
        raise HTTPException(
            status_code=422,
            detail=f"missing course ids: {', '.join(missing_courses)}",
        )

    course_topics: dict[str, list[str]] = {}
    statuses_by_course: dict[str, dict[str, str]] = {}
    unknown_topics: set[str] = set()
    for course_id, entry in payload.courses.items():
        topic_ids = [topic.id for topic in COURSES[course_id].topics]
        unknown_topics.update(set(entry.statuses) - set(topic_ids))
        course_topics[course_id] = topic_ids
        statuses_by_course[course_id] = entry.statuses
    if unknown_topics:
        raise HTTPException(
            status_code=422,
            detail=f"unknown topic ids: {', '.join(sorted(unknown_topics))}",
        )
    return export_all_progress(course_topics, statuses_by_course)


@app.post("/api/progress/import", response_model=schema.ImportAllResponse)
def import_app_progress(payload: schema.ImportRequest) -> dict[str, Any]:
    courses = {
        course_id: [topic.id for topic in course.topics]
        for course_id, course in COURSES.items()
    }
    try:
        imported = import_all_progress(courses, payload.document)
    except ProgressError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return {
        "courses": {
            course_id: {"statuses": statuses}
            for course_id, statuses in imported.items()
        }
    }


def _serve_index() -> Any:
    if INDEX_PATH.is_file():
        return FileResponse(INDEX_PATH, media_type="text/html")
    return HTMLResponse(DIAGNOSTIC_HTML)


def _serve_not_found() -> Any:
    if NOT_FOUND_PATH.is_file():
        return FileResponse(
            NOT_FOUND_PATH,
            media_type="text/html",
            status_code=404,
        )
    return HTMLResponse(DIAGNOSTIC_NOT_FOUND_HTML, status_code=404)


@app.get("/")
def index() -> Any:
    return _serve_index()


@app.get("/error.html")
def error_preview() -> Any:
    if ERROR_PREVIEW_PATH.is_file():
        return FileResponse(ERROR_PREVIEW_PATH, media_type="text/html")
    return HTMLResponse(DIAGNOSTIC_ERROR_PREVIEW_HTML)


@app.get("/{full_path:path}")
def catch_all(full_path: str) -> Any:
    if full_path.startswith("api/"):
        raise HTTPException(status_code=404, detail="Unknown API route")
    return _serve_not_found()
