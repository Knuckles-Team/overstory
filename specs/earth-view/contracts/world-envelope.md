# Seam: the served world envelopes

Provider: arbora ARBORA-WORLD-R001
Provider: arbora ARBORA-WORLD-R002
Provider: arbora ARBORA-WORLD-R003
Provider: arbora ARBORA-WORLD-R004
Provider: arbora ARBORA-WORLD-R005
Provider: arbora ARBORA-WORLD-R006
Provider: arbora ARBORA-WORLD-R007
Provider: arbora ARBORA-WORLD-R008
Provider: arbora-city CITY-EARTH-R001.2
Consumer: overstory OVERSTORY-EARTH-R001
Consumer: overstory OVERSTORY-EARTH-R002

## Wire shape

The browser sends one authenticated same-origin `POST /api/v1/ops/<op>` through `invoke` (src/lib/arbora-api/invoke.ts) for each of the six served operations `world.bbox`, `world.nearby`, `world.track`, `world.timeline`, `world.layers.rollup` and `world.entity.resolve`. Arbora wraps every served envelope as `{"ok": true, "result": {"value": <envelope>}, "meta": ...}`. Each envelope is version 1 with its echo key; an item carries `id`, `class`, optional `name`, `geoLatitude`, `geoLongitude`, `observedAt`, a string `estimateKind` and optional `source`, plus `distance_km` on nearby reads and `fixSequence` on track reads. The consumer validates each response with the zod schemas of src/apps/earth/transport.ts, which mirror `arbora/api/ops/world.py` field for field — the same shapes the arbora-city earth source schemas validate.

## Refusal codes

A refusal is served as `{"ok": false, "error": {code, source, message, retryable, details}}`. The consumer maps the transport honestly and never maps a refusal to success. A served refusal maps first — the family answered: `NOT_FOUND`/`INVALID_ARGUMENT` become refused with the served reason unchanged (arbora serves `NOT_FOUND` as HTTP 404, the same status a missing route carries, so the code decides). Otherwise 404/501/503 or `UNAVAILABLE`/`OP_NOT_FOUND` become unavailable; 401/403 or `SURFACE_NOT_ALLOWED`/`SCOPE_REQUIRED`/`UNAUTHENTICATED`/`OP_NOT_ALLOWED` become forbidden; anything else becomes an error. No URL, token or tenant detail is reflected in any failed reply. The stable refusal codes are defined by the provider rows above.

## Authoritative types

The served envelope builders in `arbora/api/ops/world.py` are the authority. The consumer types are the zod schemas and the `EarthReply` union of src/apps/earth/transport.ts (`ready | refused | forbidden | unavailable | error`). The arbora-city earth source schemas (`src/source/earthSource.ts`, row CITY-EARTH-R001.2) validate the same shapes on the city side; drift at any seam is caught by that seam's own tests.

## Test vectors

The consumer vectors are `src/apps/earth/__tests__/transport.test.ts::the_transport_serves_each_world_op_and_maps_a_refusal`: every op reaches its id with its schema, a served envelope unwraps from `{ value }`, and a refusal maps to the honest reply kind. The provider vectors ship with arbora's world-query tests; the arbora-city earth source tests validate the served shapes and refuse version drift, a missing echo key and a non-string `estimateKind`.
