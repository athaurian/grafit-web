"""Shared study-item factories and course writer for the dataset builders."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import jsonschema

SCHEMA = Path(__file__).resolve().parents[1] / "data" / "courses" / "course.schema.json"


def reading(
    item_id: str,
    title: str,
    bibliography_id: str,
    locator: str,
    url: str | None = None,
    note: str | None = None,
    *,
    style: str = "full",
) -> dict[str, Any]:
    """Build a reading item in the full or compact course style.

    The compact style matches the DDP 1 builder, which omits an absent URL.
    """
    if style == "compact":
        item: dict[str, Any] = {
            "id": item_id,
            "title": title,
            "bibliography_id": bibliography_id,
            "locator": locator,
            "publication_ready": True,
        }
        if url:
            item["url"] = url
        return item
    return {
        "id": item_id,
        "title": title,
        "bibliography_id": bibliography_id,
        "locator": locator,
        "url": url,
        "note": note,
        "publication_ready": True,
    }


def exercise(
    item_id: str,
    title: str,
    bibliography_id: str,
    locator: str,
    url: str | None = None,
    note: str | None = None,
    *,
    kind: str = "practice_set",
    style: str = "full",
) -> dict[str, Any]:
    """Build an exercise item in the full or compact course style.

    The compact style matches the DDP 1 builder, which always uses
    ``practice_set`` and omits an absent URL.
    """
    if style == "compact":
        item: dict[str, Any] = {
            "id": item_id,
            "title": title,
            "kind": "practice_set",
            "bibliography_id": bibliography_id,
            "locator": locator,
            "publication_ready": True,
        }
        if url:
            item["url"] = url
        return item
    return {
        "id": item_id,
        "title": title,
        "kind": kind,
        "bibliography_id": bibliography_id,
        "locator": locator,
        "url": url,
        "note": note,
        "publication_ready": True,
    }


def recommended(
    item_id: str,
    title: str,
    bibliography_id: str | None = None,
    url: str | None = None,
    note: str | None = None,
    *,
    locator: str | None = None,
    style: str = "full",
) -> dict[str, Any]:
    """Build a recommended item in the full or compact course style.

    The full style accepts ``locator`` for the PSD builder but never includes
    it in the returned item. The compact style matches the DDP 1 builder and
    omits absent optional fields.
    """
    if style == "compact":
        item: dict[str, Any] = {
            "id": item_id,
            "title": title,
            "publication_ready": True,
        }
        if bibliography_id:
            item["bibliography_id"] = bibliography_id
        if url:
            item["url"] = url
        if note:
            item["note"] = note
        return item
    return {
        "id": item_id,
        "title": title,
        "bibliography_id": bibliography_id,
        "url": url,
        "note": note,
        "publication_ready": True,
    }


def write_course(output: Path, dataset: dict[str, Any]) -> None:
    """Validate a dataset against the course schema and write it as JSON."""
    schema = json.loads(SCHEMA.read_text(encoding="utf-8"))
    jsonschema.validate(dataset, schema)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(
        json.dumps(dataset, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
