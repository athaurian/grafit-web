# Development

This guide covers repository work and implementation conventions.

## Repository layout

| Path | Responsibility |
| :--- | :------------- |
| `src/grafit_engine` | Domain models, course discovery, graph validation, recommendations, and progress documents |
| `src/grafit_server` | FastAPI routes, Pydantic contracts, and static frontend serving |
| `web/src` | React application, Material Web setup, graph layout, and styles |
| `web/tests` | Frontend layout and component tests |
| `data/courses` | Course JSON files and the authoritative schema |
| `scripts` | Offline dataset builders |
| `tests` | Backend API, dataset, graph, progress, and validation tests |
| `docs` | Current guides |

## Commands

Run backend commands from the repository root. Run frontend commands from `web/`.

The full backend suite requires local `research/` inputs for the DDP 1, Calculus 1, and PSD dataset tests.

```bash
# Run the backend test suite
uv run pytest

# Run the frontend test suite
bun test

# Typecheck and build the production frontend
bun run build
```

The frontend build regenerates icon data, runs `tsc --noEmit`, then runs Vite. A successful build requires all three steps to pass.

## Test coverage

- Backend tests exercise the API, datasets, and domain logic
- Frontend tests exercise graph geometry and content views
- Frontend tests cover Progress controls and responsive app-shell inspection
- Frontend tests also cover server-rendered markup and runtime DOM interactions
- Dataset tests include JSON Schema validation for all four course files, authored learning-edge invariants, and published Study coverage contracts
- Run the relevant suite after each code change, then run both suites before finishing

## Build model

- Vite emits one self-contained file at `web/dist/index.html`
- `vite-plugin-singlefile` inlines the compiled application into one HTML file
- The build empties `web/dist` before writing new output
- `web/dist` is gitignored
- FastAPI serves the generated file at `/` and unmatched non-API paths
- Extra asset files do not match the serving model

## Frontend conventions

- Prefix component classes with `gf-` and use `is-*` modifiers for state
- Keep component styles in `web/src/index.css`
- Use Material 3 custom properties for design tokens
- Use the `--gf-space-*` scale for layout spacing
- Use Material Web controls with app theme tokens, which override menu container color and outlined text-field shape
- Register each new Material Web element in `web/src/main.tsx`
- Keep TypeScript declarations for Material elements in `web/src/m3.d.ts`
- Do not use Tailwind utility classes in component markup
- Keep user-facing text and comments in English

The complete frontend rules are in [`AGENTS.md`](../AGENTS.md).

## Backend boundaries

- Keep `grafit_engine` free of UI and server dependencies
- Keep validation and graph logic in the engine
- `grafit_server` translates domain results into Pydantic response models
- Keep progress client-side and the API stateless
- Treat the course schema as the authoritative data definition

The complete backend and repository rules are in [`AGENTS.md`](../AGENTS.md).

## Change workflow

| Change | Required verification |
| :----- | :------------------- |
| Python engine or server code | Run `uv run pytest` |
| Frontend code | Run `bun test` and `bun run build` |
| Course JSON or schema | Run `uv run python -m jsonschema -i data/courses/<course>.json data/courses/course.schema.json`, run backend tests, and restart the API after course JSON changes |
| Documentation | Check style and verify relative links |

## Documentation structure

- `README.md` is the product landing page
- `docs/index.md` is the single documentation navigation hub
- `docs/` holds optional task-focused deep dives
- `docs/architecture.md` describes the current runtime
- `docs/course-data.md` describes data structure and curation

## Related documentation

- [Getting started](getting-started.md) covers installation and startup
- [Architecture](architecture.md) describes runtime behavior
- [Course data](course-data.md) describes schema and curation rules
