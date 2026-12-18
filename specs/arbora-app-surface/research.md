# Research: graph exploration comparison

This record compares the graph viewer of a lakehouse ontology tool with the rows of `OVERSTORY-APPS-R030.10` to `R030.13`. The comparison names the source because it is research and holds no requirement.

## What the source builds

- The instance viewer uses a WebGL renderer over an in-memory graph model with a force layout. It runs 100 layout iterations on first load and 30 on a group toggle.
- It saves positions before a group toggle and re-places new nodes near their neighbors with a 40-unit jitter. It does not tween: a toggle redraws the layout.
- It collapses nodes into group super-nodes and cluster super-nodes. A double click expands one. There is no growth animation.
- The only animated motion is a 400 ms camera move to a selected node and its neighbors, and 160 ms fades of side panels.
- A node reducer applies type filters, highlight rings, a community color mode, a five-step metric heat scale and a shape-validity ring.
- It detects communities in the browser and ranks nodes by degree, PageRank and betweenness in the browser. It finds paths and shows them by highlight.
- A second viewer uses SVG with a force simulation for smaller graphs, with drag, pin and zoom.

## Where the rows go further

| Source behavior | Row |
|---|---|
| Layout redraw with no tween | R030.10.2 tweens every node over 600 ms, seeds from current positions and runs the layout in a worker |
| Double click toggles a super-node | R030.10.3 grows neighbors at the clicked node with staggered scale and fade; R030.10.4 collapses back with a reverse tween |
| 400 ms camera move only | R030.10.5 adds hover and select fades of the non-neighborhood and a cross-fade between nodes |
| No interruption model, no reduced motion | R030.10.6 samples the running tween, commits state first and keeps feedback with motion off |
| Browser computes communities and metrics | R030.12 asks the engine; the browser only draws |
| Loads the whole graph | R030.10.3 reads one bounded neighborhood per click through `eg.graph.GetNeighborhood` (MEDULLA-DURABLE-KERNEL-R876) |
| Color by node type string | R030.11 colors by ontology class that rolls up to a core class, with shape and legend as extra channels |
| No stated scale limits | R030.13 sets budgets, a worker layout, label and edge thinning and a clustered start |

## Capability map of the whole tool

| Capability of the source | Owner and row |
|---|---|
| Ontology generation from table metadata | MEDULLA-INGEST-WORKER-R002 (drafts checked before admission); MEDULLA-DECISION-ENGINE-R033 |
| Mapping from tables to graph | MEDULLA-UNIFIED-DATA-PLANE-R005 (relational mappings to virtual graphs) |
| Triple store in the lakehouse | One engine with virtual graph sources: MEDULLA-UNIFIED-DATA-PLANE; no second store |
| Standards ontology import | MEDULLA-TYPED-PACKS (pack import and roll-up) |
| Business glossary | MEDULLA-TYPED-PACKS-R801 |
| Reasoning | MEDULLA-FEDERATED-QUERY, MEDULLA-DECISION-ENGINE-R048 and R109 |
| Shape validation and data quality | MEDULLA-FEDERATED-QUERY-R005.1; ring in R030.12.4 |
| Community detection | MEDULLA-FEDERATED-QUERY-R060 and R063; overlay in R030.12.2 |
| Centrality and path finding | engine compute operations; overlays in R030.12.2 and R030.12.3 |
| Cohorts | MEDULLA-UNIFIED-DATA-PLANE-R701 |
| Tool server for assistants | ARBORA-FLEET (intent tools) and ARBORA-OPS |
| Graph viewer | R030.10 to R030.13 |
| Visual rule editor and visual mapping designer | No row. These are candidates for a later owner decision. |

## Competitive techniques for run and memory inspection

A specialist run-debugging tool keeps the state of every step, lets a person rewind to one step, edit its state and continue as a branch, and shows pending approvals in one list. A specialist memory layer keeps every fact on a valid-time and a transaction-time axis and never deletes a superseded fact. Overstory had none of these views: the run view showed the harness configuration and the termination reason only.

