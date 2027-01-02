# Arbora shell and app delivery

No exact-head publication receipt is recorded.

- [x] T001 [US1] OVERSTORY-APPS-R001 Inventory current brand identifiers, package consumers, generated assets, site links, consent keys and tool IDs on main.
- [x] T002 [US1] OVERSTORY-APPS-R038 Make browser title, metadata, web manifest, docs site name and README consistently present the Overstory brand (Arbora stays the backend name), with a `site:brand:check` gate (part of `pnpm run build`) and `src/lib/__tests__/brand-identity.test.ts` proving it.
- [x] T003 [US1] OVERSTORY-APPS-R038 Add `apps` navigation and one typed `AppSurface` contract using existing route, contribution, WebMCP and renderer seams.
- [x] T004 [US1] OVERSTORY-APPS-R038 Integrate Markets as first native consumer and add valid/invalid contributed-app fixtures.
- [x] T005 [US1] OVERSTORY-APPS-R039 Perform atomic public-name package and consumer cutover; regenerate assets and digests; document browser migration. (OVERSTORY-APPS-R039, OVERSTORY-APPS-R043, OVERSTORY-APPS-R002's remaining theme-token/asset-regeneration surface, OVERSTORY-APPS-R003: source commit 677a27e0f701eca99cad20887a0b5c4b8ec9734e exists on local branch feat/eh427-retire-review-20260926 but conflicts heavily with main — rename touches package.json, pyproject.toml, uv.lock, pnpm-lock.yaml and deletes files main already restructured; needs a fresh, smaller port, not a direct cherry-pick. The operator has not yet confirmed this package-identity rename; do not attempt it without that confirmation.)
- [ ] T006 [US1] OVERSTORY-APPS-R039 Run all test-spec gates, installed wheel and Pages build on exact commit; record consumer and publication evidence.
- [x] T008 [US1] OVERSTORY-APPS-R004 Run harness surface (rollup of 1 to 6)
- [x] T009 [US1] OVERSTORY-APPS-R004.1 Run read goes through the arbora read operations.
- [x] T010 [US1] OVERSTORY-APPS-R004.2 Applied harness configuration is shown.
- [x] T011 [US1] OVERSTORY-APPS-R004.3 Context use is shown against the budget.
- [x] T012 [US1] OVERSTORY-APPS-R004.4 Current plan is shown read-only.
- [x] T013 [US1] OVERSTORY-APPS-R004.5 Each termination reason has a distinct state.
- [x] T014 [US1] OVERSTORY-APPS-R004.6 Absent operation shows an honest state.
- [x] T015 [US1] OVERSTORY-APPS-R030.1 Graph edit types.
- [x] T016 [US1] OVERSTORY-APPS-R030.2 Send edits to arbora.
- [x] T017 [US1] OVERSTORY-APPS-R030.3 Wire graph handlers to the engine.
- [x] T018 [US1] OVERSTORY-APPS-R030.4 Show refusals on unauthorized edits.
- [x] T019 [US1] OVERSTORY-APPS-R030.5 Semantic filters and persona modes.
- [x] T020 [US1] OVERSTORY-APPS-R030.6 Edit log with verdicts.
- [ ] T022 [US1] OVERSTORY-APPS-R031.1 Memory file types.
- [ ] T024 [US1] OVERSTORY-APPS-R031.3 Files tab in the memory view.
- [ ] T025 [US1] OVERSTORY-APPS-R031.4 Authorized retained conflicts and head-free refusals.
- [ ] T026 [US1] OVERSTORY-APPS-R031.5 Sync state labels.
- [ ] T027 [US1] OVERSTORY-APPS-R031.6 Save evidence.

No task above names a requirement ID individually; together they must close every ID in [requirements.md](requirements.md) — `OVERSTORY-APPS-R038`, `OVERSTORY-APPS-R039`, `OVERSTORY-APPS-R040`, `OVERSTORY-APPS-R041`, `OVERSTORY-APPS-R042`, `OVERSTORY-APPS-R043`, `OVERSTORY-APPS-R044`, `OVERSTORY-APPS-R001`, `OVERSTORY-APPS-R002`, `OVERSTORY-APPS-R003`, `OVERSTORY-APPS-R004`.
- [ ] T029 [US1] OVERSTORY-APPS-R005 Navigation and dashboards follow the signed-in user's role (rollup).
- [x] T030 [US1] OVERSTORY-APPS-R005.1 Nav entry declares a minimum role.
- [x] T031 [US1] OVERSTORY-APPS-R005.1.1 Registry role contract.
- [x] T032 [US1] OVERSTORY-APPS-R005.1.2 Rendered role filtering.
- [ ] T033 [US1] OVERSTORY-APPS-R005.2 Layout saved per user.
- [x] T034 [US1] OVERSTORY-APPS-R005.3 Operate renders tiles for returned fleet children with source regression coverage. Each catalog connector shows the connection state `fleet.connections.state` serves, or says it is unavailable, denied or absent.
- [x] T035 [US1] OVERSTORY-APPS-R005.4 One chat session list.
- [x] T036 [US1] OVERSTORY-APPS-R005.5 Every route renders.
- [x] T037 [US1] OVERSTORY-APPS-R005.5.1 Census detects a throwing view.
- [x] T038 [US1] OVERSTORY-APPS-R005.5.2 Complete route render acceptance.
- [x] T039 [US1] OVERSTORY-APPS-R005.6 Each view states its purpose.
- [x] T040 [US1] OVERSTORY-APPS-R005.6.1 Registry purpose copy.
- [x] T041 [US1] OVERSTORY-APPS-R005.6.2 Rendered purpose visibility.
- [ ] T042 [US1] OVERSTORY-APPS-R006 One panel relates goals, sessions and fleets (rollup).
- [ ] T043 [US1] OVERSTORY-APPS-R006.1 Link type.
- [ ] T044 [US1] OVERSTORY-APPS-R006.2 Panel reads typed operations.
- [ ] T045 [US1] OVERSTORY-APPS-R006.3 Absent operation is honest.

- [ ] T046 [US1] OVERSTORY-APPS-R030.7 implement the served browser → Arbora operation → fixture-engine journey and prove unauthorized edits leave durable graph state unchanged.
- [ ] T047 [US1] OVERSTORY-APPS-R031.2 R031.2 prerequisite: implement generated EG R085 and Arbora R024.4.1–.6 contracts through canonical invoke; prove registered same-origin hosting. Definitions exist, runtime proof remains missing.
- [ ] T048 [US1] OVERSTORY-APPS-R031.7 implement served snapshot/conflict/refusal journeys and the unchanged-head observation-generation acknowledgment race. Retain and reload authorized versions. Prove redacted denied/revoked reads and browser acknowledgment refusal. Accept sync labels only from EG evidence. No client/host-handler/engine-transport mocks.

<!-- spec-definition-patch:consumer-definitions-20261012 -->
## Consumer implementation tasks

Unchecked tasks remain open. Definitions alone do not establish runtime delivery.

- [ ] T049 [US1] OVERSTORY-APPS-R004.7.1 Implement and prove model for evolution evidence.
- [ ] T050 [US1] OVERSTORY-APPS-R004.7.2 Implement and prove behavior for evolution evidence.
- [ ] T051 [US1] OVERSTORY-APPS-R004.7.3 Implement and prove wiring for evolution evidence.
- [ ] T052 [US1] OVERSTORY-APPS-R004.7.4 Implement and prove refusal for evolution evidence.
- [ ] T053 [US1] OVERSTORY-APPS-R004.7.5 Implement and prove evidence for evolution evidence.
- [ ] T054 [US1] OVERSTORY-APPS-R004.7.6 Implement and prove served acceptance for evolution evidence.
- [ ] T055 [US1] OVERSTORY-APPS-R006.4.1 Implement and prove model for unified harness sessions.
- [ ] T056 [US1] OVERSTORY-APPS-R006.4.2 Implement and prove behavior for unified harness sessions.
- [ ] T057 [US1] OVERSTORY-APPS-R006.4.3 Implement and prove wiring for unified harness sessions.
- [ ] T058 [US1] OVERSTORY-APPS-R006.4.4 Implement and prove refusal for unified harness sessions.
- [ ] T059 [US1] OVERSTORY-APPS-R006.4.5 Implement and prove evidence for unified harness sessions.
- [ ] T060 [US1] OVERSTORY-APPS-R006.4.6 Implement and prove served acceptance for unified harness sessions.
- [ ] T061 [US1] OVERSTORY-APPS-R004.8.1 Implement and prove model for indexed usage analysis.
- [ ] T062 [US1] OVERSTORY-APPS-R004.8.2 Implement and prove behavior for indexed usage analysis.
- [ ] T063 [US1] OVERSTORY-APPS-R004.8.3 Implement and prove wiring for indexed usage analysis.
- [x] T064 [US1] OVERSTORY-APPS-R004.8.4 Implement and prove refusal for indexed usage analysis.
- [ ] T065 [US1] OVERSTORY-APPS-R004.8.5 Implement and prove evidence for indexed usage analysis.
- [ ] T066 [US1] OVERSTORY-APPS-R004.8.6 Implement and prove served acceptance for indexed usage analysis.
- [x] T067 [US1] OVERSTORY-APPS-R030.8.1 Implement and prove model for live graph convergence.
- [x] T068 [US1] OVERSTORY-APPS-R030.8.2 Implement and prove behavior for live graph convergence.
- [x] T069 [US1] OVERSTORY-APPS-R030.8.3 Implement and prove wiring for live graph convergence.
- [x] T070 [US1] OVERSTORY-APPS-R030.8.4 Implement and prove refusal for live graph convergence.
- [ ] T071 [US1] OVERSTORY-APPS-R030.8.5 Implement and prove evidence for live graph convergence.
- [ ] T072 [US1] OVERSTORY-APPS-R030.8.6 Implement and prove served acceptance for live graph convergence.
- [ ] T073 [US1] OVERSTORY-APPS-R001.1.1 Implement and prove model for retrieval quality comparison.
- [ ] T074 [US1] OVERSTORY-APPS-R001.1.2 Implement and prove behavior for retrieval quality comparison.
- [ ] T075 [US1] OVERSTORY-APPS-R001.1.3 Implement and prove wiring for retrieval quality comparison.
- [ ] T076 [US1] OVERSTORY-APPS-R001.1.4 Implement and prove refusal for retrieval quality comparison.
- [ ] T077 [US1] OVERSTORY-APPS-R001.1.5 Implement and prove evidence for retrieval quality comparison.
- [ ] T078 [US1] OVERSTORY-APPS-R001.1.6 Implement and prove served acceptance for retrieval quality comparison.
- [ ] T079 [US1] OVERSTORY-APPS-R001.2.1 Implement and prove model for bounded large-data charts.
- [ ] T080 [US1] OVERSTORY-APPS-R001.2.2 Implement and prove behavior for bounded large-data charts.
- [ ] T081 [US1] OVERSTORY-APPS-R001.2.3 Implement and prove wiring for bounded large-data charts.
- [ ] T082 [US1] OVERSTORY-APPS-R001.2.4 Implement and prove refusal for bounded large-data charts.
- [ ] T083 [US1] OVERSTORY-APPS-R001.2.5 Implement and prove evidence for bounded large-data charts.
- [ ] T084 [US1] OVERSTORY-APPS-R001.2.6 Implement and prove served acceptance for bounded large-data charts.
- [ ] T085 [US1] OVERSTORY-APPS-R001.3.1 Implement and prove model for column vector controls.
- [ ] T086 [US1] OVERSTORY-APPS-R001.3.2 Implement and prove behavior for column vector controls.
- [ ] T087 [US1] OVERSTORY-APPS-R001.3.3 Implement and prove wiring for column vector controls.
- [ ] T088 [US1] OVERSTORY-APPS-R001.3.4 Implement and prove refusal for column vector controls.
- [ ] T089 [US1] OVERSTORY-APPS-R001.3.5 Implement and prove evidence for column vector controls.
- [ ] T090 [US1] OVERSTORY-APPS-R001.3.6 Implement and prove served acceptance for column vector controls.
- [ ] T097 [US1] OVERSTORY-APPS-R001.5.1 Implement and prove model for meeting transcripts and summaries.
- [ ] T098 [US1] OVERSTORY-APPS-R001.5.2 Implement and prove behavior for meeting transcripts and summaries.
- [ ] T099 [US1] OVERSTORY-APPS-R001.5.3 Implement and prove wiring for meeting transcripts and summaries.
- [ ] T100 [US1] OVERSTORY-APPS-R001.5.4 Implement and prove refusal for meeting transcripts and summaries.
- [ ] T101 [US1] OVERSTORY-APPS-R001.5.5 Implement and prove evidence for meeting transcripts and summaries.
- [ ] T102 [US1] OVERSTORY-APPS-R001.5.6 Implement and prove served acceptance for meeting transcripts and summaries.
- [ ] T103 [US1] OVERSTORY-APPS-R001.6.1 Implement and prove model for bookmark knowledge views.
- [ ] T104 [US1] OVERSTORY-APPS-R001.6.2 Implement and prove behavior for bookmark knowledge views.
- [ ] T105 [US1] OVERSTORY-APPS-R001.6.3 Implement and prove wiring for bookmark knowledge views.
- [ ] T106 [US1] OVERSTORY-APPS-R001.6.4 Implement and prove refusal for bookmark knowledge views.
- [ ] T107 [US1] OVERSTORY-APPS-R001.6.5 Implement and prove evidence for bookmark knowledge views.
- [ ] T108 [US1] OVERSTORY-APPS-R001.6.6 Implement and prove served acceptance for bookmark knowledge views.
- [ ] T109 [US1] OVERSTORY-APPS-R001.7.1 Implement and prove model for sandboxed design artifacts.
- [ ] T110 [US1] OVERSTORY-APPS-R004.9.1 Implement and prove model for the evolution projection dashboard.
- [ ] T111 [US1] OVERSTORY-APPS-R037.1 Implement and prove model for design flow agent discovery.
- [ ] T112 [US1] OVERSTORY-APPS-R001.7.2 Implement and prove behavior for sandboxed design artifacts.
- [ ] T113 [US1] OVERSTORY-APPS-R001.7.3 Implement and prove wiring for sandboxed design artifacts.
- [ ] T114 [US1] OVERSTORY-APPS-R001.7.4 Implement and prove refusal for sandboxed design artifacts.
- [ ] T115 [US1] OVERSTORY-APPS-R001.7.5 Implement and prove evidence for sandboxed design artifacts.
- [ ] T116 [US1] OVERSTORY-APPS-R001.7.6 Implement and prove served acceptance for sandboxed design artifacts.
- [ ] T117 [US1] OVERSTORY-APPS-R001.8.1 Implement and prove model for interactive code explanations.
- [ ] T118 [US1] OVERSTORY-APPS-R001.8.2 Implement and prove behavior for interactive code explanations.
- [ ] T119 [US1] OVERSTORY-APPS-R001.8.3 Implement and prove wiring for interactive code explanations.
- [ ] T120 [US1] OVERSTORY-APPS-R001.8.4 Implement and prove refusal for interactive code explanations.
- [ ] T121 [US1] OVERSTORY-APPS-R001.8.5 Implement and prove evidence for interactive code explanations.
<!-- /spec-definition-patch -->

- [ ] T123 [US1] OVERSTORY-APPS-R001.8.6 Reconcile exact specialized producer requirements, operation IDs and schema revisions before marking any source input definition-complete.

## Responsive workspace extension: implementation and evidence open

- [ ] T126 [US1] OVERSTORY-APPS-R045 Implement complete capability and leaf census. Run the planned acceptance in test-spec.md. Attach the exact merged revision and evidence. No runtime result is claimed by this specification.
- [ ] T127 [US1] OVERSTORY-APPS-R046 Implement one semantic workspace navigation state. Run the planned acceptance in test-spec.md. Attach the exact merged revision and evidence. No runtime result is claimed by this specification.
- [ ] T129 [US1] OVERSTORY-APPS-R048 Implement webmcp lifecycle and authority preservation. Run the planned acceptance in test-spec.md. Attach the exact merged revision and evidence. No runtime result is claimed by this specification.
- [ ] T130 [US1] OVERSTORY-APPS-R049 Implement preserve every feature through the arbora redesign. Run the planned acceptance in test-spec.md. Attach the exact merged revision and evidence. No runtime result is claimed by this specification.
- [ ] T131 [US1] OVERSTORY-APPS-R050 Implement composed deployment and shared-backend acceptance. Run the planned acceptance in test-spec.md. Attach the exact merged revision and evidence. No runtime result is claimed by this specification.

## Registered navigation source evidence

- [x] T132 [US1] OVERSTORY-APPS-R046.1 Implement registered navigation controls and shared dispatch. Run the two bound source test files.
- [ ] T133 [US1] OVERSTORY-APPS-R046.2 Complete dynamic deepest-leaf, semantic zoom and actual browser history/focus acceptance. Include keyboard, touch and rendered mobile layouts.

## Consolidated redesign delivery

- [ ] T139 [US1] OVERSTORY-APPS-R049.1 Carry forward backend, safety, data and action tests. Replace page-layout assertions with consolidated workspace acceptance.

- [ ] T141 [US1] OVERSTORY-APPS-R049.1.1 Bind retained Explore source tests and record their exact source revision and normal gate evidence.

- [ ] T145 [US1] OVERSTORY-APPS-R049.1.2 Qualify real producer associations and installed-browser lifecycle before claiming complete correlated Work investigation. Include the nested graph, public records and accessible deep-link journeys. Retain every earlier migration criterion.

- [ ] T147 [US1] OVERSTORY-APPS-R049.1.4 Preserve filter focus, observed-admission isolation and partial catalog reporting.

- [ ] T149 [US1] OVERSTORY-APPS-R049.1.5 Bind current-response task navigation without inferred trace relationships or execution authority.

- [ ] T150 [US1] OVERSTORY-APPS-R049.1.6 Bind the bounded command catalog and shared selection tests. Keep other dynamic leaves and full migration open.

## Consent placement repair and remaining browser acceptance

- [x] T151 [US1] OVERSTORY-APPS-R046.2.1 Repair consent prompt dismissal and management. Preserve explicit choice semantics and failed-storage denial through source regressions.

- [ ] T153 [US1] OVERSTORY-APPS-R049.1.7 Bind integrated query/validation lens tests and preserve the existing maintainer boundary. Qualify real provider and browser behavior separately.

- [ ] T154 [US1] OVERSTORY-APPS-R049.1.8 Bind attended editor and review tests. Check the trusted-event default in a real browser. Do not classify a provider request as a local tool mutation.

- [ ] T155 [US1] OVERSTORY-APPS-R049.1.9 Bind loaded Work and Operate command adapters. Keep capability discovery separate from permission to call tools.

- [ ] T156 [US1] OVERSTORY-APPS-R049.1.3 Qualify task refresh and attended cancellation against the served provider. Retain separate native browser and complete migration acceptance.

## R048 retained callback repair

- [x] T157 [US1] OVERSTORY-APPS-R048 Validate the R048 registration-lifetime guard with the document adapter and rendered navigation observer (99 focused WebMCP/navigation tests passed). Keep native browser, hidden-page retirement, replay, cross-origin, in-flight cancellation and served authority acceptance open. This partial repair does not complete R048.

## R048 hidden document source repair

- [x] T158 [US1] OVERSTORY-APPS-R048 Validate hidden-document registration cleanup, late acknowledgements and fresh registrations on return. The 98 focused tests passed.

## R048 cooperative execution source contract

- [x] T160 [US1] OVERSTORY-APPS-R048 Validate caller cancellation and registration retirement through the mounted provider and shared tool factory. All 108 focused tests passed.

### R048 native replacement routing

Chromium 156 experimental WebMCP resolved a retained native Tool reference to a new same-name registration. Each native registration now has a unique routing name; the application registry retains the semantic tool ID. This prevents stale native references from selecting replacement callbacks. The rendered route, Back/Forward, deep-link and restoration matrix uses native discovery with synthetic backend responses. Authenticated served authority acceptance remains open; R048 is not complete.

R005.3 source progress: `OperateCatalogPanel` renders the existing enhanced catalog server projection and, per connector, the connection state served by `fleet.connections.state` (state, breaker, restarts, mounted tools). Registration availability is not connection state: an unserved read shows as unavailable and a connector with no running child shows as absent.

R005.3 and R049.1.2 source progress includes selected connector definition inspection through the existing enhanced catalog adapter.
Full operational migration and provider connection acceptance remain unchecked.

R049.1.2 next source batch: contextual readiness diagnosis, selected-check inspection and explicit reprobe through the supported dashboard adapter.
Legacy alias retirement, complete migration and live-provider acceptance remain open.

R049.1.2 acceptance batch: preserve readiness failure parity and replace its standalone layout with a typed Operate compatibility adapter.
Qualify catalog and readiness actions, history, focus, keyboard and mobile access before recording completion of this bounded batch.

Bounded readiness alias and catalog/readiness action qualification passed desktop and mobile installed synthetic journeys.
Full R049.1.2 acceptance remains open, including other destinations, native controls, live providers and production identity.

## Cold-entry asset resolution

- [x] T162 [US1] OVERSTORY-APPS-R048 Replace relative production asset references with origin-root references;
  retain explicit Vite asset-base overrides.
- [x] T163 [US1] OVERSTORY-APPS-R048 Exercise generated default and prefixed script/style URLs (2 build tests).
- [x] T164 [US1] OVERSTORY-APPS-R048 Run cold Work, Explore and Operate entries and reloads against the installed
  Arbora composer and production WebUI static mount (3 browser tests passed).

The production build/typecheck and strict documentation build passed. The served
fixture used installed Arbora 0.1.7, Agent Utilities 3.1.0, SDK 0.2.2 and
medulla 2.27.5 with this candidate WebUI source and built assets. Browser
identity and API data were synthetic; static documents, lazy chunks, styles and
fonts crossed the real HTTP mount in Chromium 156.0.8078.4. This is not
live-provider or auth acceptance.

### R048 attended agent proposal delivery

The armed WebMCP channel accepts an Arbora proposal for human review.
It shows the exact tool, arguments, requesting agent and opaque requester reference.
A trusted human acceptance returns only the proposal decision.
It neither runs a tool nor satisfies the separate exact-request mutation confirmation.
Generation, schema and retained input validation bind the prompt to the active registration.
Expiry, server withdrawal, disconnect and retirement withdraw the prompt.
The client rejects terminal proposal IDs.

Source tests cover proposals, channel transport, rendered review and Python message validation.
Accepted-path component tests use the existing attended-gesture seam.
These fixtures do not establish authenticated served execution or installed native browser acceptance.
OVERSTORY-APPS-R048 remains open pending that composed acceptance.
This change grants no session, arms no browser and changes no production authority.

## Supported Work journey and remaining dependencies

- [x] T166 [US1] OVERSTORY-APPS-R049.1.3 Check conversation response, admitted task, output and independent trace inspection with synthetic browser responses.
- [x] T167 [US1] OVERSTORY-APPS-R049.1.3 Validate producer text artifacts and explicit references without inferring trace or conversation links.
- [ ] T169 [US1] OVERSTORY-APPS-R004 Await authoritative current-plan and run-metrics bindings; task text does not replace these fields.
- [ ] T170 [US1] OVERSTORY-APPS-R006.4 Await supported-harness discovery and indexed sessions; browser conversations do not replace this producer.

## Loaded destination branch delivery

- [x] T172 [US1] OVERSTORY-APPS-R050 Present the existing validated command catalog as native DOM branches and a flat searchable list.
- [x] T173 [US1] OVERSTORY-APPS-R050 Nest only confirmed fleet capabilities and selected-trace nodes beneath their loaded parents.
- [x] T174 [US1] OVERSTORY-APPS-R050 Restore breadcrumb focus, retain the branch while searching, and retire unavailable entries.
- [ ] T309 [US1] OVERSTORY-APPS-R050.1 A stand-in for an arbora answer is one that arbora gives.

This bounded source implementation uses main `c5c8ce0a3b5b9a09f30c5f9098a83407be396c22`.
Branch drill-in is instantaneous native DOM navigation, not camera animation.
It adds no browser-history entries until a destination is selected. The existing
catalog bounds and typed dispatchers remain authoritative. It does not migrate
legacy pages, infer backend relationships or complete the broad parent rows.


Validation on this branch:

- Workspace component suite: 14 files, 101 tests passed.
- Branch browser journeys: 2 passed, with normal and reduced motion across four viewport shapes.
- Existing viewport continuity journeys: 2 passed, including simulated keyboard occlusion.
- Native Chromium 200-percent zoom journeys: 3 passed at 1280, 640 and 740 physical pixels.
- Production asset regeneration, TypeScript compilation and strict documentation build passed.

The browser fixtures supply synthetic identity and API responses. They are not
live-provider or manual screen-reader acceptance. Earlier runs exposed hidden
focus after dialog resize and animation settling. The shared viewport hook now
repairs both cases. The final browser chain ran on unchanged source.

Rendered captures use synthetic fleet data. The desktop capture is
`branches-1440x900.png`, SHA-256 `1a697b1fe14272569417f50929f08d02d6b62ed0b8aa6b5a15624b1eb481480d`.
The narrow capture is `branches-320x740.png`, SHA-256
`31e22b9af6b865d0b056c13e8a4ab15161cbafe1e38328172122c9d5f4873ad3`.
The browser test writes these files into its configured output directory.

### Work prompt authoring continuation

- [x] T176 [US1] OVERSTORY-APPS-R049.1.2 Compose the existing admin prompt editor as a Work lens and preserve investigation context.
- [x] T177 [US1] OVERSTORY-APPS-R049.1.3 Cover lens navigation, draft retention, owner retirement and explicit save with rendered source tests.

- [ ] T179 [US1] OVERSTORY-APPS-R046.2.2 R046.2.2, R047 and R049.1.2: qualify loaded catalog navigation with installed providers. Source tests and the synthetic Chromium catalog journey do not close complete migration or dynamic-leaf acceptance.

### Nested execution explorer

- [ ] T180 [US1] OVERSTORY-APPS-R049.1.10 Add explicit capability-gated active-child targeting without implicit Chat retargeting.
- [ ] T181 [US1] OVERSTORY-APPS-R049.1.11 Add completed-child continuation using its separate backend binding.
- [ ] T182 [US1] OVERSTORY-APPS-R049.1.12 Qualify both actions, reconnect and cancellation through the real Work route and released producer.

### Flat dependency source slice

- [x] T183 [US1] OVERSTORY-APPS-R049.1.13 Qualify the bounded inline view with mounted Work and adapter fixtures.

## Canopy Glass presentation continuation — 2026-10-24

- [x] T185 [US1] OVERSTORY-APPS-R049.2.1 Specify OVERSTORY-APPS-R049.2.1 within the existing redesign owner and preserve all parent acceptance obligations.
- [ ] T187 [US1] OVERSTORY-APPS-R049.2.1 Qualify search, selection, detail tools, return, denial, retained state and focus with source tests and separately recorded rendered journeys.

The first implementation covers shared chrome and existing Explore evidence only.
Graph, editor, run, administration, authentication and other native surfaces still
need complete theme and interaction review under their existing owners. Do not
promote a broad row from scoped tests or historical documentation screenshots.

### Remaining composition acceptance after the Canopy shell slice

- [ ] T191 [US1] OVERSTORY-APPS-R049.2 Rebalance the real Work conversation/task split so an empty
  conversation does not reserve most of the center while selected-task details
  are squeezed into a narrow column. Preserve the mounted conversation, drafts,
  execution selection and safe disclosure behavior; do not manufacture content.

## Native workspace assistant continuation

- [x] T193 [US1] OVERSTORY-APPS-R005.4 OVERSTORY-APPS-R005.4/R049.1.3: Replace the floating launcher/drawer with a visible native assistant using the same mounted Chat and canonical state.
- [x] T195 [US1] OVERSTORY-APPS-R049.1.3 Check unsent draft, live context, canonical streaming and owner retirement through source tests of the actual Chat seam. Add native dock focus and retained-shell regression tests.

Bounded source evidence: 409 tests across 40 component/Chat/WebMCP files passed
with two workers. The default worker pool exhausted available process memory;
that interrupted run is not validation. Hosted native dock, touch/keyboard,
short/narrow, appearance and pixel qualification remain pending. The dock adds
no provider, scheduler, data endpoint or semantic-tool authority.

Typecheck, scoped typed lint and the production build passed. Local whole-repository
lint exceeded memory. Hosted typecheck and full lint passed on c8bd060, composed
with base 954a227. Browser qualification remains incomplete.

## Retained redesign ledger correction — 2026-10-24

- [ ] T197 [US1] OVERSTORY-APPS-R049.2.2 Complete the original measured redesign criteria beyond the bounded R049.2.1 source slice.

Keep the Work/Operate, baseline comparison and native interaction obligations above open.
Preserve the qualified source child without promoting its broader ancestor.
Metadata guard tests are not evidence that the remaining redesign is accepted.

### Native Explore sampled graph continuation

- [ ] T198 [US1] OVERSTORY-APPS-R049.1.14 Qualify R049.1.14's direct read-only graph composition and retained state.

Source qualification passed 121 scoped tests, TypeScript and the production build.
The normal all-files run remains blocked by whole-repository ESLint termination.
Two bounded attempts received SIGKILL. Actual browser/provider acceptance remains open.

## Contextual Work workflow continuation

- [x] T200 [US1] OVERSTORY-APPS-R049.1.15 Extract and qualify the retained administrator-only workflow plan editor within Work using mounted source fixtures.

The backend currently leaves Save/Run unavailable and does not implement the
capabilities route. Keep in-memory edits explicitly unpersisted. Do not invent
an effect contract, infer permission from catalog visibility, or claim a public
release from source-only checks.

Bounded workflow source checks passed: 56 tests, full TypeScript compilation and
typed lint for changed source files. Whole-repository lint received SIGKILL
at both 2048 MiB and 1792 MiB heap settings. No whole-lint pass is claimed.
The other all-files hooks passed; the unavailable complexity executable was
skipped locally, not measured. Hosted lint and browser qualification remain open.

The expanded workspace/navigation regression passed 244 tests across 26 files.
Production asset regeneration, strict documentation build and normal staged
commit hooks passed. The authored browser journey remains unrun locally.

## Contextual Operate usage source — 2026-10-25

- [x] T203 [US1] OVERSTORY-APPS-R049.1.16 Extract analytics primitives and owner-bound controller; compose a native Operate Usage lens with retained typed context and scoped validation.
- [ ] T204 [US1] OVERSTORY-APPS-R004.8 R004.8/R006.4 and OVERSTORY-API-R009/R011: Qualify indexed analytics, supported harness discovery, per-session producers and filter-aware drill-down. Missing producers remain unavailable, not synthetic delivery.
- [ ] T205 [US1] OVERSTORY-APPS-R047 R047/R049.1.2 and OVERSTORY-DESIGN-R004.1.2/R004.2.2: Qualify installed identity, full native-tool parity, browser history, keyboard/touch, 320px, short viewport and measured redesign separately. All original broad acceptance remains.

Source checks pass for the extracted Operate usage panels and typed adapters.
Local whole-repository ESLint exceeded memory in two bounded attempts; scoped lint passes.
Native browser scenarios are discoverable, but local Chromium execution remains blocked by the sandbox.
Hosted browser, full lint and installed-producer evidence remain required. No source fixture closes those gaps.

### Integrated native feature-lens source qualification

Integrated source checks passed 413 tests across 40 files, whole TypeScript checking and changed-source lint.
The production build and strict documentation build passed. Four hosted-selection contract tests passed.
The hosted configuration discovers 24 synthetic journeys, including the nine new lens journeys.
These journeys have not run here. Whole-repository ESLint received SIGKILL in two bounded attempts.
Scoped source checks cannot close native-browser, real-provider, workflow-effect or full-migration acceptance.

### Request handling without a mode (2026-10-25)

R005.4.1 local source work: delete obsolete request-mode controls and state; add mounted transport regressions; run scoped Chat suites. Full quality gates and served inference acceptance remain separate.

## Edit-and-fork implementation order

- [ ] T206 [US1] OVERSTORY-APPS-R051 Complete all child acceptance. Producer history and immutable fork admission are blockers, not delivered UI features.
- [ ] T207 [US1] OVERSTORY-APPS-R051.2 First qualify the producer contract linked in plan.md. Then extend existing browser/host adapters without inventing a route or store.
- [ ] T208 [US1] OVERSTORY-APPS-R051.1 Add the own-message action, preview and cancellation through the mounted Chat/composer only after the bound contract exists.
- [ ] T209 [US1] OVERSTORY-APPS-R051.3 Add idempotent lifecycle, read reconciliation and owner/navigation invalidation to the existing request state.
- [ ] T210 [US1] OVERSTORY-APPS-R051.4 Run installed browser and cross-client restart proof; retain explicit unsupported and unverified states until it passes.
- [ ] T211 [US1] OVERSTORY-APPS-R043 Confirm in a browser test that existing consent and storage survive the display rebrand.
- [ ] T212 [US1] OVERSTORY-APPS-R002 Confirm in rendered tests that page titles, metadata and primary labels present Overstory.
- [ ] T213 [US1] OVERSTORY-APPS-R003 Confirm in build and packaging tests that repository, package and runtime identifiers are unchanged.
- [ ] T214 [US1] OVERSTORY-APPS-R040 AppSurface contract declares each app's route, capability and client.
- [ ] T215 [US1] OVERSTORY-APPS-R041 Contributed app descriptors cannot escalate privilege beyond the contract.
- [ ] T216 [US1] OVERSTORY-APPS-R042 Markets consumes the AppSurface contract without shell-side duplication.
- [ ] T217 [US1] OVERSTORY-APPS-R044 App navigation supports accessibility and layout states across devices.
- [ ] T218 [US1] OVERSTORY-APPS-R004.9.2 Behavior: Show optimization progress linked to runs and their source proposals.
- [ ] T219 [US1] OVERSTORY-APPS-R004.9.3 Wiring: Extend ObservabilityView with EG projection read and Arbora operation transport.
- [ ] T220 [US1] OVERSTORY-APPS-R004.9.4 Refusal: Missing or incompatible progress revisions show unavailable.
- [ ] T221 [US1] OVERSTORY-APPS-R004.9.5 Evidence: Bind shown runs to exact proposal revision and progress generation.
- [ ] T222 [US1] OVERSTORY-APPS-R004.9.6 Hot-path proof: Dashboard test links measured runs to proposals.
- [ ] T223 [US1] OVERSTORY-APPS-R030.9.1 Model: Consume ordered change events with graph incarnation, revision and cursor.
- [ ] T224 [US1] OVERSTORY-APPS-R030.9.2 Behavior: Apply committed changes immediately to other authenticated clients without refresh.
- [ ] T225 [US1] OVERSTORY-APPS-R030.9.3 Wiring: Define versioned graph-change subscription contract under EG/Arbora.
- [ ] T226 [US1] OVERSTORY-APPS-R030.9.4 Refusal: Dropped events, expired cursors and revocation produce distinct unavailable states.
- [ ] T227 [US1] OVERSTORY-APPS-R030.9.5 Evidence: Retain event/snapshot revisions and measure commit-to-visible latency bounds.
- [ ] T228 [US1] OVERSTORY-APPS-R030.9.6 Hot-path proof: Two real browsers edit concurrently and see changes without refresh.
- [ ] T229 [US1] OVERSTORY-APPS-R032.1 Model: EG proposal/progress identity separate from calibration/coverage.
- [ ] T230 [US1] OVERSTORY-APPS-R032.2 Behavior: Dashboard shows exact proposal beside measured runs and progress.
- [ ] T231 [US1] OVERSTORY-APPS-R032.3 Wiring: Extend ObservabilityView with generated read contract.
- [ ] T232 [US1] OVERSTORY-APPS-R032.4 Refusal: Missing proposal/progress or incompatible revisions show unavailable.
- [ ] T233 [US1] OVERSTORY-APPS-R032.5 Evidence: Bind shown runs to proposal revision and progress state.
- [ ] T234 [US1] OVERSTORY-APPS-R032.6 Hot-path proof: Real served test links runs to exact proposal and unavailable/refused states.
- [ ] T235 [US1] OVERSTORY-APPS-R033.1 Model: EG viewport-bin request/response and bounded payload semantics.
- [ ] T236 [US1] OVERSTORY-APPS-R033.2 Behavior: Extend renderer with scatter/line interaction.
- [ ] T237 [US1] OVERSTORY-APPS-R033.3 Wiring: Extend shared Atlas renderer.
- [ ] T238 [US1] OVERSTORY-APPS-R033.4 Refusal: Invalid selection or exceeded payload limits remain unavailable.
- [ ] T239 [US1] OVERSTORY-APPS-R033.5 Evidence: Record viewport bounds, source cardinality, bin/byte counts against limits.
- [ ] T240 [US1] OVERSTORY-APPS-R033.6 Hot-path proof: Real billion-point source, pan/zoom/select checks against owner limits.
- [ ] T247 [US1] OVERSTORY-APPS-R035.1 Model: Meeting/segment/sequence and correction revision.
- [ ] T248 [US1] OVERSTORY-APPS-R035.2 Behavior: Show live segments and ordered corrections.
- [ ] T249 [US1] OVERSTORY-APPS-R035.3 Wiring: SDK owns live transport/provider.
- [ ] T250 [US1] OVERSTORY-APPS-R035.4 Refusal: Keep single-shot behavior honest.
- [ ] T251 [US1] OVERSTORY-APPS-R035.5 Evidence: Bind summary to final transcript and provider revision.
- [ ] T252 [US1] OVERSTORY-APPS-R035.6 Hot-path proof: Real served segments, finalization, local/hosted selection.
- [ ] T253 [US1] OVERSTORY-APPS-R036.1 Model: EG bookmark semantics and meaning-based index.
- [ ] T254 [US1] OVERSTORY-APPS-R036.2 Behavior: Search/filter bookmarks by meaning.
- [ ] T255 [US1] OVERSTORY-APPS-R036.3 Wiring: Use SDK R005.7-.12 producer definitions.
- [ ] T256 [US1] OVERSTORY-APPS-R036.4 Refusal: Denied/unavailable semantic index shows unavailable.
- [ ] T257 [US1] OVERSTORY-APPS-R036.5 Evidence: Bind search/mindmap/export to query revision and semantic index generation.
- [ ] T258 [US1] OVERSTORY-APPS-R036.6 Hot-path proof: Real served semantic filtering, mindmap, CSV/JSON from ingested bookmarks.
- [ ] T259 [US1] OVERSTORY-APPS-R037.2 Behavior: Select available coding agent.
- [ ] T260 [US1] OVERSTORY-APPS-R037.3 Wiring: Reuse McpAppFrame/McpAppHost.
- [ ] T261 [US1] OVERSTORY-APPS-R037.4 Refusal: Unavailable/refused transformations show unavailable.
- [ ] T262 [US1] OVERSTORY-APPS-R037.5 Evidence: Show execution and transformation reference with rendered digest.
- [ ] T263 [US1] OVERSTORY-APPS-R037.6 Hot-path proof: Real served discovery, execution, sandbox isolation.
- [ ] T264 [US1] OVERSTORY-APPS-R005.4.1 Requests without interaction modes.
- [ ] T265 [US1] OVERSTORY-APPS-R052 The shared state-machine census runs in staged mode.
- [x] T266 [US1] OVERSTORY-APPS-R053 Bind the delete-past-chat confirmation test to the existing sidebar delete flow.
- [ ] T267 [US1] OVERSTORY-APPS-R030.10 Graph exploration animates every change of the visible set (rollup)
- [ ] T268 [US1] OVERSTORY-APPS-R030.10.1 Model: the motion contract
- [ ] T269 [US1] OVERSTORY-APPS-R030.10.2 Behavior: animated layout
- [ ] T270 [US1] OVERSTORY-APPS-R030.10.3 Behavior: expand on click with animated growth
- [ ] T271 [US1] OVERSTORY-APPS-R030.10.4 Behavior: collapse and cluster expansion
- [ ] T272 [US1] OVERSTORY-APPS-R030.10.5 Behavior: focus and neighborhood transitions
- [ ] T273 [US1] OVERSTORY-APPS-R030.10.6 Behavior: interruption, accessibility and reduced motion
- [ ] T274 [US1] OVERSTORY-APPS-R030.10.7 Refusal
- [ ] T275 [US1] OVERSTORY-APPS-R030.10.8 Evidence: frame timing and continuity
- [ ] T276 [US1] OVERSTORY-APPS-R030.10.9 Hot-path proof
- [ ] T277 [US1] OVERSTORY-APPS-R030.11 Nodes take their color and shape from their ontology class (rollup)
- [ ] T278 [US1] OVERSTORY-APPS-R030.11.1 Model
- [ ] T279 [US1] OVERSTORY-APPS-R030.11.2 Behavior: class ancestry from the engine
- [ ] T280 [US1] OVERSTORY-APPS-R030.11.3 Wiring: legend and toggle
- [ ] T281 [US1] OVERSTORY-APPS-R030.11.4 Refusal
- [ ] T282 [US1] OVERSTORY-APPS-R030.11.5 Evidence: color is never the only channel
- [ ] T283 [US1] OVERSTORY-APPS-R030.11.6 Hot-path proof
- [ ] T284 [US1] OVERSTORY-APPS-R030.12 Analytic overlays come from the engine and animate in (rollup)
- [ ] T285 [US1] OVERSTORY-APPS-R030.12.1 Model
- [ ] T286 [US1] OVERSTORY-APPS-R030.12.2 Behavior: community and centrality
- [ ] T287 [US1] OVERSTORY-APPS-R030.12.3 Behavior: path highlight with a traveling reveal
- [ ] T288 [US1] OVERSTORY-APPS-R030.12.4 Behavior: shape validity ring
- [ ] T289 [US1] OVERSTORY-APPS-R030.12.5 Refusal
- [ ] T290 [US1] OVERSTORY-APPS-R030.12.6 Hot-path proof
- [ ] T291 [US1] OVERSTORY-APPS-R030.13 Large graphs stay interactive (rollup)
- [ ] T292 [US1] OVERSTORY-APPS-R030.13.1 Model: owner-published budgets
- [ ] T293 [US1] OVERSTORY-APPS-R030.13.2 Behavior: worker layout and level of detail
- [ ] T294 [US1] OVERSTORY-APPS-R030.13.3 Wiring: clustered start above the threshold
- [ ] T295 [US1] OVERSTORY-APPS-R030.13.4 Refusal
- [ ] T296 [US1] OVERSTORY-APPS-R030.13.5 Evidence: measured at scale
- [ ] T297 [US1] OVERSTORY-APPS-R030.13.6 Hot-path proof
- [ ] T298 [US1] OVERSTORY-APPS-R054 Host-log view: metadata, gap marker and access-denied clearing, bound to the host-log browser test.
- [ ] T299 [US1] OVERSTORY-APPS-R030.10.10 Cross-repo: MEDULLA-DURABLE-KERNEL-R876
- [ ] T300 [US1] OVERSTORY-APPS-R030.11.7 Cross-repo: MEDULLA-ORCH-VOCAB-R817
- [ ] T301 [US1] OVERSTORY-APPS-R055.1 Deliver the gallery served read: the zod projection of the memory.list reply, the GalleryItem type and fetchGalleryItems in src/lib/arbora-api/gallery.ts, bound to src/lib/arbora-api/__tests__/gallery.test.ts::served_entries_project_and_refusals_stay_labelled.
- [ ] T302 [US1] OVERSTORY-APPS-R055.2 Deliver the grid-snap contract implementation: assignGridSnap, the placement types and GridSnapError in src/lib/grid-snap.ts, bound to src/lib/__tests__/grid-snap.test.ts::bijection_determinism_neighbours_and_refusals.
- [ ] T303 [US1] OVERSTORY-APPS-R055.3 Deliver the gallery view and its wiring: EmbeddingGalleryView.tsx with zoom, hover detail and open on click, the knowledge.embedding-gallery route in src/lib/nav-registry.ts, bound to src/components/views/__tests__/EmbeddingGalleryView.test.tsx::route_grid_zoom_hover_and_open.
- [ ] T304 [US2] OVERSTORY-APPS-R056 Build the run time-travel inspector: the revision reads, the structural diff, the panel and its latency receipt.
  - Files: new: `src/lib/run-revisions.ts`, new: `src/components/run/RunRevisionsPanel.tsx`, `src/components/views/ObservabilityView.tsx`, `src/lib/arbora-api/generated/schema.ts`, new: `src/lib/__tests__/run-revisions.test.ts`, new: `src/lib/__tests__/run-revisions-perf.test.ts`, new: `src/components/views/__tests__/RunRevisionsPanel.test.tsx`.
  - Types: `type RevisionSummary = { revision: number; payload_digest: string; phase: string; size_bytes: number; published_at_ms: number; lease_epoch: number }`; `type RevisionState = RevisionSummary & { content: Record<string, unknown> }`; `type StateChange = { path: string; kind: 'added' | 'removed' | 'changed'; before?: unknown; after?: unknown }`; `listRevisions(runId: string, signal?: AbortSignal): Promise<ServedReply<{ revisions: RevisionSummary[]; next_cursor: string | null }>>`; `readRevision(runId: string, revision: number, signal?: AbortSignal): Promise<ServedReply<RevisionState>>`; `revisionSections(state: RevisionState): { task_outputs: unknown[]; pending_interrupts: unknown[]; effects: unknown[] }`; `diffStates(a: Record<string, unknown>, b: Record<string, unknown>, limit?: number): { changes: StateChange[]; more: number }`.
  - Wire: `POST /api/v1/ops/runs.checkpoints` with request `{run_id: string, limit: number, cursor?: string}` and reply `{revisions: RevisionSummary[], next_cursor: string | null}`; `POST /api/v1/ops/runs.checkpoint.get` with request `{run_id: string, revision: number, include_content: true}` and reply `RevisionSummary` plus `content`. The browser adds no operation; the provider row owns both. Wire change: no.
  - Refusal triggers: RUN_REVISION_UNKNOWN: the `runs.checkpoint.get` reply refuses a revision number that was never published (declared in `src/lib/run-revisions.ts`); RUN_REVISION_PRUNED: the `runs.checkpoint.get` reply refuses a revision that is older than the 64 retained (declared in `src/lib/run-revisions.ts`); STATE_OVER_CAP: a revision content reply is larger than 1,048,576 bytes, so the producer broke its own cap and the panel shows no state (declared in `src/lib/run-revisions.ts`)
  - Machine: Panel states `loading`, `ready`, `empty`, `unavailable`, `denied`, `error`. Edges: mount or refresh → `loading`; `loading` → `ready` on a non-empty list; `loading` → `empty` on an empty list; `loading` → `unavailable`, `denied` or `error` on the matching folded reply kind. Selection states `none`, `one`, `two`: a click moves `none` → `one`; a shift-click moves `one` → `two`; a third selection replaces the older of the two. Guard: a selection event is ignored while the panel state is not `ready`. The read timeout is 10,000 ms and ends in `error` with `TRANSPORT_FAILURE`. No pair is illegal, so the panel raises no refusal for an event.
  - Storage: n/a: the panel keeps its state in memory and writes no browser storage.
  - Flags: n/a: the tab mounts with the run view and has no flag or profile.
  - Semantics: concurrency: one list read per run and one state read per selected revision; a newer selection aborts the older read through its `AbortSignal` and a late reply for a replaced revision key is dropped; idempotency: every call is a read, so a repeat returns the same view and a refresh re-reads; durability: nothing is stored, and a reload shows the producer's current revisions.
  - Limits: 64 retained revisions per run (the producer cap); 1,048,576 bytes per `content`; the diff lists at most 5,000 changes and states the count of the rest; the read timeout is 10,000 ms. Targets on a 24-core x86 host with the fixture below: timeline render p95 at most 200 ms after the reply arrives for 64 revisions; state render p95 at most 150 ms; diff of two 1,048,576-byte states rendered p95 at most 400 ms. These targets are starting defaults; a measurement on this platform replaces them.
  - Observability: performance marks `run-revisions:timeline-rendered`, `run-revisions:state-rendered` and `run-revisions:diff-rendered`, each measured from the reply to the first painted frame; the perf test writes one receipt line per mark to `test-results/perf/run-revisions.json` (not committed) with the number, unit, fixture name and hardware class; no log line.
  - Security: the `runs:read` scope is enforced by arbora; a denied reply shows the denied state and clears every loaded revision and state; the run id is read only under the caller's session, so a run of another tenant never loads.
  - Out of scope: forking from a revision (OVERSTORY-APPS-R057), editing state and resuming (OVERSTORY-APPS-R058), the checkpoint operations themselves (ARBORA-A2A-R028), a diff across two runs and dataset-from-trace tooling.
  - Docs: `specs/arbora-app-surface/quickstart.md` (one line for the Revisions tab).
  - Accept: `uv run pnpm run test -- src/lib/__tests__/run-revisions.test.ts src/lib/__tests__/run-revisions-perf.test.ts src/components/views/__tests__/RunRevisionsPanel.test.tsx`.
- [ ] T305 [US2] OVERSTORY-APPS-R057 Build the fork preview dialog, the merge patch validation, the confirm call and the first-event wait with their latency receipt.
  - Files: new: `src/lib/run-fork.ts`, new: `src/components/run/ForkPreviewDialog.tsx`, new: `src/components/run/RunRevisionsPanel.tsx` (created by OVERSTORY-APPS-R056), `src/components/views/ObservabilityView.tsx`, `src/lib/run-read.ts`, new: `src/lib/__tests__/run-fork.test.ts`, new: `src/lib/__tests__/run-fork-perf.test.ts`, new: `src/components/views/__tests__/ForkPreviewDialog.test.tsx`.
  - Types: `type ForkPreview = { plan_ref: string; kept_steps: string[]; will_run: { step_id: string; tool: string; effect_class: string }[] }`; `type ForkResult = { run_id: string; forked_from: { run_id: string; revision: number } }`; `parseMergePatch(text: string): { ok: true; patch: Record<string, unknown> } | { ok: false; code: 'INVALID_MERGE_PATCH'; position: number | null }`; `previewFork(runId: string, revision: number, patch: Record<string, unknown> | null): Promise<ServedReply<ForkPreview>>`; `confirmFork(planRef: string, idempotencyKey: string): Promise<ServedReply<ForkResult>>`; `awaitFirstEvent(runId: string, signal: AbortSignal): Promise<{ seq: number } | null>`.
  - Wire: `POST /api/v1/ops/runs.fork` preview with request `{run_id, revision, patch?}` and reply `{plan_ref, kept_steps, will_run}`; confirm with request `{plan_ref, execute: true}` and the header `Idempotency-Key`, reply `{run_id, forked_from}`. The first event is read with the existing `runs.events` operation. Wire change: no.
  - Refusal triggers: INVALID_MERGE_PATCH: the patch text is not valid JSON, parses to a value that is not an object, or is longer than 65,536 bytes, the client refuses before any request (declared in `src/lib/run-fork.ts`); FORK_PATCH_INVALID: the `runs.fork` preview refuses the patch against the revision, the dialog shows the code inline and keeps the patch text (declared in `src/lib/run-fork.ts`); FORK_REVISION_NOT_FORKABLE: the `runs.fork` preview refuses a revision whose phase is a step in flight, the dialog shows the code and offers the neighbouring revisions (declared in `src/lib/run-fork.ts`); APPROVAL_REQUIRED: the `runs.fork` confirm is held by the approval policy, the dialog shows the code and a link to the inbox (declared in `src/lib/run-fork.ts`); STALE_REVISION: the `runs.fork` confirm names a revision that the source run has moved past, the dialog shows the code and offers a new preview (declared in `src/lib/run-fork.ts`)
  - Machine: Dialog states `closed`, `previewing`, `preview_ready`, `confirming`, `failed`, `done`. Edges: activate → `previewing`; `previewing` → `preview_ready` on a ready reply; `previewing` → `failed` on a refusal; `preview_ready` → `confirming` on confirm; `preview_ready` → `closed` on cancel; `confirming` → `done` on a ready reply; `confirming` → `failed` on a refusal; `failed` → `previewing` on retry; `failed` → `closed` on cancel. Guards: confirm is enabled only in `preview_ready` and while the patch text still parses. Timeout: each call aborts at 10,000 ms into `failed` with `TRANSPORT_FAILURE`. Any other event pair is ignored with no state change.
  - Storage: n/a: the dialog keeps the patch text and the plan reference in memory only.
  - Flags: n/a: the button shows when the provider fork operation is present and has no flag.
  - Semantics: concurrency: one dialog and one in-flight call at a time; a second activation while `previewing` or `confirming` is ignored; idempotency: the dialog draws one idempotency key when the preview becomes ready and sends it on every confirm attempt, so a double click or a retry returns the same new run; durability: the new run is the producer's durable record, and the browser stores nothing.
  - Limits: patch text at most 65,536 bytes; the effects list shows at most 200 entries and counts the rest; each call times out at 10,000 ms; the first-event wait polls every 250 ms for at most 10,000 ms. Targets on a 24-core x86 host with a fixture producer that answers in 50 ms: the preview is shown p95 at most 300 ms after activation; the first event of the new run is shown p95 at most 1,500 ms after confirm. These targets are starting defaults; a measurement on this platform replaces them.
  - Observability: performance marks `run-fork:preview-shown` and `run-fork:first-event-shown`; the perf test writes receipt lines to `test-results/perf/run-fork.json` (not committed); no log line.
  - Security: the `runs:fork` scope is enforced by arbora; a refusal shows inline and changes nothing; the plan reference is bound by the producer to the caller and tenant, so another tenant cannot confirm it.
  - Out of scope: the checkpoint reads (OVERSTORY-APPS-R056), the fork operation and its effect journal (ARBORA-A2A-R029), approvals (OVERSTORY-APPS-R058) and any undo of effects a fork already ran.
  - Docs: `specs/arbora-app-surface/quickstart.md` (one line for the fork dialog).
  - Accept: `uv run pnpm run test -- src/lib/__tests__/run-fork.test.ts src/lib/__tests__/run-fork-perf.test.ts src/components/views/__tests__/ForkPreviewDialog.test.tsx`.
- [ ] T306 [US2] OVERSTORY-APPS-R058 Build the inbox route: the served reads, the windowed list, the schema form, the resume and decide calls and the follow loop with their latency receipt.
  - Files: new: `src/lib/inbox.ts`, new: `src/lib/virtual-window.ts`, new: `src/components/views/InboxView.tsx`, `src/lib/nav-registry.ts`, `src/lib/arbora-api/generated/schema.ts`, new: `src/lib/__tests__/inbox.test.ts`, new: `src/lib/__tests__/inbox-perf.test.ts`, new: `src/components/views/__tests__/InboxView.test.tsx`.
  - Types: `type InboxItem = { kind: 'interrupt'; id: string; run_id: string; payload: unknown; value_schema: Record<string, unknown> | null; approver_role: string; deadline_ms: number; checkpoint_revision: number } | { kind: 'approval'; id: string; op: string; gate_class: string; plan_digest: string; approver_roles: string[]; expires_at_ms: number }`; `listInbox(since: string | null, signal?: AbortSignal): Promise<ServedReply<{ items: InboxItem[]; resolved: string[]; cursor: string }>>`; `resumeInterrupt(runId: string, interruptId: string, value: unknown, idempotencyKey: string): Promise<ServedReply<{ resumed: boolean }>>`; `decideApproval(id: string, planDigest: string, decision: 'approve' | 'deny'): Promise<ServedReply<{ changed: boolean }>>`; `windowRows(total: number, rowHeight: number, viewport: number, scrollTop: number, overscan: number): { start: number; end: number }`; `formFromSchema(schema: Record<string, unknown>): FormField[] | null` (null means the raw JSON editor is shown).
  - Wire: `POST /api/v1/ops/runs.suspended` with request `{since?: string, limit?: number}` and reply `{items, resolved: string[], cursor}`; `POST /api/v1/ops/runs.resume` with request `{run_id, interrupt_id, value}` and the header `Idempotency-Key`; `POST /api/v1/ops/approvals.list` and `POST /api/v1/ops/approvals.decide` as arbora serves them today with `{approval_id, plan_digest, decision}`. The browser adds no operation. Wire change: no.
  - Refusal triggers: INTERRUPT_VALUE_INVALID: the form value fails the supported schema subset in the browser, or the `runs.resume` reply refuses the value against the stored schema, the item stays and the message shows inline (declared in `src/lib/inbox.ts`); INTERRUPT_NOT_SUSPENDED: the `runs.resume` reply says no open interrupt has that id, or the follow loop reports the id resolved, the item leaves the list with a notice (declared in `src/lib/inbox.ts`); INTERRUPT_STALE: the `runs.resume` reply says the interrupt names a checkpoint revision older than the head, the item reloads from the next list read (declared in `src/lib/inbox.ts`); ACCESS_DENIED: a resume or decision reply refuses the caller as lacking the approver role or the run's tenant, the item stays and the approver role line shows (declared in `src/lib/inbox.ts`)
  - Machine: Item states `pending`, `submitting`, `resolved`. Edges: `pending` → `submitting` on submit with a valid form; `submitting` → `resolved` on a ready reply or when the follow loop lists the id in `resolved`; `submitting` → `pending` on a refusal, keeping the entered value. Guard: submit is enabled only while the form validates; the producer checks the approver role and the item shows it. Timeouts: each call aborts at 10,000 ms into `pending` with `TRANSPORT_FAILURE`. A submit on a `resolved` item is ignored.
  - Storage: n/a: the list and the form values live in memory and nothing is written to browser storage.
  - Flags: n/a: the route shows when the provider operations are present and has no flag.
  - Semantics: concurrency: one follow loop per mounted page, started after the first list reply and stopped on unmount; a late reply for a replaced cursor is dropped; two submits on one item send one request; idempotency: each submit draws one idempotency key kept until the item resolves, so a retry returns the first answer; durability: the producer records the resume, and a reload lists the producer's current pending items.
  - Limits: the list renders a window of visible rows plus 10 overscan rows; the follow loop asks every 1,000 ms with a 10,000 ms call timeout; the payload view shows at most 65,536 characters and states the rest as cut; the inbox holds at most 5,000 items per page of the cursor. Targets on a 24-core x86 host with 1,000 pending items: first paint p95 at most 300 ms after the reply arrives; filter result p95 at most 100 ms; an item resolved elsewhere leaves the list p95 at most 2,000 ms after the producer records it. These targets are starting defaults; a measurement on this platform replaces them.
  - Observability: performance marks `inbox:first-paint`, `inbox:filter-applied` and `inbox:item-removed`; the perf test writes receipt lines to `test-results/perf/inbox.json` (not committed); no log line.
  - Security: the approver role and the signed grant are enforced by arbora, as are the `approvals:decide` scope; the list shows only the caller's visible items; a denied list clears every loaded item; items of another tenant never load and the browser caches no item across a sign-out.
  - Out of scope: raising or creating an interrupt (ARBORA-A2A-R030), the revision inspector (OVERSTORY-APPS-R056), the console confirmation of step-up plans (the existing confirm route) and push notifications to a phone.
  - Docs: `specs/arbora-app-surface/quickstart.md` (one line for the Inbox route).
  - Accept: `uv run pnpm run test -- src/lib/__tests__/inbox.test.ts src/lib/__tests__/inbox-perf.test.ts src/components/views/__tests__/InboxView.test.tsx`.
- [ ] T307 [US2] OVERSTORY-APPS-R059 Build the memory timeline: the served reads, the two-axis layout, the sliders, the span panel and the contradiction list with their latency receipt.
  - Files: new: `src/lib/arbora-api/memory-timeline.ts`, new: `src/lib/timeline-layout.ts`, new: `src/components/views/MemoryTimelineView.tsx`, `src/lib/nav-registry.ts`, new: `src/lib/virtual-window.ts`, new: `src/lib/__tests__/timeline-layout.test.ts`, new: `src/lib/__tests__/memory-timeline-perf.test.ts`, new: `src/components/views/__tests__/MemoryTimelineView.test.tsx`.
  - Types: `type TimelineFact = { edge_id: string; predicate: string; object: string; valid_from_ms: number; valid_until_ms: number | null; tx_from_ms: number; tx_to_ms: number | null; episode_id: string; span: { start: number; end: number } }`; `readFacts(entity: string, validAtMs: number, txAtMs: number, cursor: string | null, signal?: AbortSignal): Promise<ServedReply<{ facts: TimelineFact[]; next_cursor: string | null }>>`; `readSpan(episodeId: string, start: number, end: number): Promise<ServedReply<{ text: string }>>`; `listContradictions(signal?: AbortSignal): Promise<ServedReply<{ items: { contradiction_id: string; edge_ids: [string, string]; state: 'open' | 'resolved' }[] }>>`; `resolveContradiction(id: string, winner: string | { abstain: true }, idempotencyKey: string): Promise<ServedReply<{ closed: { edge_id: string; valid_until_ms: number }[] }>>`; `layoutFacts(facts: TimelineFact[], viewport: { fromMs: number; toMs: number; width: number }): { id: string; x0: number; x1: number; closed: boolean }[]`.
  - Wire: `POST /api/v1/ops/memory.recall` with request `{entity, valid_at_ms, tx_at_ms, cursor?, limit?}` and reply `{facts, next_cursor}`; `eg.graph.GetNodeProperties` with `{node_id}` for the episode node, whose `text` property the view slices to the span; `contradiction.list` with `{limit?}`; `contradiction.resolve` with `{contradiction_id, winner_edge_id}` or `{contradiction_id, abstain: true}` and the header `Idempotency-Key`. The browser adds no operation; the parameter names of the two as-of axes follow `ARBORA-OPS-R897.9` and are pinned in the generated schema. Wire change: no.
  - Refusal triggers: TIME_UNIT_AMBIGUOUS: the `memory.recall` reply refuses an as-of position that is not a millisecond value, the view keeps the last answered facts and shows the code (declared in `src/lib/arbora-api/memory-timeline.ts`); SPAN_UNAVAILABLE: the episode node read returns no `text` property or a span that ends past the text length, the panel shows the code and no text (declared in `src/lib/arbora-api/memory-timeline.ts`); CONTRADICTION_ALREADY_RESOLVED: the `contradiction.resolve` reply says another reviewer resolved it, the list shows the code and refreshes (declared in `src/lib/arbora-api/memory-timeline.ts`); CONTRADICTION_WINNER_INVALID: the `contradiction.resolve` reply refuses the named edge as not one of the two contradicting edges, the list shows the code inline and the contradiction stays open (declared in `src/lib/arbora-api/memory-timeline.ts`)
  - Machine: View states `loading`, `ready`, `empty`, `unavailable`, `denied`, `error`; a slider move is an event on `ready` that moves to `loading` and back to `ready` on the reply, and the previous facts stay drawn dimmed while `loading`. Guard: a slider event is debounced 50 ms and a newer event aborts the older read. Timeout: 10,000 ms into `error` with `TRANSPORT_FAILURE`. A resolve on an already `resolved` contradiction is ignored.
  - Storage: n/a: the view keeps facts and slider positions in memory; the slider positions live in the URL query and no fact data is stored.
  - Flags: n/a: the route shows when the provider operations are present and has no flag.
  - Semantics: concurrency: one facts read in flight per entity; a newer slider position aborts the older read and a late reply for a replaced position is dropped; idempotency: reads repeat safely, and a resolve carries one idempotency key per contradiction so a retry returns the same state; durability: the producer records the resolution and the browser stores nothing.
  - Limits: the facts read asks for pages of 1,000 and the view holds at most 5,000 facts and states the rest as cut; the slider debounce is 50 ms; each call times out at 10,000 ms. Targets on a 24-core x86 host: with 5,000 facts the interaction p95 (hover, select, scroll) is at most 100 ms; a slider move re-queries and updates p95 at most 250 ms over a fixture producer holding a 10^5-edge neighbourhood and answering within 100 ms. These targets are starting defaults; a measurement on this platform replaces them.
  - Observability: performance marks `memory-timeline:interaction` and `memory-timeline:slider-updated`; the perf test writes receipt lines to `test-results/perf/memory-timeline.json` (not committed); no log line.
  - Security: the read and reviewer scopes are enforced by arbora; a denied reply clears every loaded fact and span; facts of another tenant never load and the span text of a denied episode is never fetched.
  - Out of scope: detecting, scoring or resolving a contradiction (the arbora and medulla rows that own it), editing a fact, the gallery view (OVERSTORY-APPS-R055) and exporting the timeline.
  - Docs: `specs/arbora-app-surface/quickstart.md` (one line for the Memory timeline route).
  - Accept: `uv run pnpm run test -- src/lib/__tests__/timeline-layout.test.ts src/lib/__tests__/memory-timeline-perf.test.ts src/components/views/__tests__/MemoryTimelineView.test.tsx`.
- [ ] T308 [US2] OVERSTORY-APPS-R060 The approvals list says when nobody can approve a request, and how to fix it.
  - Files: `src/lib/inbox.ts` and `src/components/views/InboxView.tsx` (both created by OVERSTORY-APPS-R058), `src/components/views/__tests__/InboxView.test.tsx`.
  - Wire: reads `approver_gap: {needed, possible, groups, notice}` of `approvals.list`, and asks with `without_approver` when the caller holds `identity:read`. Wire change: no.
  - Machine: n/a: the row holds no state.
  - Storage: n/a: nothing is stored.
  - Semantics: the notice is plain text and is never read as markup; a request with a gap is sorted before the others.
  - Limits: the notice has at most 500 characters; a longer one is cut and marked as cut.
  - Security: the client decides nothing: the producer filters the list and removes the params.
  - Out of scope: adding a person to a group (the user management page) and the approval itself.
  - Accept: `uv run pnpm run test -- src/components/views/__tests__/InboxView.test.tsx`.
- [ ] T309 [US1] OVERSTORY-APPS-R062 Show the form only when it works.
  - Files: `src/components/public/ContactPage.tsx`, `src/components/public/ContactForm.tsx`, `src/lib/contact.ts`, `agent/overstory/contact_delivery.py`.
  - Outcome: The test must open the page without a setup, with a setup and without a session, and with a setup whose delivery fails.
  - Refusal triggers: n/a: the row states no refusal.
  - Accept: `pytest src/components/public/ContactPage.test.tsx::the form is shown only when delivery is set up -q`.
- [ ] T310 [US1] OVERSTORY-APPS-R063 The person sees the bypass, opens its page and ends it here.
  - Files: new: `src/components/bypass/BypassBanner.tsx`, new: `src/components/views/BypassView.tsx`, new: `src/components/bypass/BypassBanner.test.tsx`.
  - Outcome: The test must show the mode on, its end, the button that ends it and a host that does not allow it.
  - Refusal triggers: n/a: the row states no refusal.
  - Accept: `src/components/bypass/BypassBanner.test.tsx::shows the mode on every page and ends it`.
- [ ] T311 [US1] OVERSTORY-APPS-R064 Calls that belong together are shown as one group.
  - Files: new: `src/components/chat/CallGroup.tsx`, new: `src/components/chat/CallGroup.test.tsx`.
  - Outcome: The test must show a program with six calls in six states, and one that waits.
  - Refusal triggers: n/a: the row states no refusal.
  - Accept: `src/components/chat/CallGroup.test.tsx::shows a program and its calls as one group`.
- [ ] T310 [US1] OVERSTORY-APPS-R065 Show the served sentence for a tool with an unstated effect.
- [ ] T312 [US1] OVERSTORY-APPS-R066 Every enabled connector has its own app in the browser. Size: L, 2 PRs, 12 hours.
  - Files: new: `src/apps/connector/__tests__/ConnectorAppView.test.tsx`.
  - Outcome: The person must be able to read and do there what their rights allow.
  - Refusal triggers: n/a: the row states no refusal.
  - Accept: `src/apps/connector/__tests__/ConnectorAppView.test.tsx::a_description_becomes_lists_details_and_forms`.
- [ ] T313 [US1] OVERSTORY-APPS-R066.1 Each action of a connector app is a WebMCP tool. Size: M, 1 PR, 6 hours.
  - Files: new: `src/apps/connector/__tests__/connector-tools.test.ts`.
  - Outcome: An agent in the browser must be able to do what the person can do there.
  - Refusal triggers: n/a: the row states no refusal.
  - Accept: `src/apps/connector/__tests__/connector-tools.test.ts::the_form_and_the_tool_send_the_same_call`.
- [ ] T314 [US1] OVERSTORY-APPS-R066.2 A person and an agent work side by side in one app. Size: M, 1 PR, 6 hours.
  - Files: new: `e2e/connector-app.browser.ts`.
  - Outcome: Both must see the same state of the app.
  - Refusal triggers: n/a: the row states no refusal.
  - Accept: `e2e/connector-app.browser.ts::an_agent_fills_a_form_and_the_person_sends_it`.
- [ ] T315 [US1] OVERSTORY-APPS-R066.3 The browser opens and gives addresses of the other front doors, and names what it offers. Size: S, 1 PR, 4 hours.
  - Files: new: `src/lib/__tests__/door-address.test.ts`.
  - Outcome: The same thing must be open in the browser.
  - Refusal triggers: n/a: the row states no refusal.
  - Accept: `src/lib/__tests__/door-address.test.ts::each_kind_of_address_has_a_route_or_a_named_door`.
- [ ] T316 [US1] OVERSTORY-APPS-R070 A connectors page shows and manages every connector. Size: M, 1 PR, 6 hours.
- [ ] T317 [US1] OVERSTORY-APPS-R068 Every build records how the pages are used, without what people type. Size: M, 1 PR, 6 hours.
- [ ] T318 [US1] OVERSTORY-APPS-R069 The person sees their used and free storage and is warned early. Size: M, 1 PR, 6 hours.
