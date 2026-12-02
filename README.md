# Grafit

Grafit is a browser-local study navigator for first-year Fasilkom UI courses. It combines course content, learning dependencies, and personal progress in one interface.

## Explore a course

| Area               | Features                                                                                                                      |
| :----------------- | :---------------------------------------------------------------------------------------------------------------------------- |
| Weekly matrix      | Browse topics by week and view each topic's current status                                                                    |
| Prerequisite graph | Trace learning dependencies with pan, zoom, chain filtering, topic focus, and inspection                                      |
| Study              | Open published readings, exercises, recommended resources, and course materials for the selected topic                        |
| Overview           | Compare combined and per-course coverage from the rail, open a course, or export, import, and reset progress for every course |
| Search             | Find topics in a dialog that stays centered on desktop and anchors near the top on mobile                                     |
| Help               | Read shortcuts, view interactions, topic status meanings, and progress guidance in a dedicated page                           |
| Topic details      | Review prerequisites, unlocks, and course audit status                                                                        |
| Matrix header      | Show the compact title and prerequisite warnings above the weekly table                                                       |
| Interface          | Use Material Web components, Material 3 tokens, and responsive desktop and mobile layouts                                     |

## Keep progress local

- Progress is stored in the browser for each course
- One JSON export and import moves progress for every course between browsers
- In local runs, the API receives statuses on each view request and stores no progress
- No account or server-side session is required

## Run locally

Requirements:

- Python 3.11 or newer
- [`uv`](https://docs.astral.sh/uv/)
- [`bun`](https://bun.sh/)

Run these commands from the repository root:

```bash
make install
make build
uv run uvicorn grafit_server.app:app --reload --host 127.0.0.1 --port 8000
```

Run `make check` before pushing changes.

Open <http://127.0.0.1:8000/>. FastAPI serves the app from `web/dist/index.html` at `/`. Unmatched non-API paths receive the custom page from `web/dist/404.html` with HTTP 404, and unknown `api/` paths return a JSON 404. Preview the boot error page at <http://127.0.0.1:8000/error.html>.

## Static deployment

The workflow in `.github/workflows/deploy-site.yml` builds the self-contained HTML entries in `web/dist` and publishes them to <https://athaurian.github.io/grafit-web/> with GitHub Pages. The build sets `VITE_API_BASE_URL` to the Tailscale Funnel address that serves the FastAPI app and `VITE_BASE_PATH` to `/grafit-web/`. The API validates the Origin header against the Pages origin and rejects other origins.

## Current scope

| Course                          | Data state                |
| :------------------------------ | :------------------------ |
| DDP 1                           | Curated                   |
| Discrete Mathematics 1          | Sanitized curated dataset |
| Calculus 1                      | Unverified draft          |
| Introduction to Digital Systems | Unverified draft          |

All archive references remain unaudited. Every course publishes Study content with public readings, exercises, and recommendations. DDP 1 also publishes sanitized slide and lab titles. Prerequisite links are illustrative team proposals, and recommendations are not official academic guidance.

## Documentation

Start from the [Documentation index](docs/index.md). It is the single hub for current guides, the authoritative course schema, and provenance records.
