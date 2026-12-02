# UI state inventory

This page records the UI states that appear outside normal populated content. The preview build renders the visible states as standalone HTML pages under `web/states`. The audit includes server diagnostic pages that are in `src/grafit_server/app.py`.

## Preview build

Run the preview generator and build from `web/`.

```bash
cd web
bun run states:build
bun run states:serve
```

The gallery is served at `http://localhost:4173/states/`. Each state page is also available at `http://localhost:4173/states/<id>.html`. The build writes self-contained pages to `web/states-dist` and does not change `web/dist` or the production bundle.

### Source pages

The source pages are generated from `web/src/statePreviews/manifest.ts` by `bun run states:generate`. Edit the manifest and the render registry in `web/src/statePreviews/StatePreview.tsx` when adding a state.

### Compact banner previews

Compact banner pages use a preview-only style override so the banner remains visible at desktop width. They represent the below 600px banner layout.

## Full-page states

| ID                               | Trigger                                                                    | Visible surface                                                                                  | Preview                                          |
| :------------------------------- | :------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------- | :----------------------------------------------- |
| `boot-loading`                   | App mounts, `courseId` is null, and the course list request is pending     | `.gf-boot` with `Loading Grafit…`                                                                | `web/states/boot-loading.html`                   |
| `boot-error`                     | Course list request rejects or returns no courses                          | Shared error page with warning icon, `Grafit could not be loaded.`, connection copy, and `Retry` | `web/states/boot-error.html`                     |
| `not-found`                      | FastAPI catch-all returns the built 404 page for an unmatched non-API path | Shared status page with robot icon, `Page not found`, description, and `Back to Grafit`          | `web/states/not-found.html`                      |
| `error-preview`                  | Direct `/error.html` route                                                 | Same error page as `boot-error`                                                                  | `web/states/error-preview.html`                  |
| `server-build-missing-index`     | `web/dist/index.html` is missing                                           | Plain server HTML with `Grafit UI has not been built` and the build command                      | `web/states/server-build-missing-index.html`     |
| `server-build-missing-not-found` | `web/dist/404.html` is missing                                             | Plain server 404 HTML with `Page not found`                                                      | `web/states/server-build-missing-not-found.html` |
| `server-build-missing-error`     | `web/dist/error.html` is missing                                           | Plain server HTML with `Grafit UI has not been built`                                            | `web/states/server-build-missing-error.html`     |

## Loading states

| ID                    | Trigger                                                               | Visible surface                                                                            | Preview                               |
| :-------------------- | :-------------------------------------------------------------------- | :----------------------------------------------------------------------------------------- | :------------------------------------ |
| `header-loading`      | Course id is set but the selected course name is unavailable          | Course header `h1` reads `Loading Grafit…`                                                 | `web/states/header-loading.html`      |
| `view-loading-matrix` | Matrix is selected and no usable view response exists yet             | Two shimmer bars and visible `Loading Grafit…`                                             | `web/states/view-loading-matrix.html` |
| `view-loading-graph`  | Graph is selected and no usable view response exists yet              | Graph viewport skeleton with one shimmer bar and screen-reader-only loading copy           | `web/states/view-loading-graph.html`  |
| `view-loading-study`  | Study is selected and no usable view response exists yet              | Reading page skeleton with title, meta, body, and short bars                               | `web/states/view-loading-study.html`  |
| `detail-loading`      | Details is open while course, topic, view, or statuses are incomplete | Details placeholder with `Loading Grafit…`                                                 | `web/states/detail-loading.html`      |
| `status-pending`      | A view refresh is in flight, or the active course is still missing    | Status bar `Updating view…` with a pending icon                                            | `web/states/status-pending.html`      |
| `graph-measuring`     | Graph is not ready and no measurement error is set                    | Absolute graph skeleton while fonts, canvas text, layout, and viewport measurements settle | `web/states/graph-measuring.html`     |

## Error states

