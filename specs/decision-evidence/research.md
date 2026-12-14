# OVERSTORY-DECIDE — Research

## Disagreement review (R012 to R012.3)

The owner direction of 2026-12-13 extends the decision-evidence family
with the disagreement review view the eval surface was missing: the
tenant's unresolved judge/human disagreements page through the served
disagreement operations, a reviewer resolves one through the served
resolve operation, and the hot-path journey proves the queue updates
from the served answer (areas 3 and 8 of the checklist: judge calibration
disagreements flagged to humans, disagreement mining, inter-rater
agreement readings). The three public guides below drove the design
(judges validated against annotated sets, disagreements routed to humans,
intermediate-action checks over final answers alone).

Sources:
- https://developers.openai.com/api/docs/guides/evaluation-best-practices
- https://developers.openai.com/api/docs/guides/agent-evals
- https://developers.openai.com/blog/eval-skills

## Grounding

- Entry point: the decisions surface `DecisionsView` (`src/components/views/DecisionsView.tsx:31`) and the arbora transport (`src/components/decisions/arbora-decisions-transport.ts:59`) the new view joins; the route table is `src/lib/nav-registry.ts` and the app shell `src/App.tsx:375`.
- Existing content: the served door operations `eval.disagreement.list` and `eval.disagreement.resolve` are arbora's (ARBORA-OPS-R992.2); the engine disagreement records and the resolve arm are medulla's (MEDULLA-DECISION-ENGINE-R904.3, MEDULLA-DECISION-ENGINE-R904.6, bound by the arbora contract `specs/hosted-api-operations/contracts/eval-ops.md`).
- Existing rows: OVERSTORY-DECIDE-R001 to OVERSTORY-DECIDE-R011 (the decision-evidence views); the new rows OVERSTORY-DECIDE-R012 to OVERSTORY-DECIDE-R012.3 add the disagreement review view.
- Cross-repo seam (bound by `contracts/disagreement-review-operations.md`): ARBORA-OPS-R992.2 serves the disagreement operations the view reads.

## Assumptions

- A-1: The disagreement record holds the fields the view renders (task, readings, kind, receipt version) as served values. Status: decided D-1. Decision: the view renders the served record unchanged and computes no derived text.
- A-2: Resolution is recorded by the engine, not the view. Status: decided D-2. Decision: the view sends the record's idempotency key and shows the returned status; no local resolution state exists.
- A-3: The disagreement route is a new view under the existing decision surface. Status: decided D-3. Decision: the view joins the decision surface's transport and route conventions; no second surface exists.

## Decisions

- D-1: The view renders served disagreement records unchanged; agreement readings are engine facts the engine serves, never view-computed.
- D-2: Resolution goes through `eval.disagreement.resolve` with the record's idempotency key; a repeated resolve answers the served already-resolved state.
- D-3: The disagreement review view lives under the existing decision surface (`DecisionsView`'s transport and route conventions); no second review surface exists.

## Gap sweep

- crud: OVERSTORY-DECIDE-R012.1, OVERSTORY-DECIDE-R012.2 (the view reads and resolves; the engine holds the records)
- consumers: OVERSTORY-DECIDE-R012 (the reviewer settles disagreements; the mined facts feed the engine's disagreement family)
- config: n/a: no knob; the route table registers the view (OVERSTORY-DECIDE-R012.3)
- docs: OVERSTORY-DECIDE-R012 (the seam contract `contracts/disagreement-review-operations.md`)
- observability: OVERSTORY-DECIDE-R012.2 (the returned status and the updated queue are the run's reading)
- security-privacy: OVERSTORY-DECIDE-R012.1 (a denied read shows the generic state; the tenant comes from the verified caller)
- performance: n/a: the page is bounded by the served limit (OVERSTORY-DECIDE-R012.1)
- deploy: n/a: the view ships with the app build (OVERSTORY-DECIDE-R012)
- non-goals: n/a: the view computes no agreement score, mines no facts and grades no judge itself (OVERSTORY-DECIDE-R012)

## Contradictions

- same-repo: none found for R012 to R012.3; the view extends the decision evidence surface instead of a second review surface.
- cross-repo-index: none found; the disagreement operations keep their ownership in arbora and the engine family.
- constitution: none found; the view renders served values and computes nothing.
- ecosystem-boundaries: none found; the view is overstory's, the served door is arbora's, the facts are the engine's.

## Alternatives

- A second review surface outside the decision views. Rejected: the disagreement queue belongs to the decision evidence surface; a second surface would duplicate the transport and route conventions.
- Computing the agreement score in the view from the rendered readings. Rejected: the score is the engine's fact; the view renders served values only (OVERSTORY-DECIDE-R012.1).

## Review

- Author: the eval-specs lane agent
- Reviewer: the lane reviewer agent, independent of the author, before the branch lands
