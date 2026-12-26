---
name: overstory-development
description: Use when you change the overstory repository, the Arbora browser app and its FastAPI host. It covers setup, tests, gates and where code, specs and docs go. Not for using the web interface (see the kg-webui skills), and not for any other repository.
license: MIT
metadata:
  author: Knuckles-Team
  version: '0.1.0'
---

# overstory development

## Owns and does not own

overstory owns what a person sees in the browser: the React views, the AG-UI, WebSocket and REST adapters, browser identity, session, origin and CSP enforcement, sandboxed MCP App rendering, and the packaged wheel. Spec prefix: `OVERSTORY-`.

It never builds data access except through arbora, nor a decision (medulla). It imports no engine or arbora internals in process. The city engine, scene library and asset kit belong to arbora-city; overstory owns only the city host. Route first with the [ecosystem boundaries](https://github.com/Knuckles-Team/pipelines/blob/main/reference/ecosystem-boundaries.md).

## Setup

```bash
scripts/bootstrap.sh    # --no-frontend and --no-hooks skip those parts
cp .env.example .env
```

It needs uv 0.9 or newer, Python 3.12 to 3.14 and the Node.js release in `.node-version`. It checks out the pinned gate tooling under `.uv-workspace-siblings/`, syncs `.venv`, runs `pnpm install` from the lockfile and installs the git hooks. Allow several minutes for the frontend install.

## Run and test

```bash
pnpm run dev:server     # FastAPI on 38001
pnpm run dev            # Vite on 5173
pnpm run typecheck && pnpm run lint
pnpm run test <test file>   # vitest run, narrowed to one file
uv run --no-sync pytest tests
uv run --all-extras pytest agent/overstory/__tests__
```

The two pytest commands cover different directories. An explicit path overrides `testpaths`. Run the tests of your change and leave the full suite to CI.

## Gates

```bash
uvx pre-commit run --config .config/pre-commit.yaml --all-files
uvx pre-commit run --config .config/pre-commit.yaml --all-files --hook-stage manual
```

For documentation changes also run `mkdocs build --strict`. A hook whose tool is missing prints `SKIPPED (<gate>)` locally and fails closed in CI. Never bypass a gate with `--no-verify`, `SKIP=` or a suppression.

## Delivery contract

A row is delivered when it is fully implemented, wired to its production caller, every test level its test-spec names passes, the tests are bound to the row and the gates verify it. Full flow: `AGENTS.md`.

## Where things go

- A page is one `RouteDef` entry in `src/lib/nav-registry.ts`; `App.tsx` mounts it. `public/spa-routes.json` is generated; do not edit it.
- Views in `src/components/`, hooks in `src/hooks/`, typed clients in `src/lib/`.
- The host in `agent/overstory/` (`server.py`, `api_extensions.py`, `rbac.py`). Backend tests in `agent/overstory/__tests__/` and `tests/`; frontend tests beside the source and in `e2e/`.
- Requirements in `specs/`; extend the owning row first (`git grep -n "<term>" -- specs`).
- Published pages in `docs/`, listed in `mkdocs.yml`.
- Skills in this directory ship as package data through the `meristem.skill_providers` entry point; a new skill needs no packaging change. Blender work on the city kit: `references/blender-asset-pipeline.md`.

## Usual mistakes

- Calling a view done because it renders in a unit test. It must be routed and served by the real host.
- Adding a second route-specific implementation of something the gateway already serves.
- Putting a bearer, provider secret or credential in browser state.
- Editing a version string. Use `autoversioner bump patch|minor|major`, and commit the lockfile with every dependency change.
- Staging with `git add -A`, using `git stash` or harness worktree isolation, or editing a shared checkout. Use `git worktree add` from `origin/main`; put `Spec:` directly above `Co-Authored-By:`.
