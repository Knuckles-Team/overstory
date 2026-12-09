# OVERSTORY-LINT — Implementation plan

Governing spec: [spec.md](spec.md). Rows: [requirements.md](requirements.md).

## Summary

The repository lint configuration enforces three frontend rule families over the src TypeScript and TSX sources. Two families ride existing rule engines (a React plugin rule for raw-HTML injection; a built-in restricted-syntax clause for default exports). The third is the repository's own behaviour-keyed rule module, written in TypeScript inside the type-checked source tree so the rule itself is linted and type-checked like any other src file, and covered by a unit test that binds it to its row. The live caller is the CI lint step; the existing owner is `eslint.config.ts`; the reuse candidates are the installed React lint plugin and ESLint's built-in `no-restricted-syntax`.

## Technical Context

- **Language/Version**: TypeScript with React; ESLint 9 flat config
- **Primary Dependencies**: The existing lint baseline, a React lint plugin, and the repository's own rule module
- **Storage**: N/A. The configuration holds no durable store.
- **Testing**: Vitest unit tests driving the real ESLint rule engine, plus recorded known-bad and clean fixtures
- **Target Platform**: Modern browsers; the lint run is a build-time gate
- **Project Type**: Web
- **Performance Goals**: N/A. The lint run is a gate, not a runtime path.
- **Constraints**: The strict type-checked baseline stays intact; the new families add rules without regressing an existing pass. No `--max-warnings`, so a `warn` clause does not fail the run.
- **Scale/Scope**: The rows of requirements.md.

## Constitution Check

- **Article R-I. The browser shows; arbora decides**: Pass. The configuration holds no application code and decides nothing at runtime.
- **Article R-II. No fabricated data in the interface**: Pass. The rules report real defects; the effect-cleanup rule refuses to guess and documents what it cannot see.
- **Article R-III. The frontend type-checks, lints and builds**: Pass. This spec owns the lint clause of that article; the build contract lists the commands below.
- **Article R-IV. The full operator surface is WebMCP**: Pass. The configuration adds no operator surface.
- **Article R-V. The city engine belongs to arbora-city**: Pass. The configuration touches no city code.

## Project Structure

```text
eslint.config.ts                                  existing — registers the three families
src/lib/eslint/effect-cleanup.ts                  new — the effect-cleanup rule module
src/lib/eslint/__tests__/effect-cleanup.test.ts   new — the rule's unit test
package.json                                      existing — the React lint plugin dependency
pnpm-lock.yaml                                    existing — the locked dependency graph
```

## Phase 0: Research

No unknowns; no research.md. The rule behaviour, the measured debt counts and the severity decisions are recorded in requirements.md and proved in test-spec.md.

## Phase 1: Design

Architecture, ownership, dependency direction and failure modes for the three families.

### Rule families

The configuration registers the three families over `src/**/*.{ts,tsx}`:

1. **Raw-HTML injection** (`OVERSTORY-LINT-R001.1`) — a React plugin rule at `error`. The injection point is the only place untrusted markup reaches the DOM unescaped; refusing it removes the class of defect. The whole-repository sweep measured zero uses in src, so the clause carries no debt and lands at `error`.
2. **Effect cleanup** (`OVERSTORY-LINT-R001.2`) — the repository's own rule at `error`. An effect that registers a listener, subscription or repeating timer must return a cleanup; a leak outlives the component and is invisible at runtime. The rule walks each effect body (`useEffect` and `useLayoutEffect`, including the namespace-member form), records every registration, and reports when the effect's own return statement is not a cleanup. The whole-repository sweep measured zero leaks, so the clause carries no debt and lands at `error`.
3. **Named exports** (`OVERSTORY-LINT-R001.3`) — a built-in restricted-syntax clause at `warn`. A default export defeats named-import consistency; the repo carries a measured count of them today, so the clause starts at `warn` with a counted burn-down ledger. Declaration files legitimately use `export default` for module augmentation, so a later override block turns the clause off for them.

Severity follows one rule: a clause with zero measured debt lands at `error`; a clause carrying measured debt starts at `warn` with a ledger (an owner and a review-by date) that flips it to `error`. The ledger is a counted, reviewed commitment — never a self-updating baseline and never an exemption list.

### Design answers

The seven design answers:

