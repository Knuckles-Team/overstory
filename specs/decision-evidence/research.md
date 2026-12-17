# OVERSTORY-DECIDE — Research

## Grounding

- Calibration tab: `src/components/decisions/DecisionCalibrationTab.tsx:182` mounts the receipts and the timeline for `OVERSTORY-DECIDE-R001`.
- Receipt card: `src/components/decisions/DecisionEvaluationReceipts.tsx:21` labels each field for `OVERSTORY-DECIDE-R005` and withholds claims for `OVERSTORY-DECIDE-R006`.
- Explorer: `src/components/decisions/DecisionExplorerTab.tsx:107` lists decisions for `OVERSTORY-DECIDE-R002`.
- Detail panel: `src/components/decisions/DecisionDetailPanel.tsx:429` renders the record for `OVERSTORY-DECIDE-R003`.
- Why-not: `src/components/decisions/DecisionDetailPanel.tsx:241` bounds the request for `OVERSTORY-DECIDE-R004`.
- Transport: `src/components/decisions/arbora-decisions-transport.ts:51` reads through the shared client and raises `DECISION_RECORD_NOT_FOUND` at `src/components/decisions/arbora-decisions-transport.ts:80`.
- Tenant read: `src/components/decisions/arbora-decisions-transport.ts:45` raises `TENANT_UNKNOWN`.
- Selection guard: `src/components/decisions/decision-query-scope.ts:74` for `OVERSTORY-DECIDE-R007`.
- Decisions route: `src/lib/nav-registry.ts:930` declares `observability.decisions`.
- Proposal review: `src/components/views/ProposalReview.tsx:115` calls the review operation for `OVERSTORY-DECIDE-R009.2`.
- Proposal list: `src/components/views/ProposalReview.tsx:178` calls the list operation for `OVERSTORY-DECIDE-R009.1`.
- Artifact graph: `src/components/views/ArtifactGraph.tsx:66` calls `spec.query` for `OVERSTORY-DECIDE-R010.1`.
- Project mode: `src/components/views/ProjectMode.tsx:36` calls `project.mode.set` for `OVERSTORY-DECIDE-R011`.
- Served reply type: `src/lib/arbora-api/served.ts:33` classifies served errors into labeled states.
- Contracts: `contracts/proposal-review-operations.md:1`, `contracts/artifact-intent-operations.md:1` and `contracts/project-mode-operation.md:1`.
- Cross-repo rows: `ARBORA-OPS-R920.1`, `ARBORA-OPS-R896.1`, `ARBORA-OPS-R896.2`, `ARBORA-OPS-R896.5`, `MEDULLA-SDLC-R017.2` and `MEDULLA-SDLC-R014.6`.

## Assumptions

- A-1: The decision operations are served through the shared client. Status: resolved-by-fact `src/components/decisions/arbora-decisions-transport.ts:51`. Decision: the transport calls them and maps an unserved operation to a refusal.
- A-2: A row refuses with a code only when the code holds an underscore. Status: decided D-1. Decision: rows without an underscore code state `Refuses: none.`
- A-3: The selection guard is a tested helper that the tabs do not call yet. Status: decided D-2. Decision: `OVERSTORY-DECIDE-R007` keeps its row and its text names the wiring that remains.

## Gap sweep

- crud: OVERSTORY-DECIDE-R009.2
- consumers: OVERSTORY-DECIDE-R002
- config: OVERSTORY-DECIDE-R011
- docs: OVERSTORY-DECIDE-R003
- observability: OVERSTORY-DECIDE-R001
- security-privacy: OVERSTORY-DECIDE-R007
- performance: OVERSTORY-DECIDE-R004
- deploy: n/a: the views ship in the overstory bundle and have no separate deployment
- non-goals: OVERSTORY-DECIDE-R009.2

## Contradictions

- same-repo: C-1, C-2 and C-3 below
- cross-repo-index: none found; every cited `ARBORA-OPS` and `MEDULLA-SDLC` row exists in the index
- constitution: none found; every read and write goes through the arbora client
- ecosystem-boundaries: none found; arbora owns the operations and overstory only shows the answers
- C-1: Row `OVERSTORY-DECIDE-R001` said no route registers the decisions view, while `src/lib/nav-registry.ts:930` registers it. Resolution: resolved `src/lib/nav-registry.ts:930`.
- C-2: Row `OVERSTORY-DECIDE-R007` said both tabs build keys with `decisionQueryKey`, while no component calls it. Resolution: decided D-2.
- C-3: Row `OVERSTORY-DECIDE-R004` said the transport refuses until arbora pins an operation, while the transport calls `decision.why_not`. Resolution: resolved `src/components/decisions/arbora-decisions-transport.ts:120`.
- C-4: Row `OVERSTORY-DECIDE-R001` lists cohort, source class and target coverage fields, while the receipt card shows digest, policy, record count and bounds. Resolution: decided D-3.

