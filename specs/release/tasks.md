# OVERSTORY-RELEASE — Implementation tasks

Governing spec: [spec.md](spec.md). Design: [plan.md](plan.md). Rows: [requirements.md](requirements.md).

- [x] T001 [US1] OVERSTORY-RELEASE-R001.1 Keep the version in `pyproject.toml` only. The `autoversioner` command changes every place that carries it, the lock records the same value, and the bound test in `tests/test_one_version.py` fails when the two disagree or a retired bump configuration file returns.
- [x] T002 [US1] OVERSTORY-RELEASE-R001.2 Build the site with a strict execution order, add `scripts/release_build.sh`, and bind the bound tests, including the build-twice test `scripts/reproducible-dist.test.mjs`.
- [x] T003 [US1] OVERSTORY-RELEASE-R001.3 Build the tagged commit once with `scripts/release_build.sh` in `.github/workflows/release.yml`, compare the wheel and the sdist with the index, and bind the test in `tests/test_release_publication.py`.
