# Agent conventions for Grafit

These rules apply to every file in this repository. They describe current behavior. When a rule and the code disagree, trust the code and update the rule.

## Commands

Run these from the repository root unless a row says otherwise.

| Task                     | Command                                         |
| :----------------------- | :---------------------------------------------- |
| Install both toolchains  | `make install`                                  |
| Run every check          | `make check`                                    |
| Apply fixes              | `make format`                                   |
| Sync Python dependencies | `uv sync`                                       |
| Run the API with reload  | `uv run uvicorn grafit_server.app:app --reload` |
| Build the frontend       | `cd web && bun run build`                       |
| Run the backend tests    | `uv run pytest`                                 |
| Run the frontend tests   | `cd web && bun test`                            |

Use `uv run` for every Python command so the locked environment is used. Use `bun` for frontend installs and scripts. Run `make check` before you finish a change. All checks and builds must pass.

## Architecture boundaries

- `grafit_engine` is pure domain logic and must stay free of UI and server dependencies
- Do not import web or server packages into `src/grafit_engine`
- `grafit_server` is the HTTP layer and translates domain results into Pydantic response models
- Keep validation and graph logic in the engine, not in route handlers
- The project has no Vite dev proxy
- The production build is one self-contained file at `web/dist/index.html`, produced by `vite-plugin-singlefile`
- The FastAPI process serves that file at `/` and for unmatched non-API paths
- A build that emits extra asset files does not match the serving model

## English only

- All user facing text, data values, and comments are English
- Do not reintroduce Indonesian text

## Frontend conventions

- Prefix every custom CSS class with `gf-`, for example `gf-dag-node` or `gf-sidebar`
- Keep component styles in `web/src/index.css` alongside the existing classes
- Use Material 3 CSS custom properties for design tokens, with names that follow the `--md-sys-*` pattern such as `--md-sys-color-surface`
- Aliases such as `--color-surface` point back to those system tokens
- Do not introduce hard-coded color literals where a system token exists
- Layout spacing uses the `--gf-space-*` scale in `web/src/index.css`, where the name is the pixel value, for example `--gf-space-12` is 12px
- Shell density uses `--gf-header-height`, `--gf-tab-height`, and `--gf-control-height-*`
- Use Material Web controls with app theme tokens, which override menu container color and outlined text-field shape
- Do not use Tailwind utility classes in markup
- A Tailwind import remains in `web/src/index.css` for theme setup, but the components use `gf-` classes and Material Web elements
- Register Material Web elements in `web/src/main.tsx` by importing their module paths, for example `@material/web/dialog/dialog.js`
- Add a new import there whenever a component starts using a new `md-` element
- TypeScript declarations are in `web/src/m3.d.ts`

## Data and schema

`data/courses/course.schema.json` is the single authoritative definition of a course JSON file. Update it in the same change as any structural edit to a course file. Validate a course against it before committing a new course.

| File     | Top level keys                               |
| :------- | :------------------------------------------- |
| Course   | `schema_version`, `course`, `nodes`, `edges` |
| Progress | `schema_version`, `course_id`, `statuses`    |

- Edge endpoints are topic ids
- Authored learning edges are illustrative and unaudited unless `audit_status` says otherwise
- Progress is client side and the server is stateless
- Topic statuses arrive on each `/view` request and are never stored on the server
- Do not add accounts, sessions, or server side progress storage without a new requirement and an impact check

## Course discovery

- `grafit_server.app` calls `discover_courses()` at import time and caches the result in `COURSES`
- Adding, renaming, or editing a course JSON file requires a process restart before the API shows it
- The loader reads every `*.json` file in `data/courses` except files ending in `.schema.json`
- A new course file is picked up on the next start without code changes
- Status is in client progress state only
- The loader also does not read `publication_status` or `data_tier` on the course, nor `audit_status` on a reference
- Do not rely on those fields for runtime behavior

## Git hygiene

- Do not commit `research/` because the directory is gitignored for licensing reasons
- SCELE course material under `research/` must never be redistributed
- Do not commit vendored third-party trees or local browser state

## Documentation writing rules

Write documentation in English. Never use the em dash character. Never use semicolons in prose. Avoid the `label: explanation` colon pattern in prose, and use a table or a new sentence instead. A colon at the end of a lead-in to a list or a code block is acceptable. Do not put a trailing period on unordered list items.

- Prettier formats the frontend sources and documentation. Run `make format` after edits
- Use `docs/architecture.md` and `README.md` for current state
