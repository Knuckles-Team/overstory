# Seam: apps

Provider: arbora ARBORA-OPS-R861.11
Consumer: overstory OVERSTORY-DASH-R018
Provider: arbora ARBORA-OPS-R861.16
Consumer: overstory OVERSTORY-DASH-R019
Provider: arbora ARBORA-OPS-R861.12
Consumer: overstory OVERSTORY-DASH-R021
Provider: scion-sdk SCION-CONNECTOR-BUILDER-R065.6
Consumer: overstory OVERSTORY-DASH-R022

## Wire shape

The operations `apps.*` and the session of an app. One stored description holds the blocks; each front door reads it and shows or names every block.

## Refusal codes

A front door shows the code of the operation unchanged and adds none.

## Authoritative types

The description of an app in scion-sdk and the answer models of arbora own the types. A front door holds no copy.

## Test vectors

`src/components/apps/__tests__/AppsView.test.tsx` (planned).
