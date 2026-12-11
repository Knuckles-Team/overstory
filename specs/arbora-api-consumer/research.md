# OVERSTORY-API — Research

## Grounding

- Invoke adapter: `src/lib/arbora-api/invoke.ts:74` posts each operation and `src/lib/arbora-api/invoke.ts:21` defines the error envelope for `OVERSTORY-API-R001` and `OVERSTORY-API-R006`.
- Console confirmation: `src/components/views/ConsoleConfirmView.tsx:35` validates the plan reference and `src/lib/arbora-api/identity.ts:57` defines its format for `OVERSTORY-API-R007`.
- Ontology wrappers: `src/lib/arbora-api/ontology.ts:52` maps replies for `OVERSTORY-API-R002` and `OVERSTORY-API-R008.1` to `OVERSTORY-API-R008.4`.
- Route census: `src/lib/arbora-api/route-census.ts:16` defines the entry model for `OVERSTORY-API-R003.1` and `OVERSTORY-API-R010`.
- Action inventory: `src/lib/arbora-api/action-inventory.ts:16` defines the entry model for `OVERSTORY-API-R003.2.1`.
- Correlation: `agent/overstory/server.py:1589` mints the id for `OVERSTORY-API-R004`.
- Failure log: `agent/overstory/api_extensions.py:227` logs the code for `OVERSTORY-API-R005`.
- Host composition: `agent/overstory/server.py:2626` takes the application composer for `OVERSTORY-API-R011.1`.
- Chat transport: `src/lib/chat-transport.ts:32` drops conflicting metadata for `OVERSTORY-API-R011.2.1`.
- Execution graph: `src/lib/execution-graph.ts:45` decodes the projection for `OVERSTORY-API-R011.4`.
- Migration tests: `agent/overstory/__tests__/test_host_is_presentation_only.py:105` checks the census for `OVERSTORY-API-R012.1` to `OVERSTORY-API-R012.11`.
- Cross-repo rows: `ARBORA-OPS-R021.4.8`, `ARBORA-OPS-R021.4.9` and `MEDULLA-FEDERATED-QUERY-R733`.

## Assumptions

- A-1: The Arbora ops route is served at the same origin. Status: resolved-by-fact `src/lib/arbora-api/invoke.ts:74`. Decision: the adapter posts there and reports a missing route as HTTP_UNAVAILABLE.
- A-2: The route census still holds 152 retire rows, so the migration rows describe work in progress. Status: decided D-1. Decision: rows `OVERSTORY-API-R012.1` to `OVERSTORY-API-R012.11` state the specified end state and status stays computed.
- A-3: Lowercase host answers such as not_available cannot be refusal codes. Status: decided D-2. Decision: rows that answer with such text state `Refuses: none.`

## Gap sweep

- crud: OVERSTORY-API-R012.2
- consumers: OVERSTORY-API-R009
- config: OVERSTORY-API-R006
- docs: OVERSTORY-API-R003.2.1
- observability: OVERSTORY-API-R004
- security-privacy: OVERSTORY-API-R005
- performance: n/a: the adapter adds one request per operation and no row sets a budget
- deploy: OVERSTORY-API-R011.1
- non-goals: OVERSTORY-API-R010

## Contradictions

- same-repo: C-1 below
- cross-repo-index: C-2 below; the cited `ARBORA-OPS` and `MEDULLA-FEDERATED-QUERY` rows exist in the index
- constitution: none found; the browser reaches data only through the arbora client
- ecosystem-boundaries: none found; arbora owns the operations and overstory consumes them
- C-1: Row `OVERSTORY-API-R004` named the middleware in `observability.py`, while it lives at `agent/overstory/server.py:1589`. Resolution: resolved `agent/overstory/server.py:1589`.
- C-2: `spec.md` cites `MERISTEM-BOUNDARY-R039`, which the cross-repository index does not hold. Resolution: decided D-3.

## Decisions

- D-1: A migration row keeps its specified end state. The census and the presentation-only test show how far each family has moved.
- D-2: A refusal code needs an underscore. Rows that answer with a one-word or lowercase status use `Refuses: none.`
- D-3: The `MERISTEM-BOUNDARY-R039` citation stays in `spec.md` as provenance and no row lists it in `Depends:`. The owner of meristem decides whether to restore the row.

## Alternatives

- Keep host routes as thin proxies to Arbora. Rejected: a proxy keeps a second door, so the host deletes each route.
- Hand-write the client types. Rejected: the pinned schema and digest keep the client in step with arbora.

## Review

- Author: spec-readiness author agent OV-B
- Reviewer: independent review lane (spec-review), 2026-12-11
- R-1: `OVERSTORY-API-R006` said the client matches the pinned digest, while the generator only writes `schema.ts` from the pinned `openapi.json`. Closed by: OVERSTORY-API-R006
- R-2: Six `OVERSTORY-API-R012.x` rows and `R012.1` bound tests that do not exist were not marked planned. Closed by: OVERSTORY-API-R012.4
- R-3: `OVERSTORY-API-R011.2.2` marked an existing browser test planned. Closed by: OVERSTORY-API-R011.2.2
- R-4: The matrix cell for `OVERSTORY-API-R004` claimed no inbound id is read, but the host reuses an inbound header cut to 128 characters. Closed by: OVERSTORY-API-R004
- R-5: `spec.md` cites `MERISTEM-BOUNDARY-R039`, which the index lacks. Closed by: decided D-3
- R-6: Refuses codes of `OVERSTORY-API-R001`, `R002`, `R007` and `R008.1` to `R008.4` are real: HTTP_UNAVAILABLE at `src/lib/arbora-api/invoke.ts:101`, SURFACE_NOT_ALLOWED and SCOPE_REQUIRED at `src/lib/arbora-api/ontology.ts:46`, STEP_UP_REQUIRED and CONFIRMATION_REQUIRED at `src/lib/arbora-api/identity.ts:170`. Closed by: OVERSTORY-API-R001
- Hand-checked rows: OVERSTORY-API-R001, R002, R003.1, R004, R005, R006, R007, R008.1, R008.4, R009, R011.1, R011.2.1, R011.2.2, R011.3, R012.2 and R012.3.

- Independent review (independent review lane (spec-review), 2026-12-11): mechanically verified all 36 rows against the code at the branch tip — every cited `file:line`, `file::symbol` and bound-test path resolves and each computed delivery_state is plausible — and deep-checked 6 of them semantically (Trigger/Outcome/Refuses vs implementation; bound tests assert the outcome, not just imports).
- No untrue row found: the semantic deep-check and the mechanical pass over every row agree with the code; the readiness lane's closures stand.
