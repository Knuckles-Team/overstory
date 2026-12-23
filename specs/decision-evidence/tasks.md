# OVERSTORY-DECIDE — Implementation tasks

Governing spec: [spec.md](spec.md). Design: [plan.md](plan.md). Rows: [requirements.md](requirements.md).

Each task line reads `- [x] T001 [P] [US1] <ID>-R012.4 description`. The task number and the row ID are required.
`[P]` marks a task that may run in parallel. `[US1]` names the user story. Order tasks producer first.

- [x] T001 [US2] OVERSTORY-DECIDE-R001 Evaluation dashboard shows calibration and coverage.
- [x] T002 [US1] OVERSTORY-DECIDE-R002 Decision explorer surfaces premises, derivations and violations.
- [x] T003 [US1] OVERSTORY-DECIDE-R003 Decision explorer cites premises, derivations and certificate.
- [x] T004 [US1] OVERSTORY-DECIDE-R004 Why-not explanations run on demand within a bounded budget.
- [x] T005 [US2] OVERSTORY-DECIDE-R005 Dashboard labels each evaluation field independently.
- [x] T006 [US2] OVERSTORY-DECIDE-R006 No coverage claim shown for inadequate evaluation data.
- [x] T007 [US2] OVERSTORY-DECIDE-R007 Tenant or purpose change invalidates cached decision queries.
- [x] T008 [US2] OVERSTORY-DECIDE-R008 Explanation views work without color, hover or pointer.
- [ ] T009 [US3] OVERSTORY-DECIDE-R009 Proposal review view (rollup).
- [x] T010 [US3] OVERSTORY-DECIDE-R009.1 Typed kinds and evidence.
- [x] T011 [P] [US3] OVERSTORY-DECIDE-R009.2 Accept and reject land only as a pull request.
- [ ] T012 [P] [US3] OVERSTORY-DECIDE-R009.3 Hot-path proof: reviewer decides a proposal.
- [ ] T013 [US4] OVERSTORY-DECIDE-R010 Artifact graph view (rollup).
- [x] T014 [US4] OVERSTORY-DECIDE-R010.1 Render the answers of the served operations.
- [ ] T015 [P] [US4] OVERSTORY-DECIDE-R010.2 Hot-path proof: follow a goal to its open tasks.
- [x] T016 [US4] OVERSTORY-DECIDE-R011 Project mode control.
- [ ] T017 [US5] OVERSTORY-DECIDE-R013 Design record view (rollup).
- [ ] T018 [US5] OVERSTORY-DECIDE-R013.1 Show which network fits the device.
- [ ] T019 [P] [US5] OVERSTORY-DECIDE-R013.2 Show why this network and why the others were dropped.
- [ ] T020 [P] [US5] OVERSTORY-DECIDE-R013.3 Show what is proved, checked, measured or assumed.

The why-not helper `getWhyNotOnDemand` resolves `timeout` or `refused` without changing the rendered record (`OVERSTORY-DECIDE-R004`). Fixture coverage is in `src/components/decisions/__tests__/DecisionDetailPanel.test.tsx`. The decisions route (`/decisions`) mounts `DecisionsView` on `arboraDecisionsTransport`.
- [ ] T021 [US1] OVERSTORY-DECIDE-R014 Show the differences.
  - Files: new: `src/components/views/DisagreementReview.tsx`, new: `src/components/views/__tests__/DisagreementReview.test.tsx`.
  - Outcome: The test must show two records, settle one, settle it again from a second window, and show the three states.
  - Refusal triggers: DISAGREEMENT_UNKNOWN, DISAGREEMENT_ALREADY_RESOLVED.
  - Accept: `pytest src/components/views/__tests__/DisagreementReview.test.tsx::a reviewer settles a difference and the list follows the answer -q`.
