# OVERSTORY-EARTH — Implementation plan

Governing spec: [spec.md](spec.md). Rows: [requirements.md](requirements.md).

## Summary

The earth app mirrors the city app's wiring (route literal in `routes.ts`, surface in `surface.ts`, merge in `src/apps/index.ts` and `src/apps/surfaces.ts`) with a first-party page over arbora's served operations instead of the vendored city engine. The transport reuses the shared invoke client and the honest reply pattern of `src/lib/arbora-api/ontology.ts`. The Cesium bundle loads client-side from a pinned CDN URL so the lockfile stays untouched; imagery is keyless by default.

## Structure

| Unit | File | Rows |
|---|---|---|
| Route literal | `src/apps/earth/routes.ts` | R001 |
| Surface | `src/apps/earth/surface.ts` | R001 |
| Registry merges | `src/apps/index.ts`, `src/apps/surfaces.ts` | R001 |
| Transport, schemas, reply | `src/apps/earth/transport.ts` | R002 |
| Cesium loader, imagery plan | `src/apps/earth/cesiumLoader.ts` | R003 |
| Page | `src/apps/earth/components/EarthPage.tsx` | R004 |

## Reuse

- `invoke` and `ArboraApiError` from `@/lib/arbora-api/invoke`: one CSRF path, one envelope validation, one refusal mapping.
- The `EarthReply` honest-reply pattern from `src/lib/arbora-api/ontology.ts`: `ready | forbidden | unavailable | error`, no detail reflected.
- The envelope schemas mirror arbora's `arbora/api/ops/world.py` and arbora-city's `src/source/earthSource.ts` (CITY-EARTH-R001.2) — the same contract every renderer consumes (locked D1).

## Decisions

- D-earth-o-1: Cesium loads from a version-pinned CDN bundle, not npm. The lockfile stays untouched; the pin is the version constant; a failed load resolves `null` and the page says so by name.
- D-earth-o-2: keyless by default — Esri World Imagery then OpenStreetMap as template providers; the ion token is optional, browser-side only (`VITE_CESIUM_ION_TOKEN`), never committed.
- D-earth-o-3: one read at a time on the page: the globe and the list are two views of one served envelope, so a marker always traces to a served item.

## Live wiring

The page calls the six operations through the host's existing Arbora session path (`/api/v1/ops/*`). No server route, no store, no second client.