| ID                            | Trigger                                                            | Visible surface                                                                                                                                                         | Preview                                       |
| :---------------------------- | :----------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------- |
| `content-error`               | Course detail or first view request fails with no usable content   | Full pane error with warning icon, raw error, and `Retry`. Status bar also shows the error and can show pending at the same time. Details shows its loading placeholder | `web/states/content-error.html`               |
| `content-error-compact`       | Content error below 600px                                          | Floating warning banner with raw error and `Retry` over the content error pane                                                                                          | `web/states/content-error-compact.html`       |
| `content-error-stale`         | A later view refresh fails while a previous view remains rendered  | Old Matrix content remains. Desktop status bar shows the raw error and `Retry`                                                                                          | `web/states/content-error-stale.html`         |
| `content-error-stale-compact` | Stale content error below 600px                                    | Floating warning banner over stale content                                                                                                                              | `web/states/content-error-stale-compact.html` |
| `storage-error`               | `localStorage.setItem` fails during a progress save                | Status bar warning `Progress is not saved in this browser` with no retry                                                                                                | `web/states/storage-error.html`               |
| `storage-error-compact`       | Storage failure below 600px                                        | Floating warning banner with the storage copy and no retry                                                                                                              | `web/states/storage-error-compact.html`       |
| `graph-measurement-error`     | Font readiness, canvas text measurement, or probe width fails      | Graph viewport error `The graph cannot measure text in this browser.` with no retry                                                                                     | `web/states/graph-measurement-error.html`     |
| `overview-data-error`         | Export or import fails in Overview                                 | Inline red notice under the data controls with the raw error message                                                                                                    | `web/states/overview-data-error.html`         |
| `view-validation-error`       | View response contains backend validation errors                   | Red validation banners above the Matrix table                                                                                                                           | `web/states/view-validation-error.html`       |
| `warning-mixed`               | View response contains validation errors and prerequisite warnings | Red validation banner followed by a collapsed warning group                                                                                                             | `web/states/warning-mixed.html`               |

## Warning states

| ID                           | Trigger                                                           | Visible surface                                          | Preview                                      |
| :--------------------------- | :---------------------------------------------------------------- | :------------------------------------------------------- | :------------------------------------------- |
| `warning-single`             | One prerequisite chain warning exists                             | Standalone warning row with coverage copy and `Inspect`  | `web/states/warning-single.html`             |
| `warning-multiple-collapsed` | More than one prerequisite warning exists and the group is closed | Warning summary with count, `Review`, and closed chevron | `web/states/warning-multiple-collapsed.html` |
| `warning-multiple-expanded`  | The warning summary is expanded                                   | Rows with bullets, coverage copy, and `Inspect` controls | `web/states/warning-multiple-expanded.html`  |

## Empty states

| ID                                   | Trigger                                                   | Visible surface                                                              | Preview                                              |
| :----------------------------------- | :-------------------------------------------------------- | :--------------------------------------------------------------------------- | :--------------------------------------------------- |
| `sidebar-no-match`                   | Course filter matches no course name or code              | `No matches.` inside the Course list                                         | `web/states/sidebar-no-match.html`                   |
| `quick-search-no-match`              | Quick search query has no fuzzy matches                   | `No matching topics.` inside the open search dialog                          | `web/states/quick-search-no-match.html`              |
| `overview-no-courses`                | Overview receives an empty course list                    | `No courses available.` in the Courses section                               | `web/states/overview-no-courses.html`                |
| `overview-zero-progress`             | Every topic in every course is Missing                    | Zero percentage, zero counts, and a zero-width progress meter                | `web/states/overview-zero-progress.html`             |
| `detail-no-prerequisites`            | Details prerequisites array is empty                      | Count `0` and `Foundational topic` in the open section                       | `web/states/detail-no-prerequisites.html`            |
| `detail-no-unlocks-collapsed`        | Details dependents array is empty and Unlocks is closed   | Unlocks header with count `0` and no body                                    | `web/states/detail-no-unlocks-collapsed.html`        |
| `detail-no-unlocks-expanded`         | The empty Unlocks section is expanded                     | `No unlocked topics` inside the section                                      | `web/states/detail-no-unlocks-expanded.html`         |
| `study-no-prerequisites`             | Study topic has no prerequisites                          | `Prerequisites` followed by `Foundational topic`                             | `web/states/study-no-prerequisites.html`             |
| `study-empty-readings`               | Topic has no published readings                           | Readings heading, count `0`, and empty copy                                  | `web/states/study-empty-readings.html`               |
| `study-empty-exercises`              | Topic has no published exercises                          | Exercises heading, count `0`, and empty copy                                 | `web/states/study-empty-exercises.html`              |
| `study-empty-recommended`            | Topic has no published recommendations                    | Recommended resources heading, count `0`, and empty copy                     | `web/states/study-empty-recommended.html`            |
| `study-empty-materials`              | Topic has no published materials                          | Materials heading, count `0`, and empty copy                                 | `web/states/study-empty-materials.html`              |
| `study-empty-bibliography-collapsed` | Course bibliography is empty and the disclosure is closed | Bibliography header with count `0` and closed chevron                        | `web/states/study-empty-bibliography-collapsed.html` |
| `study-empty-bibliography-expanded`  | The empty bibliography disclosure is expanded             | `No sources have been published for this course yet.`                        | `web/states/study-empty-bibliography-expanded.html`  |
| `matrix-break-row`                   | Topic weeks contain a gap greater than one week           | Full-width table row with the week range, calendar icon, and `Midterm break` | `web/states/matrix-break-row.html`                   |

