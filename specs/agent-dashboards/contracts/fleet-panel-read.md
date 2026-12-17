# Seam: fleet panel read

Provider: arbora ARBORA-CAPACITY-R755
Consumer: overstory OVERSTORY-DASH-R017

## Wire shape

Arbora serves one operation returning every running agent with its run identity, stage and budget draw (`ARBORA-CAPACITY-R755`), the single source the terminal UI and the fleet panels consume. Overstory's fleet panel type calls it through the shared client (`src/lib/arbora-api/invoke.ts`) and renders one row per running agent (`OVERSTORY-DASH-R017`); no view composes itself from private state. An empty fleet answers the empty set and the panel renders the honest empty state.

## Refusal codes

No new codes on this seam: the panel renders the read's refusals as states like every other panel (`SUBJECT_ACCESS_DENIED`, `PRINCIPAL_NOT_ALLOWED` follow the caller's verified identity); the read's own refusals are the capacity module's.

## Authoritative types

The answer type carrying agent id, run id, stage and budget draw per running agent is arbora's (`ARBORA-CAPACITY-R755`); the rendered panel is overstory's (`FleetPanel`).

## Test vectors

`src/components/dashboards/__tests__/FleetPanel.test.tsx::FleetPanel` (planned) proves the panel; arbora proves the served read in its fleet suite.
