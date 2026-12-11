# Contract: the design-token package's npm release lane

Seam between the pipelines npm release lane and the overstory design-token
package it publishes.

Provider: pipelines PIPE-RELEASE-R033
Consumer: overstory OVERSTORY-DESIGN-R015.6

## Wire shape

- `.github/workflows/design-tokens-release.yml` in overstory calls `Knuckles-Team/pipelines/.github/workflows/npm_pipeline.yml@main` on a pushed `design-tokens-v*` tag.
- Lane inputs: `working-directory: packages/design-tokens`, `package-manager: pnpm`, `tag-prefix: design-tokens`, `publish: true`; the lane reads the tag as `<tag-prefix>-v<version>` and checks it against the package manifest version.
- The lane's GitHub-hosted publish job runs `npm publish --provenance --access public` from the package directory; the package's own `prepack` step compiles the typed module at pack time, so the packed tarball carries the compiled module without a committed `dist/`.

## Refusal codes

| Code | Meaning |
|---|---|
| `GATE_FAILED <step>` | A lane gate failed; the lane stops before publish. |
| `TAG_VERSION_MISMATCH` | The tag does not equal the prefix plus the package manifest version. |
| `VERSION_EXISTS` | The registry already holds the version. |
| `NPM_AUTH_MISSING` | No credential for the publish case at hand; nothing publishes. |
| `REGISTRY_UNREADABLE` | The registry lookup of the package failed; nothing publishes. |
| `PUBLISH_FAILED` | The registry refused the publish; nothing publishes. |

## Authoritative types

- `packages/design-tokens/package.json` in overstory (name, version, exports, files, scripts).
- `.github/workflows/npm_pipeline.yml` in pipelines (the lane contract).

## Test vectors

- `src/__tests__/design-tokens-release.test.ts::release_workflow_publishes_only_from_design_tokens_tags` in overstory.
- `src/__tests__/design-tokens-source.test.ts::package_manifest_exports_json_css_and_typed_module` in overstory.
