# OVERSTORY-DASH — Research

## Grounding

- Document model: `src/lib/dashboards/model.ts:157` creates a dashboard and `src/lib/dashboards/model.ts:147` raises the revision (`OVERSTORY-DASH-R001`).
- Panel render: `src/components/dashboards/PanelBody.tsx:92` renders each outcome (`OVERSTORY-DASH-R002` and `OVERSTORY-DASH-R003`).
- Panel queries: `src/lib/dashboards/query.ts:32` runs a panel query for `OVERSTORY-DASH-R004`.
- Query kinds: `src/lib/dashboards/query-kinds.ts:38` runs the nl, fleet-call and eg-op kinds for `OVERSTORY-DASH-R005`.
- Hand edits: `src/components/dashboards/useDashboards.ts:36` owns the edit path for `OVERSTORY-DASH-R006`.
- WebMCP tools: `src/lib/dashboards/tools.ts:152` builds the seven tools for `OVERSTORY-DASH-R007`.
- History: `src/lib/dashboards/history.ts:38` records each edit and `src/lib/dashboards/history.ts:58` undoes it (`OVERSTORY-DASH-R008`).
- Approval: `src/lib/dashboards/tools.ts:269` awaits the user approval for `OVERSTORY-DASH-R009`.
- Arbora store: `src/lib/dashboards/store-arbora.ts:127` creates the store for `OVERSTORY-DASH-R010`.
- Local store: `src/lib/dashboards/store.ts:51` creates the fallback for `OVERSTORY-DASH-R011`.
- Share dialog: `src/components/dashboards/ShareDialog.tsx:86` gates grants to the owner for `OVERSTORY-DASH-R012`.
- Parameters: `src/lib/dashboards/params.ts:36` resolves placeholders for `OVERSTORY-DASH-R013`.
- Accessible panels: `src/components/dashboards/ChartSvg.tsx:59` gives each chart a text label for `OVERSTORY-DASH-R014`.
- Route wiring: `src/lib/nav-registry.ts:253` declares `workspace.dashboards` for `OVERSTORY-DASH-R015`.
- Catalog page: `src/components/dashboards/CatalogPage.tsx:66` browses assets for `OVERSTORY-DASH-R016`.
- Served reply type: `src/lib/arbora-api/served.ts:33` classifies served errors for the store and the catalog page.
- Cross-repo rows: `ARBORA-OPS-R861`, `ARBORA-OPS-R921` and `MEDULLA-TYPED-PACKS-R108`, found with the spec index.

## Assumptions

- A-1: Arbora serves the dashboard operations and the catalog operations. Status: resolved-by-fact `src/lib/dashboards/store-arbora.ts:127`. Decision: the store calls them and treats an unserved operation as unavailable.
- A-2: A reply code that holds an underscore is a refusal code, and a one-word code is not. Status: decided D-1. Decision: rows name only underscore codes.
- A-3: A UQL safety refusal carries no code string. Status: resolved-by-fact `src/lib/atlas/adapters/uql.ts:273`. Decision: `OVERSTORY-DASH-R004` states `Refuses: none.` and the Outcome names the bounded row set.
- A-4: Arbora stores every panel query kind as data. Status: resolved-by-fact `src/lib/dashboards/store-arbora.ts:72`. Decision: the row text says so and no query kind stays local.

## Gap sweep

- crud: OVERSTORY-DASH-R010
- consumers: OVERSTORY-DASH-R015
- config: OVERSTORY-DASH-R013
- docs: OVERSTORY-DASH-R016
- observability: OVERSTORY-DASH-R008
- security-privacy: OVERSTORY-DASH-R012
- performance: OVERSTORY-DASH-R004
- deploy: n/a: the view ships in the overstory bundle and has no separate deployment
- non-goals: OVERSTORY-DASH-R011

## Contradictions

