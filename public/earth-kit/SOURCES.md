# SOURCES — provenance for the earth app

The earth app (`src/apps/earth/`, OVERSTORY-EARTH-R003) loads its globe
renderer at runtime from a version-pinned CDN and queries keyless imagery
tiles. This file records every external source the app uses, per the
ecosystem's third-party-attribution convention (the same record
[`../city-kit/SOURCES.md`](../city-kit/SOURCES.md) keeps for the city kit).
Cesium's attribution display renders each provider's credit on the globe.

## 1. Globe renderer: CesiumJS (CDN, Apache-2.0)

- **Source:** [CesiumJS](https://github.com/CesiumGS/cesium) from jsDelivr:
  `https://cdn.jsdelivr.net/npm/cesium@<version>/Build/Cesium/`
- **Pin:** version `1.132.0`, pinned in
  [`src/apps/earth/cesiumLoader.ts`](../../src/apps/earth/cesiumLoader.ts)
  (`CESIUM_VERSION`) — the only place the CDN URL is derived from. The
  bundle stays out of the npm lockfile: it is client-side only, on the
  lazy earth route.
- **License:** Apache License 2.0. NOTICE: CesiumJS is Copyright Cesium GS,
  Inc. and contributors, licensed under the Apache License 2.0 (the full
  text ships with the bundle and at
  <https://github.com/CesiumGS/cesium/blob/main/LICENSE.md>). The app loads
  the unmodified bundle from the CDN at runtime; it neither vendors nor
  redistributes nor modifies it. The Apache-2.0 notice-preservation duty
  applies to any redistribution of the bundle itself, which this app does
  not perform.
- **Role in the earth app:** the one globe renderer. A bundle that cannot
  load resolves `null` and the page says the renderer is unavailable by
  name; the served list data below the globe stays complete either way.

## 2. Keyless imagery tiles (no ion token)

### 2.1 Esri World Imagery

- **Source:** Esri World Imagery tile service,
  `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}`
- **Terms:** Esri's terms of use for the service (keyless anonymous tile
  access, non-commercial display with attribution).
- **Attribution (rendered):** `Imagery © Esri — Source: Esri, Maxar,
  Earthstar Geographics, and the GIS User Community`.

### 2.2 OpenStreetMap

- **Source:** OpenStreetMap standard tiles,
  `https://tile.openstreetmap.org/{z}/{x}/{y}.png`
- **Terms:** the [OSM tile usage policy](https://operations.osmfoundation.org/policies/tiles/)
  — tiles may be shown only with visible attribution (and heavy or bulk
  use must be agreed with the OSM Foundation in advance).
- **Attribution (rendered):** `© OpenStreetMap contributors`, linked to
  the [OSM copyright page](https://www.openstreetmap.org/copyright).

## 3. Cesium ion (optional, opt-in only)

When a browser-side `VITE_CESIUM_ION_TOKEN` is set, the app uses the Cesium
ion imagery service instead of the keyless providers. The token is read
browser-side only, never committed and never requested from a server. Ion
layers carry their own attribution; the app adds none of its own for them.
