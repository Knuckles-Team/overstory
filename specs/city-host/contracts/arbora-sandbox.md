# Contract: the sandbox stack the city host runs against

Seam between the Arbora sandbox command and the overstory city host.

Provider: arbora ARBORA-DEPLOY-R019.7
Provider: arbora ARBORA-DEPLOY-R019.9
Consumer: overstory OVERSTORY-CITYHOST-R009

## Wire shape

- `arbora-sandbox up` starts the host in explicit no-auth mode on loopback with a sandbox principal bound.
- The host reaches the sandbox Arbora through `POST /api/apps/city/invoke`.
- `arbora-sandbox drive <scenario>` replays the arbora-city scenario format through real Arbora operations and fixture connector events. The host reads the result through the same gateway.
- `arbora-sandbox down` stops every process of the stack and deletes its store.

## Refusal codes

- `CITY_SANDBOX_NOT_LOOPBACK`: the host refuses the no-auth mode on a listener that is not loopback.
- `SANDBOX_CITY_ROUTE_UNAVAILABLE`, `SCENARIO_INVALID`, `SCENARIO_ROLE_ABSENT`: from the Arbora side.

## Authoritative types

The scenario schema of arbora-city and the allowlist file `city-operations.json`.

## Test vectors

`e2e/city-sandbox-stack.browser.ts`.
