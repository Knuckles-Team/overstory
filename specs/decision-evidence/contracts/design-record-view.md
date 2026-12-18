# Design record view

Seam between overstory, arbora and medulla. Owner rows: MEDULLA-CQ-NETWORK-R001.1 to MEDULLA-CQ-NETWORK-R001.3 in medulla and ARBORA-OPS-R995 in arbora.

Provider: medulla MEDULLA-CQ-NETWORK-R001.1
Provider: medulla MEDULLA-CQ-NETWORK-R001.2
Provider: medulla MEDULLA-CQ-NETWORK-R001.3
Provider: arbora ARBORA-OPS-R995
Consumer: overstory OVERSTORY-DECIDE-R012
Consumer: overstory OVERSTORY-DECIDE-R012.1
Consumer: overstory OVERSTORY-DECIDE-R012.2
Consumer: overstory OVERSTORY-DECIDE-R012.3

## Wire shape

The view calls the arbora operation `eg.query.UnifiedQuery` three times for one machine id, with the params `{question, machine_id}` where `question` is `fits`, `why` or `proved`. Arbora forwards each to the served `UnifiedQuery` read arm of the engine. For one design record the view receives these parts.

- The record identifier and state.
- The chosen candidate digest, layers and number format.
- The trained export digest, the weights digest and the `export_matches` result.
- The device profile digest and the basis of each used fact.
- Each dropped candidate with its `Elimination` list (requirement, bound, value, basis).
- Each claim with `kind`, `basis`, `phrase`, `receipt_id`, `checker_id`, `toolchain_version`, `check_level` (`receipt_only` or `independently_checked`) and `assumptions`.
- Each measurement with metric, value, unit, sample count and device digest.

The view writes nothing. An approval of a design or a deployment goes through arbora (ARBORA-OPS-R995), and this view has no control for it.

## Refusal codes

- `DESIGN_RECORD_NOT_FOUND`: no record for the machine in the caller's tenant. The view shows one fixed text.
- `NETWORK_SCOPE_DENIED`: the caller lacks `reasoning:run`. The view shows the denied state.
- `NO_CANDIDATE_FITS` is not an error: a Refused record is answered with the excluding limits, and the view shows them.

## Authoritative types

The response types are `crates/medulla-query-types/src/network_wire.rs` in the engine repository. The view mirrors them as the strict zod schemas of `src/components/views/design-record-schemas.ts` and prints the `phrase` field without a table of its own.

## Test vectors

The engine repository's served network test runs the three questions over a Ranked, a Final and a Refused record. The overstory tests replay those answers as fixtures under `src/components/views/__tests__/fixtures/network/`.
