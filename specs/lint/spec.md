# OVERSTORY-LINT — Frontend lint rule families

Owner: overstory. Cross-repo IDs: none — this spec is self-contained; it composes the fleet's shared TypeScript lint preset contract, which the pipelines repository publishes for provenance.
Public provenance: the rows of this spec hold all required detail; no private document or local workspace path is needed to build or check it.

## Delivery mapping

Component: Repository lint configuration and the effect-cleanup rule module
Part: webui.lint — Frontend lint
Depends-on: none. The shared preset contract is referenced for provenance, not depended on at row level; every row is provable inside this repository.
References: [ts-lint-preset](https://github.com/Knuckles-Team/pipelines/blob/main/reference/ts-lint-preset.md)
Code: ../../eslint.config.ts ../../src/lib/eslint/effect-cleanup.ts ../../src/lib/eslint/__tests__/effect-cleanup.test.ts

## User Scenarios & Testing

A contributor changes browser code. The repository's lint configuration refuses three classes of defect at the point of change, before review: markup that injects raw HTML, an effect that registers a listener, subscription or timer without returning a cleanup, and a module that default-exports instead of naming its symbol. Every rule is proved to fail on a known-bad input before its pass is trusted, and a lint run states the files it scanned; a run over an empty universe fails. This spec owns enforcement of these families in the repository lint configuration. The shared contract defines the fleet-wide shape; the severities and the burn-down ledger recorded here are overstory's own.

### User Story 1 - Raw HTML is refused (Priority: P1)

A contributor writes a component. If it renders untrusted markup through the raw-HTML injection point, the lint run fails the change and names the file and line.

**Acceptance Scenarios**:

1. **Given** a component that sets the raw-HTML injection point, **When** the contributor lints, **Then** the run reports an error at that element and the change does not pass.
2. **Given** a component that renders ordinary markup or a sanitized renderer, **When** the contributor lints, **Then** the run is silent for this family.

### User Story 2 - An effect cleans up what it registers (Priority: P1)

A contributor adds an effect. If the effect registers a listener, a subscription or a repeating timer and returns no cleanup, the lint run fails the change.

**Acceptance Scenarios**:

1. **Given** an effect that registers a listener and returns no cleanup, **When** the contributor lints, **Then** the run reports an error at the effect and names the registration.
2. **Given** an effect that returns a teardown, cancels the subscription or clears the timer, **When** the contributor lints, **Then** the run is silent for this family.

### User Story 3 - Modules export named symbols (Priority: P2)

A contributor adds a module. If it default-exports, the lint run reports it so the symbol is exported by name instead.

**Acceptance Scenarios**:

1. **Given** a module with a default export, **When** the contributor lints, **Then** the run reports the declaration and asks for a named export.
2. **Given** a module that exports its symbols by name, **When** the contributor lints, **Then** the run is silent for this family.
3. **Given** a declaration file that uses `export default` for module augmentation, **When** the contributor lints, **Then** the run stays silent, because the named-exports clause does not bind declaration files.

### Edge Cases

- An empty lint universe fails: a run that scans no files is not a pass.
- A known-bad fixture proves each rule fires; the fixture is removed before the change lands, so a pass is never trusted on an unproven rule.
- The effect-cleanup rule refuses to guess: a callback passed by reference and a concise-body arrow are documented limitations, not silent passes of a real leak.
- A clause with zero measured debt lands at `error`; a clause carrying measured debt starts at `warn` with a counted burn-down ledger that flips it to `error`.

## Requirements

- **FR-001**: The repository refuses raw-HTML injection, leaks from effects that register without cleanup, and default exports. Rows: `OVERSTORY-LINT-R001`, `OVERSTORY-LINT-R001.1`, `OVERSTORY-LINT-R001.2`, `OVERSTORY-LINT-R001.3`.

## Success Criteria

- **SC-001**: A known-bad fixture for each family fails the lint run, and the clean fixture passes it. Rows: `OVERSTORY-LINT-R001.1`, `OVERSTORY-LINT-R001.2`, `OVERSTORY-LINT-R001.3`.
- **SC-002**: A whole-repository lint run states the files it scanned and reports zero errors for the two zero-debt families. Rows: `OVERSTORY-LINT-R001.1`, `OVERSTORY-LINT-R001.2`.

## Assumptions

- The repository's strict type-checked lint baseline is intact and does not regress; the new families add rules without turning an existing pass into a failure.
- A lint run has no `--max-warnings`, so a `warn` clause does not fail the run; the burn-down ledger, not the run, owns the flip to `error`.

## Why a new spec

No existing overstory spec owns the lint configuration or the rule families it enforces. The design-system and feature specs consume the lint baseline; none defines it. This spec is the owner of the frontend lint contract for the three highest-value rule families.

## Scope and interfaces

Owned: the lint configuration blocks that register the three families, the effect-cleanup rule module and its unit test, and the severities and burn-down ledger recorded here. Not owned: the fleet-wide preset shape (the shared contract), the accessibility rule posture (recorded in the lint configuration as its own ledger), and any runtime leak test beyond the documented companion. The configuration holds no application code and no write path.

## Traceability

| Label | Rows | Design section | Test ID | Evidence |
|---|---|---|---|---|
| FR-001 | `OVERSTORY-LINT-R001.1` | plan.md#rule-families | T-001 |  |
| FR-001 | `OVERSTORY-LINT-R001.2` | plan.md#rule-families | T-002 |  |
| FR-001 | `OVERSTORY-LINT-R001.3` | plan.md#rule-families | T-003 |  |
| SC-001 | `OVERSTORY-LINT-R001.1` | plan.md#proof-rules | T-004 |  |
| SC-002 | `OVERSTORY-LINT-R001.2` | plan.md#proof-rules | T-005 |  |
