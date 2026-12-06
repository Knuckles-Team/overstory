# OVERSTORY-EARTH — Test specification

Governing spec: [spec.md](spec.md).

| Test ID | Requirement | Level | Setup and input | Expected observation | Evidence |
|---|---|---|---|---|---|
| T-EARTH-O-001 | `OVERSTORY-EARTH-R001` | L1 | The app's route literal and the merged registry. | One route: id `apps.earth`, path `/apps/earth`, section `apps`, capability `app:earth`, blurb over ten chars, lazy element; merged beside city and markets. | `src/apps/earth/__tests__/routesApp.test.ts::the_earth_route_is_declared_once` |
| T-EARTH-O-002 | `OVERSTORY-EARTH-R001` | L1 | The surface and the registered surface list. | `surfaceProblems(earthSurface)` is empty; id `earth`, capability `app:earth`, WebMCP page `apps.earth`, empty Atlas set; registered once. | `src/apps/earth/__tests__/surface.test.ts::the_earth_surface_satisfies_the_contract` |
| T-EARTH-O-003 | `OVERSTORY-EARTH-R002` | L1 | The six served envelope fixtures and a refusal. | Every `fetch*` reaches its operation id with its schema; a served envelope unwraps from `{ value }`; a refusal maps to `forbidden`/`unavailable`/`error` with no detail reflected. | `src/apps/earth/__tests__/transport.test.ts::the_transport_serves_each_world_op_and_maps_a_refusal` |
| T-EARTH-O-004 | `OVERSTORY-EARTH-R003` | L1 | The loader module with a stubbed document and a failed load. | The URLs pin the version; the provider plan is ion with a token and Esri-then-OSM without; a failed load resolves `null`, never throws. | `src/apps/earth/__tests__/cesiumLoader.test.ts::the_loader_is_keyless_by_default_and_honest_when_unavailable` |