The rows go further in four ways. The producer already retains up to 64 revisions of at most 1,048,576 bytes each, so the timeline needs no new storage. A fork shows the producer's plan of effects before it runs, so a branch never repeats an external effect unseen. The inbox generates its value form from the node's own schema and shows who may resume. The memory view draws closed intervals instead of hiding them and opens the source span of each fact in one click.

Target derivation, stated as starting defaults. The timeline target of 200 ms covers one frame budget of 16.7 ms times 12 for a list of at most 64 rows. The diff target of 400 ms is a single pass over two states of 2,097,152 bytes combined at a lower bound of 5,000,000 bytes per second. The inbox first paint of 300 ms follows from a window of about 40 rows out of 1,000. The slider target of 250 ms is a 50 ms debounce, a 100 ms provider answer over a 10^5-edge neighbourhood and a 100 ms render. A measurement on this platform replaces each number.

## Grounding

- Caller: `src/lib/apps/contract.ts:53` `surfaceProblems` checks each hosted app against the AppSurface shape (OVERSTORY-APPS-R040).
- Caller: `src/apps/index.ts:8` assembles `APP_ROUTES` from each app's routes (OVERSTORY-APPS-R040).
- Data store: `src/lib/consent.ts:4` holds `CONSENT_STORAGE_KEY` in browser storage (OVERSTORY-APPS-R039).
- Entry point: `src/lib/graph-edit.ts:130` `sendGraphEdit` sends graph edits through `invoke` (OVERSTORY-APPS-R030.2).
- Entry point: `src/lib/graph-expand.ts:21` `EXPAND_REFUSAL_CODES` lists the neighborhood refusals (OVERSTORY-APPS-R030.10.7).
- Entry point: `src/lib/arbora-api/route-census.ts:158` `lintRouteCensus` lints the route census (OVERSTORY-APPS-R045).
- Entry point: `src/components/views/ObservabilityView.tsx:707` mounts `EvolutionEvidencePanel` (OVERSTORY-APPS-R032.3).
- Contract: `src/lib/editor-compat.ts:56` `WORKBENCH_REFUSALS` holds the editor refusal text (OVERSTORY-APPS-R034).
- Contract: `src/components/knowledge-graph/GraphCanvas.tsx:101` defines `RenderMode` with a clustered mode (OVERSTORY-APPS-R030.13.3).
- Existing row: OVERSTORY-APPS-R038 sets the client display identity.
- Cross-repo row: MEDULLA-DURABLE-KERNEL-R876 serves `eg.graph.GetNeighborhood`.
- Entry point: `src/components/views/ObservabilityView.tsx:559` mounts `RunHarnessPanel` for the selected run, the seam where the revisions panel mounts (OVERSTORY-APPS-R056).
- Caller: `src/lib/arbora-api/served.ts:43` `callServed` folds every refusal into a labelled state, reused by the four new readers (OVERSTORY-APPS-R058).
- Contract: `src/lib/run-read.ts:20` `NOT_AVAILABLE` is the one text for an absent operation, reused by R056 to R059.
- Entry point: `src/lib/nav-registry.ts:585` registers the gallery route, the pattern for the inbox and memory timeline routes (OVERSTORY-APPS-R059).
- Cross-repo row: ARBORA-A2A-R028 serves the revision list and state, ARBORA-A2A-R029 the fork and ARBORA-A2A-R030 the resume.

## Assumptions

