# OVERSTORY-EARTH — Overstory hosts the earth view: the planet through arbora's door

The earth app is the browser's window onto the served world model: the six `world.*` operations (`ARBORA-WORLD-R001`..`R008`) rendered on a CesiumJS globe (locked D1, Track B), beside the city app (`OVERSTORY-CITYHOST`). One shared envelope contract serves every renderer; this page consumes the same shapes the arbora-city earth contract (`CITY-EARTH-R001.2`) validates.

Owner: overstory. Cross-repo IDs: `ARBORA-WORLD-R001`, `ARBORA-WORLD-R002`, `ARBORA-WORLD-R003`, `ARBORA-WORLD-R004`, `ARBORA-WORLD-R005`, `ARBORA-WORLD-R006`, `ARBORA-WORLD-R007`, `ARBORA-WORLD-R008`, `CITY-EARTH-R001.2`, `MEDULLA-GEOSPATIAL-R001`.
Public provenance: this specification. All required detail is below.

## Delivery mapping

Component: Earth app page
Part: webui.apps — Application Surface
Depends-on: ARBORA-WORLD-R001, ARBORA-WORLD-R006

## Outcome

An operator opens `/apps/earth` and sees the planet as the platform sees it: fixes, events, places and the layer census, served from arbora's world model and rendered on a globe. The page starts no work of its own and invents nothing: a refused read shows the served reason, an empty census says so, and an unavailable renderer says so by name.

## User Scenarios & Testing

### User Story 1 - The page is the envelope (Priority: P1)

An operator asks what is over a place. The globe and the list answer from one served read.

**Acceptance Scenarios**:

1. **Given** a served `world.nearby` envelope, **When** the page renders, **Then** every marker sits at the envelope's coordinates with its class and time, and the list carries the same items.
2. **Given** a served `world.layers.rollup` envelope, **When** the census panel renders, **Then** it lists the served classes and counts unchanged.

### User Story 2 - The door is arbora's (Priority: P1)

A reviewer checks where the page's data comes from.

**Acceptance Scenarios**:

1. **Given** any query, **When** the page fetches, **Then** it goes through the shared Arbora invoke client to one of the six `world.*` operation ids, validated against the envelope schemas — no other endpoint, no store, no second client.

### User Story 3 - Self-contained globe, honest when unavailable (Priority: P2)

An operator opens the page on a host with no outside network access.

**Acceptance Scenarios**:

1. **Given** the page opens, **When** the globe builds, **Then** the renderer, its kit and its public-domain imagery all load from the overstory host's own origin, and no token is read, set or requested.
2. **Given** the renderer cannot load or cannot start, **When** the page renders, **Then** it says the globe renderer is unavailable by name and shows the served list data if any.

## Edge Cases

- The renderer chunk cannot load or the viewer cannot start (no WebGL): the page says the renderer is unavailable by name and the served list data below stays complete.
- A served read is refused: the page shows the refusal's own code and reason, and never reflects a URL, token or tenant detail from the failure.
- The world family is not served on this server (unavailable or unknown operation): the page says this server's arbora does not serve the world queries, never renders an empty planet as fact.
- The session lacks the authorized fleet scope: the page says the query requires authorization; no query is retried against another endpoint.
- Arbora returns a malformed successful envelope: the page reports the invalid response instead of rendering a partial envelope.
- A served item carries no coordinates: the globe skips the marker and the list still shows the item.
- A served answer is empty: the page says the platform reports no facts for the query.

## Requirements

- **FR-001**: The earth app is one page: its route is declared in the one registry, its surface satisfies the app contract, and both are registered once. Rows: `OVERSTORY-EARTH-R001`.
- **FR-002**: The page's only data path is the six served `world.*` operations through the shared invoke client, schema-validated at the seam, with the honest reply pattern; an arbora without the family says so. Rows: `OVERSTORY-EARTH-R002`, `OVERSTORY-EARTH-R002.1`.
- **FR-003**: The globe is CesiumJS bundled into the build and served from the host's own origin, over public-domain imagery, with no token. Rows: `OVERSTORY-EARTH-R003`.
- **FR-004**: The page degrades honestly: refusals show their served reason, empty answers say so, and nothing is fabricated. Rows: `OVERSTORY-EARTH-R004`.

## Success Criteria

- **SC-001**: Every row has a passing bound test at the merged head. Rows: `OVERSTORY-EARTH-R001`..`OVERSTORY-EARTH-R004`.
- **SC-002**: No token and no outside origin: neither the repository nor the bundle holds a token of ours, and every request the page makes goes to the overstory host's own origin (arbora's operations and the earth kit). Rows: `OVERSTORY-EARTH-R002`, `OVERSTORY-EARTH-R003`.

## Assumptions

- A-1: arbora serves the six `world.*` operations with the envelope shapes fixed in `arbora/api/ops/world.py`, and the schemas here mirror them field for field, as `CITY-EARTH-R001.2` does in arbora-city. Status: open. The operations (`ARBORA-WORLD-R001`..`R008`) exist only in arbora pull request #1239, which has not landed; until it lands every world read is refused `UNKNOWN_OP` and the page shows the not-served state of `OVERSTORY-EARTH-R002.1`. Feature work on this page waits for #1239.
- A-2: the globe's imagery needs an open licence that allows redistribution. Status: resolved-by-fact: Natural Earth raster data is in the public domain (naturalearthdata.com terms of use), and the Natural Earth II tile set ships inside the Apache-2.0 CesiumJS kit.

## Why a new spec

`OVERSTORY-CITYHOST` hosts the city package (a vendored engine behind a gateway). The earth app is a first-party page over arbora's served operations with its own renderer; the contracts differ enough to own separately while sharing the envelope contract.

## Scope and interfaces

Owned: the earth app's route, surface, transport, Cesium loader and page. Contracts: the served `world.*` envelopes (arbora), the app surface contract (`src/lib/apps/contract.ts`), the shared invoke client (`src/lib/arbora-api/invoke.ts`). Non-goals: any server route, any store, any token in the repository, any person concept.