- **Owner.** Overstory owns the lint configuration and the effect-cleanup rule module. The fleet's shared preset contract defines the fleet-wide shape, but the rows here own enforcement in this repository.
- **Cohesion.** The lint configuration lives in `eslint.config.ts` at the repository root. The rule module and its unit test live together under `src/lib/eslint/`. The proof fixtures and the sweep outcome are recorded in test-spec.md.
- **Dependency direction.** The lint configuration depends on the rule module by import and on the React lint plugin by devDependency. The rule module depends only on ESLint's types. No runtime source file depends on the lint configuration.
- **Interface depth.** The rule module exposes one rule object whose `create` walks the effect body; the configuration exposes the three families as flat-config blocks. Each is a single deep interface, not a wide surface.
- **Special cases.** Declaration files (`.d.ts`) are exempt from the named-exports clause, because module augmentation legitimately uses `export default`. The effect-cleanup rule skips a concise-body arrow and a callback passed by reference; both are documented limitations, not silent passes of a real leak.
- **State.** The configuration and the rule hold no durable state. The burn-down ledger is a recorded, reviewed commitment, not runtime state.
- **Environment.** The lint run uses the repository's locked ESLint and configuration. Severity and debt counts are measured by `pnpm exec eslint src` at the change. The unit test drives ESLint's own `Linter` with a flat-config object.

### Proof rules

A rule is trusted only after it is proved to fail on a known-bad input. The proof is a fixture pair: a known-bad file that does the violating thing, and a clean file that does not. The run must report on the known-bad file and stay silent on the clean file, keyed on behaviour (the code does the violating thing), not on offsets. A lint run states the files it scanned; a run over an empty universe fails, because a pass over nothing is not a pass. The fixtures are removed before the change lands, so the committed tree stays clean while the proof is recorded in test-spec.md.

### Interfaces

The rule module exports one named rule object with a `meta` (type, schema, messages) and a `create` that walks the effect body. It is imported by the lint configuration with an explicit `.ts` extension, which the type-checked config loader resolves. The unit test drives the rules through ESLint's own `Linter` with a flat-config object, so the test exercises the real rule engine rather than a reimplementation. Each describe block binds to its row with a `// spec:` comment.

### Failure modes

The effect-cleanup rule refuses to guess: a callback passed by reference and a concise-body arrow are documented limitations, not silent passes of a real leak. A leak hidden behind them is the runtime companion test's job. The configuration adds no runtime path, so its only failure mode is a false pass on an unproven rule, which the proof rules forbid.

## Phase 2: Task approach

[tasks.md](tasks.md) is generated from the rows of requirements.md. The rollup `OVERSTORY-LINT-R001` is the producer task (T001), ordered first; its children `.1`, `.2`, `.3` (T002, T003, T004) follow, each tagged to its user story. The three children are independent rule families, so they run in parallel (`[P]`); the rollup is satisfied only when every child is satisfied.

## Complexity Tracking

None. Every constitution check passes; the change adds three lint clauses and one rule module with no violation and no rejected simpler alternative worth recording.

## Build contract

The change must meet the repository's real gates:

- **Type**: `pnpm run typecheck` (`tsc --noEmit`) passes; the rule module and its test are inside the type-checked source tree.
- **Lint**: `pnpm exec eslint` over the whole repository passes; the new families add rules without regressing an existing pass, and the rule module is linted by the repo's own strict config.
- **Test**: `pnpm exec vitest run src/lib/eslint` passes; each family proves a known-bad input fails and a clean input passes.
- **Build**: `pnpm run build` passes.
- **No scanner gaming**: no `eslint-disable`, no `@ts-ignore`, no exemption list and no self-updating baseline. The default-export clause's `warn` posture is a counted burn-down ledger, not a suppression.

## Production caller chain

The entrypoint is the CI lint step at `.github/workflows/ci.yml:395`, which runs `pre-commit run lint` (manual stage). The `lint` hook at `.config/pre-commit.yaml:199` invokes `pnpm exec eslint` over the whole repository. ESLint loads the flat config `eslint.config.ts`; the family block at `eslint.config.ts:140` registers the three rules over `src/**/*.{ts,tsx}`, and the effect-cleanup rule module is imported at `eslint.config.ts:13` from `src/lib/eslint/effect-cleanup.ts`. The owner of the behaviour is the lint configuration; the effect and persistence boundary is none, because this is a build-time gate with no runtime effect and no store. Obsolete paths to delete: none.

## Cross-repo seams

None. The spec is self-contained; the shared TypeScript lint preset contract the pipelines repository publishes is referenced for provenance, not depended on at row level, so no row here is owned by another repository and no `contracts/` document is required.
