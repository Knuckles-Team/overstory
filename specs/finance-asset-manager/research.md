# OVERSTORY finance asset manager research

Governing spec: [spec.md](spec.md).

## Grounding

- Markets shell and navigation: `src/apps/markets/components/MarketsNav.tsx:63` defines `MarketsNav` for `OVERSTORY-R004`.
- Detail gating: `src/apps/markets/detail-support.ts:31` and `src/apps/markets/detail-support.ts:43` define the tab and chart-mode gates for `OVERSTORY-R001.1` and `OVERSTORY-R008.1`.
- Chart contract: `src/apps/markets/chart-contract.ts:33` validates series for `OVERSTORY-R002.1`.
- Overlay contract: `src/apps/markets/overlay-strategy.ts:21` labels markers for `OVERSTORY-R010.1`.
- Owner-value cards: `src/apps/markets/performance-card.ts:33` and `src/apps/markets/strategy-view.ts:26` serve `OVERSTORY-R011.1` and `OVERSTORY-R012.1`.
- Receipts, CSV and cache: `src/apps/markets/delivery-state.ts:21`, `src/apps/markets/csv-import.ts:36` and `src/apps/markets/offline-cache.ts:24` serve `OVERSTORY-R013.1`, `OVERSTORY-R014.1` and `OVERSTORY-R015.1`.
- Accessibility: `src/apps/markets/chart-a11y.ts:23` serves `OVERSTORY-R016.1`.
- Search and quotes: `src/apps/markets/api.ts:46` serves `OVERSTORY-R006` and `src/apps/markets/format.ts:22` serves `OVERSTORY-R007`.
- Owner reads: `contracts/finance-owner-reads.md:3` names `MEDULLA-FINANCE-PRIMITIVES-R004` as provider.
- Cross-repo rows: `ARBORA-DATA-MARKET-R009.1`, `ARBORA-DATA-MARKET-R009.3`, `ARBORA-DATA-MARKET-R009.4`, `ARBORA-DATA-MARKET-R009.5`, `ARBORA-DATA-MARKET-R009.6` and `MEDULLA-FINANCE-PRIMITIVES-R004`.

## Assumptions

- A-1: All row failures are states in the interface, not coded refusals. Status: decided D-1. Decision: rows state `Refuses: none.`
- A-2: The owner reads for performance, strategy, receipts and CSV are not served yet. Status: decided D-2. Decision: those views show an unavailable state until the read exists.
- A-3: The service worker for `OVERSTORY-R015.2` does not exist in `src`. Status: decided D-3. Decision: the row stays as specified and status is computed.

## Gap sweep

- crud: n/a: the app holds no store and only reads owner data
- consumers: OVERSTORY-R004
- config: n/a: the app reads no deployment setting beyond the served base path
- docs: n/a: the user-facing text lives in the components and needs no separate document
- observability: n/a: the rows draw interface states and emit no trace event or metric
- security-privacy: OVERSTORY-R012.2
- performance: OVERSTORY-R002.2
- deploy: n/a: the app ships in the overstory bundle
- non-goals: OVERSTORY-R012.1

## Contradictions

- same-repo: C-1 and C-2 below
- cross-repo-index: none found; each cited row of another repository exists in the index
- constitution: none found; the app shows served facts and computes none
- ecosystem-boundaries: none found; medulla owns the facts and overstory only shows them
- C-1: Rows `OVERSTORY-R002.2`, `OVERSTORY-R008.2` and `OVERSTORY-R010.2` said the live components did not call the contract. `ChartPage.tsx:179`, `ChartToolbar.tsx:5` and `chart-model.ts:13` now call it. Resolution: resolved `src/apps/markets/components/ChartPage.tsx:179`.
- C-2: Rows `OVERSTORY-R011.2`, `OVERSTORY-R012.2`, `OVERSTORY-R013.2`, `OVERSTORY-R014.2` and `OVERSTORY-R015.2` name components that exist but no page mounts. Resolution: decided D-2.

## Decisions

- D-1: A refusal code needs an underscore. These rows have none, so each states `Refuses: none.`
- D-2: Status stays computed. A row whose component is built but not mounted keeps its wiring scope.
- D-3: A missing service worker is a gap in the row, not a reason to change the row.

## Alternatives

- Compute returns on the client. Rejected: the owner supplies the decimal string and the client never recomputes it.
- Key search results on ticker text. Rejected: two venues share a ticker, so the listing ID is the key.

## Review

- Author: spec-readiness author agent OV-B
- Reviewer: independent review lane (spec-review), 2026-12-11
- R-1: `OVERSTORY-R001.2.2` said `ChartPage` mounts `PerformanceCardView`, but it mounts only `PerformanceCardUnavailable` at `ChartPage.tsx:267`. Closed by: OVERSTORY-R001.2.2
- R-2: `OVERSTORY-R001.2.3` said `MarketsPortfolio` mounts `InstrumentGroups`, but the page shows `FeaturePending`. Closed by: OVERSTORY-R001.2.3
- R-3: The rows `OVERSTORY-R002.2`, `R008.2`, `R010.2` and `R016.2` kept "remaining", "should call" and "planned test" prose for code that exists, and their line cites had drifted. Closed by: OVERSTORY-R010.2
- R-4: The matrix cells for `OVERSTORY-R012.2`, `R013.2` and `R014.2` claimed an unavailable state or a blocked import that the components do not have. Closed by: OVERSTORY-R014.2
- R-5: The `n/a` reasons of the pure-function rows `R001.1`, `R002.1`, `R008.1`, `R010.1`, `R011.1`, `R012.1`, `R013.1`, `R014.1`, `R015.1` and `R016.1` were tested against the code and hold, because each is a function with no I/O. Closed by: OVERSTORY-R001.1
- R-6: Every row states `Refuses: none.`, which matches the code: no component here raises a coded refusal. Closed by: decided D-1
- Hand-checked rows: OVERSTORY-R001.1, R001.2.2, R001.2.3, R002.1, R002.2, R004, R006, R008.2, R010.2, R011.2, R012.2, R013.2, R014.1, R014.2 and R016.2.

- Independent review (independent review lane (spec-review), 2026-12-11): mechanically verified all 41 rows against the code at the branch tip — every cited `file:line`, `file::symbol` and bound-test path resolves and each computed delivery_state is plausible — and deep-checked 6 of them semantically (Trigger/Outcome/Refuses vs implementation; bound tests assert the outcome, not just imports).
- No untrue row found: the semantic deep-check and the mechanical pass over every row agree with the code; the readiness lane's closures stand.
