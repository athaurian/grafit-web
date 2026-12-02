# Course data

This guide covers the course data structure and curation workflow.

## Authoritative schema

[`data/courses/course.schema.json`](../data/courses/course.schema.json) defines the course JSON structure with JSON Schema draft 2020-12. Update the schema in the same change as any structural course edit. Validate each new course against the schema before use.

## Current datasets

| Course                          | File         | Data state                                             |
| :------------------------------ | :----------- | :----------------------------------------------------- |
| DDP 1                           | `ddp1.json`  | Curated with published Study content                   |
| Discrete Mathematics 1          | `dm1.json`   | Sanitized curated dataset with published Study content |
| Calculus 1                      | `calc1.json` | Unverified archive with published public Study content |
| Introduction to Digital Systems | `psd.json`   | Unverified archive with published public Study content |

All archive references remain unaudited. Every course publishes Study content through per-item readiness flags.

## Schema shape

| Part               | Key fields                                                                                                                                                                                      |
| :----------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Top level          | `schema_version`, `course`, `nodes`, `edges`                                                                                                                                                    |
| Course             | `id`, `code`, `name`, `term`, `reviewed_on`, `source_scope_label`, `audit_status`, optional publication metadata, and `bibliography`                                                            |
| Node               | `id`, `week`, `sub_cpmk`, `title`, `prerequisites`, `reference`, and optional `study`                                                                                                           |
| Reference          | `availability`, `audit_status`, `slide_file_titles`, `slide_numbers_by_key`, `lab_topic`, `location_label`, `question_codes`, `provenance`, `publication_ready`, and optional material pointers |
| Bibliography entry | `id`, `kind`, `title`, optional authors, edition, year, publisher, url, and `publication_ready`                                                                                                 |
| Study item         | `id`, `title`, optional bibliography_id, source, locator, url, note, and `publication_ready`                                                                                                    |
| Study exercise     | Study item fields plus required `kind`                                                                                                                                                          |
| Study material     | `key` and `publication_ready`                                                                                                                                                                   |
| Edge               | `from`, `to`, `basis`, `audit_status`                                                                                                                                                           |

`course.source_scope_label` describes the source inventory. Workflow state remains in `course.publication_status`.

### Shared enums

| Enum                                       | Values                                                                               |
| :----------------------------------------- | :----------------------------------------------------------------------------------- |
| `availability`                             | `present`, `none`                                                                    |
| `audit_status`                             | `Not Audited`, `Audited`                                                             |
| Material kinds                             | `slide`, `lab`, `material`, `practice`                                               |
| Bibliography kinds                         | `book`, `open_textbook`, `course_notes`, `documentation`, `video`, `website`, `tool` |
| Exercise kinds                             | `textbook`, `practice_set`, `past_exam`, `quiz`, `lab`                               |
| `basis`, `publication_status`, `data_tier` | Defined in the schema file                                                           |

### Study content

- `course.bibliography` holds course level sources cited by Study
- `node.study` holds the published Study sections
- Every bibliography entry and study item has its own `publication_ready` flag
- The API returns only published entries and items
- A reading or exercise can resolve its source and URL from `bibliography_id`
- A recommendation requires `bibliography_id` or `url`
- `study.materials` references keys declared by `reference.material_keys`
- Published materials inherit their title and kind from the archive reference
- Readings, exercises, and recommendations without a public URL expose an accessible `No public link` state

### Publication coverage

| Rule              | Value                                                                             |
| :---------------- | :-------------------------------------------------------------------------------- |
| Minimum per topic | 2 published readings, 2 published exercises, and 1 published recommendation       |
| Source policy     | Public HTTPS links with verified locators and no copied source text               |
| Archive materials | DDP 1 slide and lab titles are published. Other archive pointers stay unpublished |

## Discovery and loading

