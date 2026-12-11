# OVERSTORY-CITYHOST — Research

Governing plan: [plan.md](plan.md).

Decision: `Cross-Origin-Embedder-Policy: require-corp`, not `credentialless`. Rationale: `require-corp` isolates the page in every evergreen engine, and every asset the city loads is same-origin, so nothing is blocked. `credentialless` is not supported by every engine. Alternatives considered: isolating every page, which would block the MCP App frames and web previews of other pages.

Decision: a new document at the isolation boundary. Rationale: isolation is fixed when a document loads, so a client navigation can neither gain nor drop it.

## Grounding

- Route and surface: `src/apps/city/routes.ts:12` and `src/apps/city/surface.ts:12` declare the city route and surface for `OVERSTORY-CITYHOST-R001`.
- Sandbox flag: `src/lib/city-sandbox.ts:7` reads the flag for `OVERSTORY-CITYHOST-R001.1`.
- Page: `src/apps/city/components/CityPage.tsx:32` mounts and disposes the engine for `OVERSTORY-CITYHOST-R003`.
- Transport: `src/apps/city/transport.ts:29` maps each status for `OVERSTORY-CITYHOST-R004`.
- Tools: `src/apps/city/webmcp.ts:154` builds the tools for `OVERSTORY-CITYHOST-R005`.
- Gateway route: `agent/overstory/apps/city/router.py:52` serves the invoke route and `agent/overstory/apps/city/gateway.py:239` runs allowed calls.
- Allowlist: `agent/overstory/apps/city/operations.py:34` loads the allowlist and `agent/overstory/apps/city/operations.py:65` strips credential keys for `OVERSTORY-CITYHOST-R006.1`.
- Build plugin: `vite.config.ts:45` emits the operations file.
- Route manifest: `scripts/site-route-registry.mjs:203` writes schema version 2 and `agent/overstory/server.py:2489` parses it for `OVERSTORY-CITYHOST-R007.1`.
- Isolation headers: `agent/overstory/server.py:797` applies them for `OVERSTORY-CITYHOST-R007.2`.
- Boundary hook: `src/lib/route-isolation.ts:18` reloads the document for `OVERSTORY-CITYHOST-R007.3`.
- Cutover test: `scripts/city-cutover.test.mjs:1` checks `OVERSTORY-CITYHOST-R008`.
- Contracts: `contracts/arbora-city-package.md:1`, `contracts/arbora-sandbox.md:1` and `contracts/cross-origin-isolation.md:1`.
- Cross-repo rows: `CITY-PACKAGE-R001.4`, `CITY-SOURCE-R002`, `CITY-RUNTIME-R001.3`, `ARBORA-DEPLOY-R019.7` and `OVERSTORY-IDENTITY-R003.1.3`.

## Assumptions

- A-1: The package supplies the engine, the source and the operations file. Status: resolved-by-fact `package.json:51`. Decision: the host holds no engine state.
- A-2: The transport and gateway codes are one-word statuses, apart from the refusal codes of the gateway. Status: resolved-by-fact `agent/overstory/apps/city/router.py:52`. Decision: rows without an underscore code state `Refuses: none.`
- A-3: The kit fetch script, the city-isolation browser proof (`e2e/city-isolation.browser.ts` and its config) and the sandbox stack browser proof are not built yet, and no `CITY_SANDBOX_NOT_LOOPBACK` refusal is in `agent/` or `src/` yet. Status: decided D-3. Decision: their rows describe the specified behaviour and no row changes status.

## Gap sweep

- crud: n/a: the city page reads operations and stores nothing in the host
- consumers: OVERSTORY-CITYHOST-R005
- config: OVERSTORY-CITYHOST-R001.1
- docs: OVERSTORY-CITYHOST-R007.2
- observability: OVERSTORY-CITYHOST-R006.1
- security-privacy: OVERSTORY-CITYHOST-R006.1
- performance: OVERSTORY-CITYHOST-R003
- deploy: OVERSTORY-CITYHOST-R002.1
- non-goals: OVERSTORY-CITYHOST-R008