## Documented non-visual fallbacks

These states have no separate preview page because they are silent, accessible-only, or not rendered as HTML.

| State                     | Behavior                                                                                              | Location                                        |
| :------------------------ | :---------------------------------------------------------------------------------------------------- | :---------------------------------------------- |
| Missing status fallback   | A topic without a status entry renders as `Missing` with the missing status icon                      | Matrix, Graph, Study, Details, and quick search |
| Curated label fallback    | A topic without a curated label uses its original title, then the supplied label map, then the raw id | `web/src/graph/dagLabels.ts`                    |
| Source pill fallback      | An unknown Study source kind uses the default description icon and material tone                      | `StudyView.tsx`                                 |
| No public link fallback   | A Study row without a URL renders as a non-link div. The `No public link` text is screen-reader only  | `StudyView.tsx`                                 |
| Topic selection fallback  | An empty or missing selected topic resolves to the first course topic without a notice                | `App.tsx`                                       |
| API message fallback      | A non-OK response without a string detail renders `Request failed (N)`                                | `web/src/lib/api.ts`                            |
| Progress read fallback    | Corrupt or unreadable stored progress becomes all Missing without a notice                            | `App.tsx`                                       |
| Theme storage fallback    | Unreadable or unwritable theme storage falls back to the system theme or session-only theme           | `web/src/theme/theme.ts`                        |
| Dialog fallback           | Missing native `showModal` or `close` falls back to the `open` attribute                              | `ModalDrawer.tsx`                               |
| Focus fallback            | A drawer restores focus to its opener, then the configured fallback selector, then `.gf-main`         | `ModalDrawer.tsx`                               |
| Graph relationship labels | Empty graph relationships use accessible-only copy such as `No learning progression links`            | `DagView.tsx`                                   |
| Clearing SummaryAlerts    | No errors and no warnings renders no notices block                                                    | `SummaryAlerts.tsx`                             |

## Server and API responses without HTML surfaces

These responses are JSON or plain text. A client request surfaces them through one of the preview states above.

| Response                     | Status        | Copy                                    | Client surface                                 |
| :--------------------------- | :------------ | :-------------------------------------- | :--------------------------------------------- |
| Unknown API route            | 404 JSON      | `Unknown API route`                     | Not currently called                           |
| Unknown course               | 404 JSON      | `Unknown course: <id>`                  | `content-error` or `content-error-stale`       |
| View validation              | 422 JSON      | Pydantic detail array                   | `Request failed (422)`                         |
| Export and import validation | 422 JSON      | String detail from the engine or schema | `overview-data-error`                          |
| Method not allowed           | 405 JSON      | `Method Not Allowed`                    | Not currently called                           |
| Unhandled server error       | 500 text      | `Internal Server Error`                 | Raw text or network error, depending on origin |
| CORS rejection               | Network error | No readable body                        | Boot, content, or Overview error               |

## Known gaps and unreachable states

| Finding                                                                      | Consequence                                                                                  | Location                          |
| :--------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------- | :-------------------------------- |
| `APP_NO_COURSES` is stored but not rendered                                  | An empty course list shows the generic connection error instead of `No course files found.`  | `App.tsx` and `AppStatusPage.tsx` |
| Zero-topic courses cannot start a view request                               | The shell can remain on the loading skeleton indefinitely                                    | `App.tsx`                         |
| Matrix and graph have no zero-topic empty state                              | A zero-topic course shows an empty table or canvas with no message                           | `Matrix.tsx` and `DagView.tsx`    |
| No React error boundary exists                                               | An uncaught render error has no in-app fallback page                                         | React root                        |
| No request timeout or cancel action exists                                   | Boot, course, view, graph measurement, import, and export requests can remain pending        | `App.tsx` and `OverviewView.tsx`  |
| Overview import and export have no busy indicator                            | Action buttons remain enabled while requests run                                             | `OverviewView.tsx`                |
| Graph measurement error does not reach the shell                             | The status bar and mobile banner do not show the graph error                                 | `DagView.tsx`                     |
| Storage error has no retry and is masked by content error on compact layouts | The banner shows the content error first                                                     | `App.tsx`                         |
| Warnings are only visible in Matrix                                          | Status changes made in Graph, Study, or Details can create warnings that are not shown there | `Matrix.tsx`                      |
| Overview empty state is unreachable in the app                               | Overview requires a selected course before it renders                                        | `App.tsx` and `OverviewView.tsx`  |
| The singular warning summary branch is unreachable                           | The summary is used only when warning count is greater than one                              | `SummaryAlerts.tsx`               |
| About attribution images have no error fallback                              | A failed remote image shows the browser broken-image state                                   | `AboutPage.tsx`                   |
