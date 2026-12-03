# Overstory constitution

This repository inherits the [organization constitution](https://github.com/Knuckles-Team/pipelines/blob/main/.specify/memory/constitution.md) version 1.6.0. Every article of that constitution applies here. This file adds only the rules and limits of this repository.

**Inherits**: organization constitution v1.6.0 | **Version**: 2.0.0 | **Ratified**: 2026-10-31 | **Last amended**: 2026-12-03

## Organization standards

- [Spec standard](https://github.com/Knuckles-Team/pipelines/blob/main/reference/spec-standard.md): one owning spec per capability, computed states, `Spec:` trailers.
- [Ecosystem boundaries](https://github.com/Knuckles-Team/pipelines/blob/main/reference/ecosystem-boundaries.md): which repository owns which requirement.
- [Wording standard](https://github.com/Knuckles-Team/pipelines/blob/main/reference/ste.md): sentences of 20 words or fewer, with `must`, `should`, or `may`.

## Repository articles

### R-I. The browser shows; arbora decides

Overstory presents and takes input. It reads data and sends commands only through the arbora client. It computes no decision and imports no engine, harness or other interface package.

**Enforced by:** [Ecosystem boundaries](https://github.com/Knuckles-Team/pipelines/blob/main/reference/ecosystem-boundaries.md), overstory row and forbidden-import matrix.

**Plan check:** Does every data access in the change go through the arbora client?

### R-II. No fabricated data in the interface

A view shows real served data or an honest empty, loading or error state. It never shows invented values.

**Enforced by:** Pre-commit hook `no-fabrication-gate` (`scripts/no_fabrication_gate.mjs`).

**Plan check:** Does each new view show served data or an honest state?

### R-III. The frontend type-checks, lints and builds

The TypeScript sources pass the type check, lint and build before a change lands.

**Enforced by:** Pre-commit hooks `typecheck`, `lint`, `eslint-staged` and `pnpm-build`; `eslint.config.ts` and `tsconfig.json`.

**Plan check:** Does the change pass the type check, lint and build?

### R-IV. The full operator surface is WebMCP

Every operator-facing capability of an app must be exposed as a WebMCP tool. City building, navigation and view control are no exception. The tools register on the app's own page and retire with it. They dispatch through the same action seam as the UI. A capability reachable only from the UI is incomplete.

**Enforced by:** the app surface's `webmcpPageIds` declaration, the per-app bound tests (tool surface, registration, dispatch parity) and the plan check below.

**Plan check:** For every new operator-facing capability, does a WebMCP tool reach it through the same dispatch as the UI?

### R-V. The city engine belongs to arbora-city

The city engine, its scene library, its asset kit and its world rows are owned by the arbora-city repository and reach overstory as the `arbora-city` package. Overstory owns only the host: the route and surface, the navigation, the WebMCP tools, the gateway that carries the package's listed Arbora operations, and the response headers that isolate the city page. No new engine, scene or kit work lands in `src/apps/city/core/`, `src/lib/scene3d/` or `scripts/asset-kit/`; it goes to arbora-city's specs. The cutover row deletes those paths.

**Enforced by:** OVERSTORY-CITYHOST-R008 and its bound test `scripts/city-cutover.test.mjs`.

**Plan check:** Does this change touch engine, scene or kit code? If so, is it filed in arbora-city instead?

### Game principles (the city)

The game principles of the city live in the [arbora-city constitution](https://github.com/Knuckles-Team/arbora-city/blob/main/.specify/memory/constitution.md). They bind the engine there, not the host here.

## Repository limits

This repository sets no numeric limit of its own. It follows the organization limits table.

Amend this file in a reviewed change. State the impact in the pull request. When the organization constitution changes its version, update the **Inherits** line in the same change.