## Contradictions

- same-repo: C-1 below
- cross-repo-index: C-2 below
- constitution: none found; the browser reaches arbora only through the host gateway
- ecosystem-boundaries: none found; arbora-city owns the engine and overstory hosts it
- C-1: Row `OVERSTORY-CITYHOST-R001.1` said a build flag makes the route public, while `isCitySandbox` also needs a development build and a loopback host. Resolution: resolved `src/lib/city-sandbox.ts:7`.
- C-2: Row `OVERSTORY-CITYHOST-R008` maps `OVERSTORY-CITY-R001`, which the index no longer lists after the cutover. Resolution: decided D-4.

## Decisions

- D-3: Rows for unbuilt files keep their specified shape, and status stays computed.
- D-4: The moved row IDs stay as alias text in the row, because the alias file needs the old names.

## Alternatives

- Isolate every page. Rejected: other pages need their popups and sandboxed frames.
- Fetch the operations list at run time. Rejected: the build ships the file, so the allowlist is fixed with the release.

## Review

- Author: spec-readiness author agent OV-B
- Reviewer: independent review lane (spec-review), 2026-12-11
- R-1: The requirements header said the cutover of `R008` had not landed, but `148597a2` deleted `src/apps/city/core/`, `src/lib/scene3d/`, `scripts/asset-kit/` and `specs/arbora-city/`, added the aliases and the cutover test. The note now states the landed state. Closed by: OVERSTORY-CITYHOST-R008
- R-2: `R007`, `R007.4` and the quality-proof paragraph cite `e2e/city-isolation.browser.ts` and `e2e/city-isolation.config.ts`, which do not exist; A-3 named only the kit fetch and the sandbox stack test. A-3 now names the isolation proof too. Closed by: decided D-3
- R-3: `R002.1` cites `scripts/city-chunk.test.mjs::the_kit_comes_from_the_package`, which does not exist (the file carries `the_operations_come_from_the_package` and `engine_and_three_load_only_in_the_city_chunk`); `package.json` has no `city:kit`, `prebuild` or `predev` and `public/city-kit/` is still tracked. Under D-3 the row keeps its specified shape and the planned name stays a plan. Closed by: decided D-3
- R-4: `R009` refuses `CITY_SANDBOX_NOT_LOOPBACK` and cites `e2e/city-sandbox-stack.browser.ts`, `scripts/city-sandbox-nomock.test.mjs` and `test_city_invoke.py::test_sandbox_mode_refuses_a_non_loopback_listener`, none of which exist. A-3 covers these unbuilt pieces. Closed by: decided D-3
- R-5: Verified the grounding cites (`routes.ts:12`, `surface.ts:12`, `CityPage.tsx:32`, `transport.ts:29`, `webmcp.ts:154`, `router.py:52`, `gateway.py:239`, `operations.py:34` and `:65`, `vite.config.ts:45`, `site-route-registry.mjs:203`, `server.py:797` and `:2489`, `route-isolation.ts:18`, `city-cutover.test.mjs:1`) and the test names of T-001 to T-014 except the unbuilt proofs; the site-assets manifest assertions carry the `the_manifest_lists_isolated_routes` marker, and the five surviving `src/apps/city/__tests__/` files match `R008`. Closed by: OVERSTORY-CITYHOST-R001

- Independent review (independent review lane (spec-review), 2026-12-11): mechanically verified all 16 rows against the code at the branch tip — every cited `file:line`, `file::symbol` and bound-test path resolves and each computed delivery_state is plausible — and deep-checked 6 of them semantically (Trigger/Outcome/Refuses vs implementation; bound tests assert the outcome, not just imports).
- No untrue row found: the semantic deep-check and the mechanical pass over every row agree with the code; the readiness lane's closures stand.
