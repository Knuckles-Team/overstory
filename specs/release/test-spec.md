# OVERSTORY-RELEASE — Test specification

Governing spec: [spec.md](spec.md).

## Row test entries

- `OVERSTORY-RELEASE-R001.1`: `tests/test_one_version.py::test_the_version_has_one_source_and_the_lock_agrees` observes that the version is read from one source.
- `OVERSTORY-RELEASE-R001.2`: `tests/test_reproducible_release_build.py::test_the_site_build_fixes_the_link_order` observes the config; `scripts/reproducible-dist.test.mjs` builds the site twice and compares every file.
- `OVERSTORY-RELEASE-R001.3`: `tests/test_release_publication.py::test_the_tag_rebuilds_the_candidate_bytes_and_compares_every_file` reads the workflow: one build, then a comparison of both files, then the upload.

## Failure modes

| Row | Invalid input | Missing dependency | Concurrency or race | Partial failure | Retry and idempotency | Timeout or limit | Authz boundary | Upgrade, migration, rollback |
|---|---|---|---|---|---|---|---|---|
| `OVERSTORY-RELEASE-R001.1` | n/a: the version comes from the project metadata | n/a: the test needs no other package | n/a: one process reads files | n/a: the test writes nothing | n/a: a read repeats identically | n/a: local files only | n/a: no principal is served | n/a: no stored state |
| `OVERSTORY-RELEASE-R001.2` | n/a: the commit is named by the maintainer | n/a: a missing build tool fails the build command and nothing is copied out | n/a: each build runs in its own copy | n/a: files are copied out only after both builds match | n/a: a rebuild repeats identically | n/a: local build | n/a: no principal is served | n/a: no stored state |
| `OVERSTORY-RELEASE-R001.3` | n/a: the job refuses a ref that is not a `v*` tag | n/a: a missing build tool stops the job before the comparison | n/a: a second publisher that finishes first is confirmed by the comparison | n/a: a partly published version has other files, and the comparison refuses it | n/a: a rerun confirms the same files | n/a: the job limit is 60 minutes | n/a: the publish token reaches the upload step only | n/a: a published version never changes |
