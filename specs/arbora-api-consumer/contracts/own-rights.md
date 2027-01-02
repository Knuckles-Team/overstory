# Seam: what a person may do

Provider: arbora ARBORA-IDENTITY-R050.6
Provider: arbora ARBORA-IDENTITY-R050.7
Consumer: overstory OVERSTORY-API-R012.53
Consumer: overstory OVERSTORY-API-R012.54
Consumer: overstory OVERSTORY-API-R012.55

## Wire shape

`identity.self.get` takes `all` and answers `user`, `rights`, `roles` (`person`, `editor`, `administrator`), `approver` and, with `all`, `others`: `op`, `summary` and `who` (`editor`, `administrator`, `approver`, `nobody`).

## Refusal codes

`SCOPE_REQUIRED`.

## Authoritative types

Arbora is authoritative for every right. The app keeps the last answer and nothing else.

## Test vectors

`src/__tests__/own-rights.test.tsx` reads these shapes.
