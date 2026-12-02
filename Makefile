.PHONY: install check test python-test web-test lint lint-python lint-web format-check format build states

install:
	uv sync
	cd web && bun install

check: lint test build states

test: python-test web-test

python-test:
	uv run pytest

web-test:
	cd web && bun test

lint: lint-python lint-web format-check

lint-python:
	uv run ruff check .
	uv run ruff format --check .

lint-web:
	cd web && bun run lint

format-check:
	./web/node_modules/.bin/prettier --check .

format:
	uv run ruff check --fix .
	uv run ruff format .
	cd web && bun run lint -- --fix
	./web/node_modules/.bin/prettier --write .

build:
	cd web && bun run build

states:
	cd web && bun run states:build
