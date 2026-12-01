# Course data

The course JSON files in this directory are generated artifacts. Edit the builder scripts in `scripts/` instead of editing these files by hand. Regenerate a file by running its builder from the repository root with `uv run python scripts/<builder>.py`.

| Builder | Output |
| :--- | :--- |
| `scripts/build_calc1_dataset.py` | `data/courses/calc1.json` |
| `scripts/build_ddp1_dataset.py` | `data/courses/ddp1.json` |
| `scripts/build_dm1_dataset.py` | `data/courses/dm1.json` |
| `scripts/build_psd_dataset.py` | `data/courses/psd.json` |

`data/courses/course.schema.json` is the authoritative definition of a course file. Each builder validates its dataset against that schema before writing the JSON file.

## Why this file is Markdown

This file uses Markdown on purpose. The course loader discovers every `*.json` file in this directory except files ending in `.schema.json`, so adding a JSON readme here would make the loader treat it as a course.
