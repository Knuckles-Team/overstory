# OVERSTORY-EARTH — Implementation plan

Governing spec: [spec.md](spec.md). Rows: [requirements.md](requirements.md).

## Summary

The earth app mirrors the city app's wiring (route literal in `routes.ts`, surface in `surface.ts`, merge in `src/apps/index.ts` and `src/apps/surfaces.ts`) with a first-party page over arbora's served operations instead of the vendored city engine. The transport reuses the shared invoke client and the honest reply pattern of `src/lib/arbora-api/ontology.ts`. CesiumJS is the `cesium` npm package, bundled as a lazy chunk; its static kit is served from the host's own origin under `earth-kit/cesium/`, and the base layer is the public-domain Natural Earth II tile set from that kit, with visible credit and no token.

## Technical Context

- **Language/Version**: TypeScript with React (Node per package.json)
- **Primary Dependencies**: React, Vite, Vitest, zod, lucide-react; CesiumJS from npm (one declared version in package.json), bundled; its kit served same-origin
- **Storage**: N/A (no store; the page holds one served read at a time)
- **Testing**: Vitest with jsdom (`pnpm test`); coverage thresholds per vitest.config.ts
- **Target Platform**: Phone, tablet and desktop browsers
- **Project Type**: web application
- **Performance Goals**: N/A (the globe is a lazy route; imagery is decoration)
- **Constraints**: Data only through arbora's shared invoke client; no token in the repository or the bundle; no runtime CDN or third-party tile host; imagery is openly licensed and carries visible credit
- **Scale/Scope**: 4 active rows; one route, one surface, six served operations

## Constitution Check

- R-I The browser shows; arbora decides: pass. Every read goes through the shared arbora invoke client; the page starts no work of its own.
- R-II No fabricated data in the interface: pass. The page shows a served envelope or an honest state; every marker traces to a served item.
- R-III The frontend type-checks, lints and builds: pass. The Build contract names the gates this change must pass.
- R-IV The full operator surface is WebMCP: pass. The earth surface declares `webmcpPageIds: ['apps.earth']` under the app surface contract.
- R-V The city engine belongs to arbora-city: pass. The earth app is a first-party page; it vendors no engine. CesiumJS is a renderer, not a city engine.

## Project Structure

```text
src/apps/earth/routes.ts                 new   the one route literal
src/apps/earth/surface.ts                new   the AppSurface contract
src/apps/earth/transport.ts              new   the six served ops, schemas, reply
src/apps/earth/cesiumLoader.ts           new   the bundled renderer seam and the globe mount
src/apps/earth/components/EarthPage.tsx  new   the page
src/apps/index.ts                         existing  the one route registry merge
src/apps/surfaces.ts                      existing  the surface registration
public/earth-kit/SOURCES.md               new   the attribution and license record
```

### Structure

| Unit | File | Rows |
|---|---|---|
| Route literal | `src/apps/earth/routes.ts` | R001 |
| Surface | `src/apps/earth/surface.ts` | R001 |
| Registry merges | `src/apps/index.ts`, `src/apps/surfaces.ts` | R001 |
| Transport, schemas, reply | `src/apps/earth/transport.ts` | R002 |
| Cesium loader, imagery plan | `src/apps/earth/cesiumLoader.ts` | R003 |
| Page | `src/apps/earth/components/EarthPage.tsx` | R004 |
| Attribution record | `public/earth-kit/SOURCES.md` | R003 |

## Phase 0: Research

No unknowns. The envelope contract was verified field-for-field against arbora's world operations module and the arbora-city earth source schemas during review; the bundled kit and the Natural Earth II imagery were verified in a headless browser: the globe renders and every request stays on the host's origin. The spec adds no research.md.

## Phase 1: Design

The design keeps data and authority in arbora and rendering, degradation and attribution in the browser. The sections below keep the existing design notes.

