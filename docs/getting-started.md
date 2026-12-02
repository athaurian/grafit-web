# Getting started

This guide covers local setup and common setup failures.

## Requirements

| Tool                               | Requirement           |
| :--------------------------------- | :-------------------- |
| Python                             | Version 3.11 or newer |
| [`uv`](https://docs.astral.sh/uv/) | Current release       |
| [`bun`](https://bun.sh/)           | Current release       |

## Install and build

Run these commands from the repository root:

```bash
# Sync Python dependencies
uv sync

# Install frontend dependencies and build the single-file UI
cd web
bun install
bun run build
cd ..
```

The build writes one self-contained HTML file at `web/dist/index.html`.

## Start the API

Run the API from the repository root:

```bash
uv run uvicorn grafit_server.app:app --reload --host 127.0.0.1 --port 8000
```

Open <http://127.0.0.1:8000/>. FastAPI serves the built frontend at `/` and for unmatched non-API paths. Unknown `api/` paths return 404. If `web/dist/index.html` is absent, the server returns a diagnostic page that asks for a frontend build.

## Local development loop

- Rebuild the frontend after changes under `web/src`
- Uvicorn reloads after Python source changes
- Restart the API after adding, renaming, or editing a course JSON file
- Use the FastAPI-served build for full-stack development because Vite has no API proxy

## Troubleshooting

| Symptom                                                | Cause                                                 | Action                                                          |
| :----------------------------------------------------- | :---------------------------------------------------- | :-------------------------------------------------------------- |
| The page reports that the Grafit UI has not been built | `web/dist/index.html` is absent                       | Run `bun run build` from `web/`                                 |
| A new course does not appear                           | The API cached course discovery at import time        | Restart the API process                                         |
| The Vite development server cannot load course data    | Vite has no API proxy                                 | Start the API and open its production build                     |
| Port 8000 is unavailable                               | Another process uses the port                         | Choose another port and open the matching URL                   |
| Progress does not persist                              | Browser storage is unavailable or the browser changed | Export all progress as JSON and import it in the target browser |

## Next steps

- [Development](development.md) covers tests, repository layout, and build conventions
- [Course data](course-data.md) covers course files, schema validation, and API restart behavior
