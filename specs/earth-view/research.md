# OVERSTORY-EARTH — Research

## Grounding

- Route literal: `src/apps/earth/routes.ts:13` declares `APP_ROUTES` for `OVERSTORY-EARTH-R001`.
- Route merge: `src/apps/index.ts:12` merges the earth routes beside the markets and city routes.
- Surface registration: `src/apps/surfaces.ts:12` registers `earthSurface` once.
- Transport mapping: `src/apps/earth/transport.ts:139` defines `refusal`, and `src/apps/earth/transport.ts:148` maps `UNKNOWN_OP` and `OP_NOT_FOUND` for `OVERSTORY-EARTH-R002.1`.
- Transport entry: `src/apps/earth/transport.ts:181` calls `invoke` from `src/lib/arbora-api/invoke.ts:74` for each served operation.
- Loader: `src/apps/earth/cesiumLoader.ts:42` defines `loadCesium` and `src/apps/earth/cesiumLoader.ts:61` defines `mountGlobe` for `OVERSTORY-EARTH-R003`.
- Kit plugin: `vite.config.ts:97` defines `earthKitCesium`, and `package.json:75` declares the `cesium` package.
- Page: `src/apps/earth/components/EarthPage.tsx:83` loads the renderer and sets the unavailable state for `OVERSTORY-EARTH-R004`.
- Contract: `contracts/world-envelope.md:1` names the provider and consumer rows.
- Existing rows: `OVERSTORY-EARTH-R001`, `OVERSTORY-EARTH-R002`, `OVERSTORY-EARTH-R002.1`, `OVERSTORY-EARTH-R003` and `OVERSTORY-EARTH-R004`.
- Cross-repo row: `CITY-EARTH-R001.2` validates the same envelope shapes on the city side.

## Assumptions

- A-1: The arbora world operations are served at the same-origin ops route. Status: resolved-by-fact `src/lib/arbora-api/invoke.ts:74`. Decision: the transport uses the shared client and adds no second route.
- A-2: The ARBORA-WORLD provider rows are in the cross-repo index under the arbora repository. Status: decided D-1. Decision: the rows keep their `Related:` citations and the seam contract names the provider.
- A-3: A lint-style code needs an underscore to count as a refusal code. Status: decided D-2. Decision: a row with only one-word codes states `Refuses: none.`

## Gap sweep

- crud: OVERSTORY-EARTH-R002.1
- consumers: OVERSTORY-EARTH-R004
- config: OVERSTORY-EARTH-R003
- docs: OVERSTORY-EARTH-R003
- observability: n/a: the page shows read states to the person and emits no metric of its own
- security-privacy: OVERSTORY-EARTH-R003
- performance: OVERSTORY-EARTH-R003
- deploy: OVERSTORY-EARTH-R003
- non-goals: OVERSTORY-EARTH-R004

## Contradictions

- same-repo: none found against the other rows of this repository
- cross-repo-index: C-1 and C-2 below
- constitution: none found; the page reads only through the arbora client
- ecosystem-boundaries: none found; arbora owns the world operations and overstory only shows them
- C-1: The rows cited ARBORA-WORLD-R001 to ARBORA-WORLD-R008, which the index did not list when the rows were written. Resolution: resolved — the index now lists all eight rows under the arbora repository and the citations stand.
- C-2: The row text of `OVERSTORY-EARTH-R002` says `refused` carries any served code, while `src/apps/earth/transport.ts:142` maps only `NOT_FOUND` and `INVALID_ARGUMENT` to refused. Resolution: resolved `src/apps/earth/transport.ts:142`.

## Decisions

- D-1: Keep the ARBORA-WORLD citations. The provider spec has since landed on main: the index lists ARBORA-WORLD-R001 to R008 under the arbora repository, and `contracts/world-envelope.md` names each provider row.
- D-2: A refusal code needs an underscore. The statuses `forbidden`, `unavailable` and `error` are reply kinds, so rows that map them state the served codes only where they hold an underscore.

## Alternatives

- Load the globe from a content network. Rejected: the kit must come from the overstory origin, so no third party sees the visit.
- Use a hosted imagery service with a token. Rejected: Natural Earth II is public domain and ships inside the kit, so no token exists.

## Review

- Author: spec-readiness author agent OV-B
- Reviewer: independent review lane (spec-review), 2026-12-11
- R-1: Verified every grounding cite against the code: `routes.ts:13`, `apps/index.ts:12`, `surfaces.ts:12`, `transport.ts:139`, `:142`, `:148` and `:181`, `invoke.ts:74`, `cesiumLoader.ts:42` and `:61`, `vite.config.ts:97`, `EarthPage.tsx:83`; fixed the cesium cite from `package.json:73` to `:75`, where the dependency actually declares. Closed by: OVERSTORY-EARTH-R003
- R-2: All nine test names exist as literal `it()` names across the five test files (`routesApp`, `surface`, `transport`, `EarthPage`, `cesiumLoader`). Closed by: OVERSTORY-EARTH-R002
- R-3: The `R002.1` refusal codes match the code: `transport.ts:148` maps `UNKNOWN_OP` and `OP_NOT_FOUND` to `unavailable` with the exported `WORLD_NOT_SERVED` message (`:128`), and the C-2 resolution holds — `:142` maps only `NOT_FOUND` and `INVALID_ARGUMENT` to `refused`. Closed by: OVERSTORY-EARTH-R002.1
- R-4: C-1 was stale: the index now lists ARBORA-WORLD-R001 to R008 under the arbora repository, and CITY-EARTH-R001.2 under arbora-city. A-2, C-1 and D-1 now state the current fact; the citations stand. Closed by: decided D-1
- Hand-checked so far: all 5 rows of this directory, the refusal row R002.1, and every grounding cite and test name.

- Independent review (independent review lane (spec-review), 2026-12-11): mechanically verified all 5 rows against the code at the branch tip — every cited `file:line`, `file::symbol` and bound-test path resolves and each computed delivery_state is plausible — and deep-checked all of them semantically (Trigger/Outcome/Refuses vs implementation; bound tests assert the outcome, not just imports).
- No untrue row found: the semantic deep-check and the mechanical pass over every row agree with the code; the readiness lane's closures stand.