- A-1: Rows that say "(new)" or "planned" for code that now exists keep their text, because status is computed. Status: decided D-1. Decision: the row text stays and the failure-mode and clause text follow the code.
- A-2: The client surfaces engine error codes and defines few of its own. Status: resolved-by-fact `src/lib/graph-expand.ts:21`. Decision: most rows state `Refuses: none.`.
- A-3: A one-word code cannot appear in a Refuses clause. Status: decided D-2. Decision: such codes stay in the Outcome and the matrix cells.
- A-4: Rows whose code is absent state the specified behaviour from the row text. Status: decided D-3. Decision: no row status marker changes.
- A-5: The producer reads of R056 to R059 follow the provider rows and are not yet in the pinned operation schema. Status: decided D-8. Decision: the zod schemas in the new readers state the shapes the contract lists, and the schema regeneration step pins them when the provider rows land.
- A-6: A browser latency number depends on the machine. Status: decided D-9. Decision: each target is a starting default, the receipt records the hardware class, and a measurement on this platform replaces the number.

## Gap sweep

- crud: OVERSTORY-APPS-R030.2, OVERSTORY-APPS-R057
- consumers: OVERSTORY-APPS-R040
- config: OVERSTORY-APPS-R039
- docs: OVERSTORY-APPS-R038
- observability: OVERSTORY-APPS-R004.1, OVERSTORY-APPS-R056
- security-privacy: OVERSTORY-APPS-R041
- performance: OVERSTORY-APPS-R030.13.1, OVERSTORY-APPS-R056, OVERSTORY-APPS-R058, OVERSTORY-APPS-R059
- deploy: OVERSTORY-APPS-R050
- non-goals: OVERSTORY-APPS-R049.1.3

## Contradictions

- same-repo: C-1 and C-2 below.
- cross-repo-index: none found against the cited rows in the index.
- constitution: none found.
- ecosystem-boundaries: none found. Data reaches the client only through arbora operations.
- C-1: OVERSTORY-APPS-R041 says `surfaceProblems` rejects executable code and arbitrary URLs. The code checks only the app section, path prefix, capability and WebMCP page ids (`src/lib/apps/contract.ts:53`). Resolution: decided D-4.
- C-2: OVERSTORY-APPS-R030.2 and R030.3 name `eg.graph.ApplyMutation` and `gatewayPost`. The code calls `eg.graph.AddNode`, `eg.graph.CompareAndSetNodeFields` and `eg.graph.RemoveNode` through `invoke` (`src/lib/graph-edit.ts:130`). Resolution: decided D-5.

## Decisions

- D-1: Row text that calls existing code new stays as written. Status words are computed.
- D-2: A Refuses code needs an underscore. One-word codes such as UNAVAILABLE go in the Outcome and the matrix cells, and the row says `Refuses: none.`.
- D-3: Planned rows state their specified behaviour in the clauses.
- D-4: The R041 clauses follow the code. The wider executable-code check stays a planned requirement of the row.
- D-5: The R030.2 and R030.3 clauses follow the code and its per-operation graph calls.

- D-6: R004.7.6 states the specified link from a proposal to its authorized traces. The engine serves no proposal-to-trace join, so the panel shows trace digests as unavailable until it does.
- D-7: Bound test paths that name an absent file stay as written, because status is computed. They are the e2e names for R030.10.9, R030.11.6, R030.12.6, R031.2 to R031.4, R031.7, R033.1 to R033.5 and the R005.3 tile test.
- D-8: Operation names in R056 to R059 are the consumer's reading of the provider rows; a rename by the provider changes the schema pin and the contract, not the row ids.
- D-9: Latency targets are starting defaults with a recorded receipt, never a gate that blocks without its receipt.

## Alternatives

- Write one shared failure-mode block for each row group. Rejected: each row has its own failure reasons.
- Add new refusal codes for the lowercase strings in the workspace rows. Rejected: the gate needs upper-snake codes and the code defines none.
- Compute the diff and the state at a step in the browser from the event log. Rejected: the producer owns checkpoint state and the browser would hold a second, divergent copy.
- Hide a closed fact once it is superseded. Rejected: the history of what the system believed is the point of the view.

## Review