- The loader reads every `*.json` file in `data/courses` except files ending in `.schema.json`
- `grafit_server.app` calls `discover_courses()` at import time and caches the result in `COURSES`
- Adding, renaming, or editing a course file requires an API restart
- Edge endpoints are topic identifiers
- Progress arrives with each `/view` request and is never stored on the server
- The loader does not read `publication_status`, `data_tier`, or per-reference `audit_status` for runtime behavior

## Offline curation pipeline

| Builder                          | Input                                              | Output                    |
| :------------------------------- | :------------------------------------------------- | :------------------------ |
| `scripts/build_ddp1_dataset.py`  | Local research metadata and authored Study content | `data/courses/ddp1.json`  |
| `scripts/build_dm1_dataset.py`   | Reviewed sanitized metadata                        | `data/courses/dm1.json`   |
| `scripts/build_calc1_dataset.py` | Local inventories and sidecars                     | `data/courses/calc1.json` |
| `scripts/build_psd_dataset.py`   | Local inventories and sidecars                     | `data/courses/psd.json`   |

The builders write course JSON directly and run offline. Run a builder from the repository root with `uv run python scripts/<builder>.py` after its local inputs are in place.

### Curated source inputs

| Source input             | Curated use                                            |
| :----------------------- | :----------------------------------------------------- |
| Course lecture plan      | Weekly topic boundaries and English topic titles       |
| Curriculum plan          | Supportable Sub-CPMK labels                            |
| Local material inventory | Material coverage and stable identities                |
| Slide text sidecars      | Topic assignment and sanitized English material titles |
| Deck metadata            | DDP 1 slide indices and review date                    |
| Public study source      | Verified citation, locator, and reuse terms            |

The builders read local inputs at build time. The Discrete Mathematics 1 builder stores reviewed mappings directly so protected source details stay outside tracked artifacts. Public Study sources are authored in each builder.

## Material identity

- Explicit material keys bind each display title to its curated material
- Assigned notes and practice files use `reference.supporting_materials`
- Published materials use `study.materials` with keys declared by `reference.material_keys`
- Material without a confirmed topic assignment uses `course.unassigned_materials`
- Unassigned materials are not present in Study until a topic assignment exists
- Discrete Mathematics 1 slide ranges use reviewed sidecars
- Calc 1 and PSD slide ranges stay empty because their sidecars do not establish unambiguous topic-level ranges

## Dataset caveats

### Audit and publication state

- All current datasets use course state `pending_confirmation` and data tier `development_unverified`
- Every course and learning edge keeps audit state `Not Audited`
- Every archive reference has `publication_ready` set to false
- Every course publishes Study content through per-item readiness flags
- Archive materials stay unpublished except DDP 1 slide and lab titles
- Discrete Mathematics 1 archive mappings contain no exam or lab content
- Discrete Mathematics 1 archive practice mappings contain no quiz content or solutions
- Discrete Mathematics 1 curriculum mappings remain draft, unaudited, and unconfirmed
- The Discrete Mathematics 1 Countability topic maps only `slide:md1-023` because the source inventory contains a duplicate deck at key 026

### Learning progressions

- All current graphs use authored progressions marked `team_proposal_illustrative` and `Not Audited`
- The progressions express study order and concept dependencies without claiming official curriculum approval
- Every edge points from an earlier teaching week to a later teaching week
- Every non-root topic has at least one incoming edge
- Node `prerequisites` arrays mirror incoming graph edges

## Provenance and licensing


- `research/` is gitignored and holds local source material
- SCELE course material and derived inventories must never be committed or redistributed

## Add or edit a course

1. Update the authoritative schema when the data structure changes
2. Update the corresponding builder and regenerate the JSON for an existing builder-backed dataset
3. Create the JSON directly under `data/courses` for a new standalone course
4. Validate the file with `uv run python -m jsonschema -i data/courses/<course>.json data/courses/course.schema.json` and run the engine tests
5. Restart the API so course discovery reads the new file
6. Verify the course in each study view
