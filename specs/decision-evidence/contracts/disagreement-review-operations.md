# Disagreement review operations

Seam between overstory and arbora. Owner rows: ARBORA-OPS-R992.2 in arbora.

Provider: arbora ARBORA-OPS-R992.2
Consumer: overstory OVERSTORY-DECIDE-R012
Consumer: overstory OVERSTORY-DECIDE-R012.1
Consumer: overstory OVERSTORY-DECIDE-R012.2
Consumer: overstory OVERSTORY-DECIDE-R012.3

## Wire shape

The view pages the tenant's unresolved disagreement records with
`eval.disagreement.list` (verb `ask`, scope `admin:decision-eval`), which
forwards the engine's `DisagreementList` arm as the verified caller and
returns the record pages unchanged. A resolution sends
`eval.disagreement.resolve` (verb `write`, effect WRITE, idempotency
KEY_REQUIRED) with the record's idempotency key; the engine's
`DisagreementResolve` arm records it. The view renders the served values
and computes no agreement score, holds no queue state and resolves
nothing of its own authority.

## Refusal codes

- `DISAGREEMENT_UNKNOWN`: a record id that does not exist. The view shows
  the refusal and keeps the queue.
- `DISAGREEMENT_ALREADY_RESOLVED`: a second resolve for the same record.
  The view shows the served state.
- `SCOPE_REQUIRED`, `PRINCIPAL_NOT_ALLOWED`: the invoke pipeline's
  refusals; the view shows the generic denied state with no existence leak.

The codes are arbora's and the engine's; the view never re-maps them.

## Authoritative types

- arbora `arbora/api/ops/eval_ops.py`: `handle_eval_disagreement` serves
  the list and the resolve door operations.
- medulla `specs/decision-engine/contracts/eval-facts-harness.md`: the
  disagreement record type the engine serves.
- overstory `src/components/views/DisagreementReview.tsx`: the rendered
  row type; every field is the served value, the view adds no derived text.

## Test vectors

- `ARBORA-OPS-R992.2` <-> `OVERSTORY-DECIDE-R012.1`: a fixture arbora
  pages records; the view renders the served order and labels empty,
  denied and failed reads distinctly.
- `ARBORA-OPS-R992.2` <-> `OVERSTORY-DECIDE-R012.2`: a resolve with the
  record's key shows the returned status; a repeated resolve answers the
  served already-resolved state.
- `ARBORA-OPS-R992.2` <-> `OVERSTORY-DECIDE-R012`: the rollup is satisfied
  when the children's vectors pass.
- `ARBORA-OPS-R992.2` <-> `OVERSTORY-DECIDE-R012.3`: the browser journey
  resolves a record on the loopback arbora and observes the updated queue.