## Decisions

- D-1: A refusal code needs an underscore. Rows that fail with a local notice or a one-word state use `Refuses: none.` and name the state in the Outcome.
- D-2: The row text for `OVERSTORY-DECIDE-R007` states that the guard helpers exist and that wiring them into each query remains. The test of the helpers binds the row.
- D-3: The receipt fields that the engine serves are the fields to show. The row keeps its field list as the target, and the card shows only served fields.
- D-12: The view prints the phrase and the level that the engine returns. It holds no wording table, so no view can claim more than the record.

## Alternatives

- Compute why-not explanations in the browser. Rejected: the browser decides nothing and only shows what arbora returns.
- Let the review view write the accepted proposal to a file. Rejected: a proposal lands only as a pull request that passes its gates.

## Review

- Author: spec-readiness author agent OV-B
- Reviewer: independent review lane (spec-review), 2026-12-11
- R-1: Verified every grounding cite against the code: `DecisionCalibrationTab.tsx:182`; `DecisionEvaluationReceipts.tsx:14`, `:21` and `:85`; `DecisionEvaluationTimeline.tsx:16` and `:80`; `DecisionExplorerTab.tsx:107`; `DecisionDetailPanel.tsx:241`, `:253` and `:429`; `arbora-decisions-transport.ts:45`, `:51`, `:80` and `:120`; `decision-query-scope.ts:38`, `:51`, `:74` and `:89`; `nav-registry.ts:930`; `ProposalReview.tsx:115` and `:178`; `ArtifactGraph.tsx:66`; `ProjectMode.tsx:36`; `App.tsx:396`; `served.ts:33`. Each resolves to the named symbol. Closed by: OVERSTORY-DECIDE-R002
- R-2: Every test binding exists: the `DecisionCalibrationTab`, `DecisionExplorerTab` and why-not-on-demand suites, the two-tenant-race `describe`, and the `it()` names of the `ProposalReview`, `ArtifactGraph` and `ProjectMode` component and e2e tests. Closed by: OVERSTORY-DECIDE-R009
- R-3: The refusal codes match the code: `TENANT_UNKNOWN` (`arbora-decisions-transport.ts:45`), `DECISION_RECORD_NOT_FOUND` (`:80`), `PROPOSAL_DIRECT_WRITE_REFUSED` (`ProposalReview.tsx:99` and the proposal-review contract), and `CONFIRMATION_REQUIRED`/`STEP_UP_REQUIRED` (`served.ts:36` and the `ProjectMode.test.tsx` fixture). Closed by: OVERSTORY-DECIDE-R011
- R-4: The resolutions C-1 to C-4 hold against the code: `nav-registry.ts:930` registers `observability.decisions`; the guard helpers exist while the tabs do not call them yet, which the R007 text names (D-2); the transport calls `decision.why_not` at `arbora-decisions-transport.ts:120`; the receipt card shows served fields (D-3). Closed by: OVERSTORY-DECIDE-R007
- R-5: The contract `project-mode-operation.md` lists `MODE_APPROVAL_REQUIRED` as the engine pass-through; the code does not classify it specially and it surfaces as a labelled error state, while the row's refusal codes are the test-backed ones. Recorded as a contract/code divergence; no row change. Closed by: OVERSTORY-DECIDE-R011
- Hand-checked so far: all 16 rows of this directory, the four refusal rows (R001, R002, R009.2, R011), the lifecycle rows R007 and R008, and every grounding cite.

- Independent review (independent review lane (spec-review), 2026-12-11): mechanically verified all 16 rows against the code at the branch tip — every cited `file:line`, `file::symbol` and bound-test path resolves and each computed delivery_state is plausible — and deep-checked 6 of them semantically (Trigger/Outcome/Refuses vs implementation; bound tests assert the outcome, not just imports).
- No untrue row found: the semantic deep-check and the mechanical pass over every row agree with the code; the readiness lane's closures stand.