- same-repo: C-1, C-2 and C-3 below
- cross-repo-index: none found; `ARBORA-OPS-R861`, `ARBORA-OPS-R921`, `MEDULLA-TYPED-PACKS-R106` and `MEDULLA-TYPED-PACKS-R108` all exist in the index
- constitution: none found; every read and write goes through the arbora client
- ecosystem-boundaries: none found; arbora owns the dashboard and catalog operations and overstory only shows them
- C-1: Row `OVERSTORY-DASH-R010` said arbora stores `uql` queries only, while `toArboraPanel` sends every kind. Resolution: resolved `src/lib/dashboards/store-arbora.ts:72`.
- C-2: Rows `OVERSTORY-DASH-R003` and `OVERSTORY-DASH-R005` described planned work that is built. Resolution: resolved `src/lib/dashboards/model.ts:12`.
- C-3: Row `OVERSTORY-DASH-R002` named an unavailable panel state, while `PanelBody` shows an unavailable query as the error state. Resolution: resolved `src/components/dashboards/PanelBody.tsx:92`.

## Decisions

- D-1: A refusal code needs an underscore. Rows that fail with a local message or a one-word state state `Refuses: none.` and name the state in the Outcome.

## Alternatives

- Keep dashboards only in browser storage. Rejected: arbora stores each dashboard as an owned catalog asset that a person can share.
- Let the browser query a data source directly. Rejected: the browser reaches data only through the arbora client.

## Review

- Author: spec-readiness author agent OV-B
- Reviewer: independent review lane (spec-review), 2026-12-11
- R-1: Verified every grounding cite against the code: `model.ts:12`, `:147` and `:157`; `query.ts:24` and `:32`; `params.ts:13`, `:32` and `:36`; `tools.ts:26`, `:29`, `:152`, `:255` and `:269`; `history.ts:38`, `:58` and `:71`; `store.ts:19`, `:25` and `:51`; `store-arbora.ts:65`, `:72`, `:127` and `:148`; `ShareDialog.tsx:86`; `PanelBody.tsx:92`; `ChartSvg.tsx:59` and `:75`; `DashboardParts.tsx:21`, `:66` and `:115`; `DataTable.tsx:14`; `CatalogPage.tsx:66`; `query-kinds.ts:38`; `nav-registry.ts:253` and `:266`; `DashboardsView.tsx:70`, `:118`, `:135`, `:136`, `:170`, `:338` and `:438`; `served.ts:24` and `:33`. Each resolves to the named symbol. Closed by: OVERSTORY-DASH-R001
- R-2: The refusal codes of `R010`, `R012` and `R016` match the code: `DASHBOARD_UNREADABLE` at `store-arbora.ts:148`, `DASHBOARD_REVISION_CONFLICT` in the `CONFLICT_CODE` family and the served fixture, and `SUBJECT_ACCESS_DENIED` and `PRINCIPAL_NOT_ALLOWED` in `DENIED_CODES` (`served.ts:24`). Closed by: OVERSTORY-DASH-R010
- R-3: Every test binding exists: the `describe` blocks of `model`, `query`, `tools`, `history`, `store`, `params`, `query-kinds` and `store-arbora` tests and of `DashboardsView`, `PanelKinds`, `ShareDialog` and `CatalogPage`. Closed by: OVERSTORY-DASH-R007
- R-4: The resolutions C-1, C-2 and C-3 hold against the code: `toArboraPanel` sends every query kind, `VIZ_KINDS` lists pie, map and graph, and `QueryOutcome` has no `unavailable` state, so a degraded query surfaces as the error state (`query.ts:49`). Closed by: OVERSTORY-DASH-R010
- R-5: `R016`'s CatalogueView claim holds: `workspace.catalog` lazy-loads `CatalogPage` while `CatalogueView` stays a different page (`nav-registry.ts:809`). `R003`'s map and graph panels read latitude/longitude and source/target through the shared knowledge-graph canvas. Closed by: OVERSTORY-DASH-R016
- Hand-checked so far: all 16 rows of this directory (R001 to R016), the three refusal rows, the lifecycle rows R008, R009 and R011, and every grounding cite.

- Independent review (independent review lane (spec-review), 2026-12-11): mechanically verified all 16 rows against the code at the branch tip — every cited `file:line`, `file::symbol` and bound-test path resolves and each computed delivery_state is plausible — and deep-checked 6 of them semantically (Trigger/Outcome/Refuses vs implementation; bound tests assert the outcome, not just imports).
- No untrue row found: the semantic deep-check and the mechanical pass over every row agree with the code; the readiness lane's closures stand.
