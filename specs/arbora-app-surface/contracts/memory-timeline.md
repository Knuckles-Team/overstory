# Seam: memory facts as of a time, and contradiction review

Provider: arbora ARBORA-OPS-R897.9
Provider: arbora ARBORA-OPS-R897.10
Consumer: overstory OVERSTORY-APPS-R059

## Wire shape

The browser calls served arbora operations through `src/lib/arbora-api/served.ts` and holds no copy of memory.

- `memory.recall`: request `{entity, valid_at_ms, tx_at_ms, cursor?, limit?}`; reply `{facts: [{edge_id, subject, predicate, object, valid_from_ms, valid_until_ms, tx_from_ms, tx_until_ms, episode_id?, span?}], next_cursor}`. Positions are millisecond values, as the as-of time-unit seam of the provider row states. The exact parameter names of the two axes are pinned in the generated schema.
- `eg.graph.GetNodeProperties`: request `{node_id}` for the episode node; the view slices its `text` property to the span.
- `contradiction.list`: request `{limit?}`; reply `{items: [{contradiction_id, edge_ids: [a, b], state}]}`.
- `contradiction.resolve`: request `{contradiction_id, winner_edge_id}` or `{contradiction_id, abstain: true}` with an idempotency key; reply `{closed: [{edge_id, valid_until_ms}]}`.

## Refusal codes

The consumer shows `TIME_UNIT_AMBIGUOUS`, `CONTRADICTION_ALREADY_RESOLVED`, `CONTRADICTION_WINNER_INVALID` and `ACCESS_DENIED` as the provider sends them, and adds the client-side `SPAN_UNAVAILABLE` for an episode node without text.

## Authoritative types

The generated arbora schemas in `src/lib/arbora-api/generated/schema.ts` once the provider rows land; until then the zod schemas in `src/lib/arbora-api/memory-timeline.ts` state the shapes above.

## Test vectors

`src/lib/__tests__/timeline-layout.test.ts` and `src/components/views/__tests__/MemoryTimelineView.test.tsx` hold the recorded replies of the consumer side; the provider rows hold the producer side.
