# Seam: running agents

Provider: arbora ARBORA-CAPACITY-R755
Consumer: overstory OVERSTORY-DASH-R017
Provider: arbora ARBORA-CAPACITY-R756
Consumer: overstory OVERSTORY-DASH-R017

## Wire shape

The panel reads a page of agents and sends a control with the id of one agent and an idempotency key.

## Refusal codes

The view shows the code of the operation unchanged and adds none.

## Authoritative types

The answer models of arbora own the types. The client holds no copy.

## Test vectors

`src/components/dashboards/__tests__/FleetPanel.test.tsx` (planned).
