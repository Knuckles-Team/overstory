# OVERSTORY-RELEASE — Requirements

Governing spec: [spec.md](spec.md).

| ID | Requirement | Acceptance |
|---|---|---|
| `OVERSTORY-RELEASE-R001` | **One version, changed by one tool (rollup).** The repository carries its version in one source and `autoversioner` changes every place that mirrors it. Depends: OVERSTORY-RELEASE-R001.1. | Rolls up its child rows. |
| `OVERSTORY-RELEASE-R001.1` | **The version has one source and one tool.** The version lives in the project metadata and `autoversioner` keeps every other place equal. Trigger: When a maintainer runs `autoversioner bump` or `autoversioner check`. Outcome: every place that carries the version agrees, or the command names the place that does not. Refuses: DRIFT. Caller chain: `pyproject.toml` version → `autoversioner bump` → every place. Shape: `pyproject.toml`, `uv.lock`, `agent/overstory/server.py`. Depends: none. | `tests/test_one_version.py::test_the_version_has_one_source_and_the_lock_agrees` |
