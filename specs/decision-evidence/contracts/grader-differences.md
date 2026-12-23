# Seam: differences between graders

Provider: arbora ARBORA-OPS-R929.1
Consumer: overstory OVERSTORY-DECIDE-R014

## Wire shape

The view reads a page of records and sends the id of a record, the chosen verdict and an idempotency key.

## Refusal codes

The view shows the code of the operation unchanged and adds none.

## Authoritative types

The answer models of arbora own the types. The client holds no copy.

## Test vectors

`src/components/views/__tests__/DisagreementReview.test.tsx` (planned).
