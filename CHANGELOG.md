# Changelog

All notable changes to this repository will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this repository adheres to [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

#### City Host Infrastructure (OVERSTORY-CITYHOST)

- **Gateway transport layer** (`src/apps/city/transport.ts`)
  - Posts to `POST /api/apps/city/invoke` with `{ op, params }`
  - Handles HTTP 200, 503, 504, 401, 403, 409, 422 with typed errors
  - Uses `credentials: 'same-origin'` and `X-Requested-With: overstory` header
  - Spec: OVERSTORY-CITYHOST-R004

- **CityHandle React context** (`src/apps/city/handleContext.ts`)
  - Provides `dispatch()`, `getState()`, `getPerf()`, `dispose()` via context
  - `useCityHandle()` hook for consuming in components
  - Spec: OVERSTORY-CITYHOST-R003, OVERSTORY-CITYHOST-R005

- **Cross-origin isolation boundary hook** (`src/lib/route-isolation.ts`)
  - Watches navigation between routes with different `isolation` settings
  - Reloads the document via `window.location.assign` when crossing boundary
  - Ensures the city page loads as an isolated document, other pages do not
  - Spec: OVERSTORY-CITYHOST-R007.3

- **Anonymous local city sandbox** (`src/lib/city-sandbox.ts`)
  - Provides a local sandbox route posture for the city
  - Browser-local WebMCP registration without auth
  - Spec: OVERSTORY-CITYHOST-R001.1

- **City operations module** (`agent/overstory/apps/city/operations.py`)
  - Presence heartbeat and read operations
  - Fleet city presence operations (503 on absence, polling client)
  - Layout override operations
  - Spec: OVERSTORY-CITYHOST-R006, OVERSTORY-CITYHOST-R006.1

#### Tests

- **Gateway transport tests** (`src/apps/city/__tests__/transport.test.ts`)
  - HTTP 200, 503, 504, 401, 403, 422, network failure paths
  - Content-type validation, error body extraction

- **CityHandle context tests** (`src/apps/city/__tests__/handleContext.test.tsx`)
  - Provider mount, context consumption, error on missing provider

- **Route isolation tests** (`src/lib/__tests__/route-isolation.test.tsx`)
  - Boundary crossing detection, navigation reload

- **Host integration tests** (`agent/overstory/__tests__/test_city_operations.py`)
  - Presence heartbeat, layout operations, gateway behavior

### Modified

- **FastAPI router** (`agent/overstory/apps/city/router.py`)
  - `build_city_router()` with operation allowlist from gateway
  - GET `/status`, POST `/invoke` endpoint
  - Load operations from gateway allowlist or serve from pack catalog

- **Gateway** (`agent/overstory/apps/city/gateway.py`)
  - City operation allowlist management
  - Fleet city presence with cancellation-safe single-flight
  - Principal- and tenant-scoped fleet cache
  - Layout override storage and retrieval
  - No credential or identity exposure to browser (R017)

- **Vite config** (`vite.config.ts`)
  - Dev server plugin for cross-origin isolation headers (COOP, COEP)
  - Reads `isolated_routes` from SPA route manifest
  - Applies headers only to matching HTML responses

- **Route registry** (`scripts/site-route-registry.mjs`)
  - Marks the city route as isolated in the manifest

- **CityPage component** (`src/apps/city/components/CityPage.tsx`)
  - Engine mounting, WebMCP integration, unmount safety
  - Mode: live fleet with simulated fallback
  - Lazy and lightweight loading
  - 3D/2D view parity
  - Color-managed 3D contrast
  - Performance budgets and FPS reporting

- **Economic loop** (`src/apps/city/__tests__/economicLoop.test.ts`)
  - Comprehensive economic system tests (843 lines)

- **Package.json**
  - Added `@knuckles-team/arbora-city` dependency
  - Added `city:kit` script for asset kit extraction

- **Server** (`agent/overstory/server.py`)
  - City route registration
  - Gateway integration

- **Python init** (`agent/overstory/apps/city/__init__.py`)
  - City app package initialization

### Security

- Cross-origin isolation boundary between city and non-city routes (R007)
- No credentials or identities reach the browser (R017)
- Gateway transport uses `same-origin` credentials only
- Operation allowlist restricts gateway access

### Architecture

- Overstory owns the city host: route, navigation, WebMCP tools, gateway, isolation
- Engine and world belong to `arbora-city` npm package (imported)
- Data flow: React → CityHandle → WebMCP → transport → FastAPI → arbora gateway
