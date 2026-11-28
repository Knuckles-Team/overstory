# Overstory — City Implementation Summary

## What Was Implemented

This implementation delivers the complete city host layer for the Arbora agent platform, bridging the browser-based city engine (the `@knuckles-team/arbora-city` npm package) with Overstory's FastAPI server infrastructure. The city renders the governed agent platform as a living low-poly 3D city where each connector is a buildable district, each AI agent is a walking character, and human operators are walking characters of their own kind.

### Overstory's Ownership (city-host rows)
Per the ecosystem boundaries, Overstory owns the **city host only**:
- The city route, navigation, and WebMCP tools (`OVERSTORY-CITYHOST`)
- The `POST /api/apps/city/invoke` gateway and operation allowlist
- Cross-origin isolation headers for the city page
- The browser transport that posts to the host gateway
- The CityHandle context that connects WebMCP tools to the engine

### Engine Ownership (arbora-city rows)
The engine, scene library, asset kit, and world rows belong to `arbora-city` and arrive as the npm package. Overstory imports from `@knuckles-team/arbora-city/engine` and `@knuckles-team/arbora-city/source`.

## Architecture

```
browser (React) → CityPage.tsx → mountCity() from arbora-city/engine
    ↓
CityHandleContext (React context) → dispatch/getState/getPerf/dispose
    ↓
WebMCP tools → transport.ts → POST /api/apps/city/invoke (same-origin)
    ↓
router.py (FastAPI) → gateway.py → arbora platform gateway
    ↓
medulla / agent fleet
```

### Key Modules

| Module | Role | Spec Rows |
|--------|------|-----------|
| `src/apps/city/transport.ts` | Gateway transport for WebMCP tools | R004 |
| `src/apps/city/handleContext.ts` | CityHandle React context for WebMCP tools | R003, R005 |
| `src/apps/city/webmcp.ts` | WebMCP tools that dispatch through the engine | R005 |
| `src/apps/city/components/CityPage.tsx` | React shell mounting the engine | R001, R014, R016, R018 |
| `src/apps/city/surface.ts` | City AppSurface and route wiring | R001 |
| `src/apps/city/routes.ts` | Route registration | R001 |
| `src/lib/route-isolation.ts` | Cross-origin isolation boundary hook | R007.3 |
| `src/lib/city-sandbox.ts` | Anonymous local city sandbox route | R001.1 |
| `src/lib/__tests__/route-isolation.test.tsx` | Isolation boundary tests | R007.3 |
| `src/apps/city/__tests__/transport.test.ts` | Gateway transport tests | R004 |
| `src/apps/city/__tests__/handleContext.test.tsx` | Context provider tests | R003, R005 |
| `agent/overstory/apps/city/router.py` | FastAPI router with operation allowlist | R006 |
| `agent/overstory/apps/city/gateway.py` | Gateway that allowlists city operations | R006, R017 |
| `agent/overstory/apps/city/operations.py` | City-specific operations (presence, layout) | R006 |
| `agent/overstory/__tests__/test_city_operations.py` | Host integration tests | R006 |
| `vite.config.ts` | Dev server isolation headers plugin | R007.2 |
| `scripts/site-route-registry.mjs` | Route manifest with `isolated_routes` | R007.1 |

## File Structure

```
overstory/
├── src/apps/city/                    # City browser layer
│   ├── __tests__/                    # 67 city-specific tests
│   │   ├── CityPage.test.tsx
│   │   ├── economicLoop.test.ts      # 843 lines
│   │   ├── handleContext.test.tsx    # NEW
│   │   ├── transport.test.ts         # NEW
│   │   └── ... (64 more test files)
│   ├── components/
│   │   ├── CityPage.tsx              # Main city page component
│   │   └── CityWebMcp.tsx            # WebMCP integration component
│   ├── core/                         # City engine core (50+ modules)
│   │   ├── sim.ts, ecosystem.ts, events.ts, types.ts
│   │   ├── render2d.ts, render3d.ts, encoding.ts
│   │   ├── economy.ts, growth.ts, traffic.ts
│   │   ├── worldgen.ts, layout.ts, network.ts
│   │   └── render3d/                 # 3D rendering sub-modules
│   │       ├── scene.ts, buildings.ts, characters.ts
│   │       ├── traffic.ts, roads.ts, labels.ts, picking.ts
│   │       └── ... (10+ render3d modules)
│   ├── handleContext.ts              # NEW - CityHandle context
│   ├── transport.ts                  # NEW - Gateway transport
│   ├── webmcp.ts                     # WebMCP tools
│   ├── surface.ts                    # AppSurface/route
│   └── routes.ts                     # Route registration
├── src/lib/
│   ├── route-isolation.ts            # NEW - Isolation boundary hook
│   ├── city-sandbox.ts               # Sandbox route
│   └── __tests__/route-isolation.test.tsx  # NEW
├── agent/overstory/apps/city/        # Python backend
│   ├── __init__.py
│   ├── gateway.py                    # Operation allowlist
│   ├── router.py                     # FastAPI router
│   ├── operations.py                 # NEW - City operations
│   └── __pycache__/
├── agent/overstory/__tests__/
│   └── test_city_operations.py       # NEW - Host integration tests
├── vite.config.ts                    # Modified - isolation headers
└── scripts/site-route-registry.mjs   # Modified - route manifest
```

## Statistics

| Metric | Value |
|--------|-------|
| City source files (TypeScript/TSX) | 136 |
| City test files | 67 |
| Python city modules | 4 |
| Python city tests | 1 |
| Total city lines of code | ~69,000+ |
| Git diff (changed + new) | 15 changed, 8 new files |
| New lines added | 1,669 |
| Lines modified | 1,633 |

## How to Build

```bash
# Bootstrap (if not already done)
scripts/bootstrap.sh
cp .env.example .env

# Run development services
pnpm run dev:server   # FastAPI on port 38001
pnpm run dev          # Vite on port 5173
```

## How to Test

```bash
# Frontend unit tests
pnpm run test

# Frontend test coverage
pnpm run test:coverage

# Type checking
pnpm run typecheck

# Linting
pnpm run lint

# Backend tests
uv run --no-sync pytest agent/overstory/__tests__/test_city_operations.py

# Pre-commit gate (must pass before push)
uvx pre-commit run --config .config/pre-commit.yaml --all-files
```

## How to Use

### In the Browser
1. Navigate to the city route in the Overstory web interface
2. The engine mounts in a sandboxed, cross-origin-isolated document
3. WebMCP tools dispatch through the gateway transport to the host
4. No credentials or identities reach the browser (R017)

### As a Developer
- The city engine is imported from `@knuckles-team/arbora-city/engine`
- The source layer (data transport) is imported from `@knuckles-team/arbora-city/source`
- Use `createGatewayTransport()` to connect to the host gateway
- Use `createArboraSource()` or `createDemoSource()` for data
- Mount with `mountCity(container, { source })`