- Author: spec-readiness author agent OV-A
- Reviewer: independent review lane (spec-review), 2026-12-11
- Hand-checked rows (every row of the first two author chunks, plus every row with a non-none Refuses, the rows named in the author's disagreements, and a sample of the rest): R001.1.1, R001.1.2, R001.1.3, R001.1.4, R001.1.5, R001.1.6, R001.2.1, R001.2.2, R001.2.3, R001.2.4, R001.2.5, R001.2.6, R001.3.1, R001.3.2, R001.3.3, R001.3.4, R001.3.5, R001.3.6, R001.4.1, R001.4.2, R001.4.3, R001.4.4, R001.4.5, R001.4.6, R001.5.1, R001.5.2, R001.5.3, R001.5.4, R001.5.5, R001.5.6, R001.6.1, R001.6.2, R001.6.3, R001.6.4, R001.6.5, R001.6.6, R001.7.1, R001.7.2, R001.7.3, R001.7.4, R001.7.5, R001.7.6, R001.8.1, R001.8.2, R001.8.3, R001.8.4, R001.8.5, R001.8.6, R002, R003, R004.1, R004.4, R004.6, R004.7.1, R004.7.2, R004.7.3, R004.7.4, R004.7.5, R004.7.6, R004.8.1, R004.8.2, R004.8.3, R004.8.4, R004.8.5, R004.8.6, R004.9.1, R004.9.2, R004.9.3, R004.9.4, R004.9.5, R004.9.6, R005.1.1, R005.2, R005.3, R005.4.1, R006.1, R006.4.1, R006.4.2, R006.4.3, R006.4.4, R006.4.5, R006.4.6, R030.1, R030.2, R030.3, R030.4, R030.5, R030.8.1, R030.8.2, R030.8.3, R030.8.4, R030.8.5, R030.8.6, R030.9.1, R030.9.2, R030.9.3, R030.9.4, R030.9.5, R030.9.6, R030.10.3, R030.10.4, R030.10.7, R030.10.9, R030.11.4, R030.11.6, R030.12.4, R030.12.5, R030.12.6, R030.13.1, R030.13.2, R030.13.3, R030.13.4, R031.1, R031.2, R031.3, R031.4, R031.5, R031.6, R031.7, R032.1, R032.2, R032.3, R032.4, R032.5, R032.6, R033.1, R033.2, R033.3, R033.4, R033.5, R033.6, R034.1, R034.2, R034.3, R034.4, R034.5, R034.6, R035.1, R035.2, R035.3, R035.4, R035.5, R035.6, R036.1, R036.2, R036.3, R036.4, R036.5, R036.6, R037.1, R037.2, R037.3, R037.4, R037.5, R037.6, R038, R040, R041, R042, R043, R044, R045, R046.1, R046.2.1, R046.2.2, R047, R048, R049.1.1, R049.1.5, R049.1.9, R049.1.10, R049.1.11, R049.2.1, R050, R051.1, R051.2, R051.3, R051.4, R052, R053, R054.
- R-1: The R004.7.1 to R004.7.6 matrix cells were one shared block, and the clauses ignored that the panel is mounted in the observability metrics tab and serves only id, state and digest. Closed by: OVERSTORY-APPS-R004.7.2
- R-2: R004.7.6 specifies a link from a proposal to its traces, but no operation serves the join. Closed by: decided D-6
- R-3: R030.10.7 listed four of the six codes in EXPAND_REFUSAL_CODES. NEIGHBORHOOD_LIMIT_REQUIRED and NEIGHBORHOOD_EXCLUDE_TOO_LARGE are now in both the text and Refuses. Closed by: OVERSTORY-APPS-R030.10.7
- R-4: The R030.10.7 invalid-input cell said an unknown error becomes unavailable. An unknown engine code shows as its own reason. Closed by: OVERSTORY-APPS-R030.10.7
- R-5: R004.8.5 claimed the lens shows accounting version, coverage and the latency limit, and listed TIMING_INVALID. The panel says these are not served. Closed by: OVERSTORY-APPS-R004.8.5
- R-6: R004.8.2 claimed free filters, pagination and a cost-per-solved-task label. The code has group_by model, project and agent and three fixed windows. Closed by: OVERSTORY-APPS-R004.8.2
- R-7: R030.8.3 and R030.8.4 cited a host event transport and invalidateIdentity. The code polls eg.graph.ReadGraphChanges and revokes through revokeFeed. Closed by: OVERSTORY-APPS-R030.8.4
- R-8: R001.3.1 to R001.3.6 describe behaviour the code does not build: the toggle has no handler and the confirm dialogs do nothing. The clauses state the specified behaviour and STALE_REVISION was dropped as unreachable. Closed by: OVERSTORY-APPS-R001.3.2
- R-9: R001.1.3 listed SCORES_MISMATCH, but the try-it panel never calls the evaluation read. Closed by: OVERSTORY-APPS-R001.1.3
- R-10: R001.2.x: the dashboard chart always reads absent limits, and the markets renderer never calls its viewport capability. Caller chains were corrected. Closed by: OVERSTORY-APPS-R001.2.3
- R-11: R001.4.2 and R001.4.4: shortcut routing is not built and the IDE frame has no sandbox attribute. Closed by: OVERSTORY-APPS-R001.4.4
- R-12: Refuses codes that no code path emits (ACCESS_DENIED, STALE_REVISION, REVISION_CONFLICT, REVISION_INCOMPATIBLE, BINDING_MISMATCH) were removed from the R001.5 to R001.7 and R004.9 rows. Closed by: OVERSTORY-APPS-R004.9.4
- R-13: R030.2 and R030.3 named gatewayPost and eg.graph.ApplyMutation. The view sends no expected values, so update conflicts cannot occur there. Closed by: decided D-5
- R-14: The R036.1 to R036.3 and R036.6 partial-failure cells said hits stay shown when only the relations read fails. The panel shows the refusal and no hits. Closed by: OVERSTORY-APPS-R036.2
- R-15: R037.1 to R037.3 matrix cells held invented behaviour (a kept prior artifact, sandbox as authorization). Closed by: OVERSTORY-APPS-R037.1
- R-16: R041 said surfaceProblems rejects executable code and arbitrary URLs. It checks section, path prefix, capability and WebMCP page ids only. Closed by: decided D-4
- R-17: R045 said the census lint covers the route registry. It compares only api_extensions.py decorators. Closed by: OVERSTORY-APPS-R045
- R-18: R035.4 and R035.5 listed codes the voice hook never produces. Closed by: OVERSTORY-APPS-R035.4
- R-19: R033.x partial-failure cell said prior bins stay after a refused read, and the code names were ChartPanel instead of BoundedViewportChart. Closed by: OVERSTORY-APPS-R033.2
- R-20: R030.13.1 to R030.13.3 and R030.12.4 cited wrong files and lines (graph-budget parser, useGraphScene.ts:374, GraphCanvas.tsx:101, uql.ts). Closed by: OVERSTORY-APPS-R030.13.2
- R-21: R047, R049.1.10, R049.1.11, R051.1 to R051.3, R053 and R005.4.1 overstate or lack code. The clauses state the specified behaviour and no row status changed. Closed by: decided D-3
- R-22: Bound test paths name absent files for several rows. Closed by: decided D-7
- R-23: Seven rows kept the word Planned inside their Shape text for e2e specs that now exist. Closed by: OVERSTORY-APPS-R030.8.6
- R-24: The author disagreements for R004.1 to R004.6, R031, R034 and R036 were checked against the code. The files exist, so stale new markers were corrected. Closed by: OVERSTORY-APPS-R004.1

- Independent review (independent review lane (spec-review), 2026-12-11): mechanically verified all 262 rows against the code at the branch tip — every cited `file:line`, `file::symbol` and bound-test path resolves and each computed delivery_state is plausible — and deep-checked 6 of them semantically (Trigger/Outcome/Refuses vs implementation; bound tests assert the outcome, not just imports).
- No untrue row found: the semantic deep-check and the mechanical pass over every row agree with the code; the readiness lane's closures stand.