- **Owner**: overstory owns the earth app (route, surface, transport, Cesium seam, page); arbora owns the served world-query family and the envelope shapes; the seam rows are named in `contracts/world-envelope.md`.
- **Cohesion**: one family under `src/apps/earth/`: the transport holds the seam, the loader holds the renderer seam, the page holds rendering and degradation; the app imports no other app.
- **Dependency direction**: page -> transport -> the shared invoke client; page -> loader; the registries (`src/apps/index.ts`, `src/apps/surfaces.ts`) import the route and the surface. Nothing imports the page back; no app-to-app edge exists.
- **Interface depth**: none new. The page reuses the existing `AppSurface` contract (`src/apps/surfaces.ts`) and the `EarthReply` pattern of `src/lib/arbora-api/ontology.ts`; the seam is the six `fetch*` functions of `src/apps/earth/transport.ts` over the existing `invoke` (`src/lib/arbora-api/invoke.ts`).
- **Special cases**: the Natural Earth II layer carries its credit into Cesium's attribution display; a chunk that cannot load resolves `null`, a viewer that cannot start throws, and the page says so by name either way; a served item without coordinates is skipped on the globe and still listed; one read at a time.
- **State**: ephemeral React state only (mode, field values, the current reply); the viewer instance lives in a ref; no store, no persistence, no server state.
- **Environment**: the browser, on the lazy `apps.earth` route; Cesium and its kit load from the host's own origin; the page reads no environment input and no token; no server route is added (the kit is a static folder of the build).

### Reuse

- `invoke` and `ArboraApiError` from `@/lib/arbora-api/invoke`: one CSRF path, one envelope validation, one refusal mapping.
- The `EarthReply` honest-reply pattern from `src/lib/arbora-api/ontology.ts`: `ready | forbidden | unavailable | error`, no detail reflected.
- The envelope schemas mirror arbora's `arbora/api/ops/world.py` and the arbora-city earth source schemas — the same contract every renderer consumes (locked D1).

### Decisions

- D-earth-o-1: Cesium is bundled from npm and its kit is served by the overstory host (owner decision D13: no runtime CDN). A failed load resolves `null` and the page says so by name.
- D-earth-o-2: the base layer is the public-domain Natural Earth II tile set inside the CesiumJS kit; no ion token and no third-party tile host (owner decision D13: no token in the bundle, openly licensed imagery with attribution).
- D-earth-o-3: one read at a time on the page: the globe and the list are two views of one served envelope, so a marker always traces to a served item.
- D-earth-o-4: the imagery layer carries its credit into Cesium's attribution display, the build ships the CesiumJS license beside the kit, and `public/earth-kit/SOURCES.md` records the license provenance of the bundled renderer and the imagery.

## Phase 2: Task approach

Tasks run producer first: the route, surface and registry merge, then the transport, then the Cesium loader, then the page. Rows on different files run in parallel; each task line in tasks.md names one row.

## Complexity Tracking

None. The constitution check passed with no violation.

## Build contract

The change must meet these gate thresholds from the organization constitution table.

- Cyclomatic complexity 10 and cognitive complexity 15 per function (`pipelines_hooks/complexity`).
- Words per sentence 20 (`ste`).
- Clone similarity 0.85 blocking at 40 tokens (`dupehound`).
- KISS limits from `.config/kiss.toml`: 35 statements, 15 locals, 20 calls, 3 positional arguments, 4 indentation levels, 300 lines and 10 functions per file.

Repository commands: `pnpm typecheck`, `pnpm lint`, `pnpm test` (the bound tests of every row) and `pnpm build` (the no-fabrication gate and the site checks included).

No scanner gaming, no suppression and no duplicate implementation: a row reuses the helper named in its `Shape:` sentence. The `cesium` package is the only dependency this change adds, declared once in package.json.

## Production caller chain

Entry point: the browser opens `/apps/earth`; the `apps.earth` entry in `APP_ROUTES` (src/apps/earth/routes.ts) lazy-loads `EarthPage` (src/apps/earth/components/EarthPage.tsx), which reads the six operations through `fetch*` (src/apps/earth/transport.ts) over the shared `invoke` (src/lib/arbora-api/invoke.ts) to `POST /api/v1/ops/<op>`, and loads the globe through `loadCesium` (src/apps/earth/cesiumLoader.ts). Obsolete paths to delete: none.

## Cross-repo seams

- The served world family is arbora's: `OVERSTORY-EARTH-R002` consumes the six `world.*` operations over the shared invoke client; the owner rows on both sides (the arbora world-query rows and the arbora-city envelope-schema row) and the wire shape are named in `contracts/world-envelope.md`.
