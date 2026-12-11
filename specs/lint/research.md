# OVERSTORY-LINT — Research

## Grounding

- Entry point: `eslint.config.ts:151` registers the three rule families over `src/**/*.{ts,tsx}`.
- Raw-HTML rule: `eslint.config.ts:161` sets `react/no-danger` to `error` for `OVERSTORY-LINT-R001.1`.
- Effect rule registration: `eslint.config.ts:169` sets `overstory/effect-cleanup` to `error` for `OVERSTORY-LINT-R001.2`.
- Effect rule module: `src/lib/eslint/effect-cleanup.ts:155` defines the rule and reports at `src/lib/eslint/effect-cleanup.ts:183`.
- Default-export clause: `eslint.config.ts:177` sets the `ExportDefaultDeclaration` selector to `warn` for `OVERSTORY-LINT-R001.3`.
- Declaration-file override: `eslint.config.ts:188` turns the clause off for `src/**/*.d.ts`.
- Bound tests: `src/lib/eslint/__tests__/effect-cleanup.test.ts:33`, `src/lib/eslint/__tests__/effect-cleanup.test.ts:65` and `src/lib/eslint/__tests__/effect-cleanup.test.ts:230`.
- Existing rows: `OVERSTORY-LINT-R001`, `OVERSTORY-LINT-R001.1`, `OVERSTORY-LINT-R001.2` and `OVERSTORY-LINT-R001.3`.
- Cross-repo row: `PIPE-TS-LINT-R001` defines the shared lint preset contract, found with the spec index.

## Assumptions

- A-1: The whole-repository sweep found no raw-HTML injection and no leaking effect. Status: resolved-by-fact `eslint.config.ts:161`. Decision: both families stay at `error`.
- A-2: Lint rules carry no upper-snake refusal code. Status: decided D-1. Decision: the rows state `Refuses: none.` and the lint message names the refusal.
- A-3: The effect rule reports at each registration call. Status: resolved-by-fact `src/lib/eslint/effect-cleanup.ts:183`. Decision: the row text says each registration, not the effect.

## Gap sweep

- crud: n/a: the spec adds no stored data
- consumers: OVERSTORY-LINT-R001
- config: OVERSTORY-LINT-R001.3
- docs: n/a: the lint messages and the fixture pair in test-spec.md document each family
- observability: n/a: a lint run prints its own report and the files it scanned
- security-privacy: OVERSTORY-LINT-R001.1
- performance: n/a: lint cost scales with source size and no row adds a budget
- deploy: n/a: the configuration ships with the repository and has no deployment
- non-goals: OVERSTORY-LINT-R001.3

## Contradictions

- same-repo: none found against the other rows of this repository
- cross-repo-index: none found; `PIPE-TS-LINT-R001` gives the shared contract and these rows set only overstory severities
- constitution: none found
- ecosystem-boundaries: none found
- C-1: Row `OVERSTORY-LINT-R001.2` said the run fails at the effect, while the rule reports at each registration. Resolution: resolved `src/lib/eslint/effect-cleanup.ts:183`.

## Decisions

- D-1: A refusal code needs an underscore, and a lint rule has none, so lint rows use `Refuses: none.` The Outcome and the matrix cells name the lint report.

## Alternatives

- Fail the whole run on default exports now. Rejected: the sweep measured existing default exports, so the clause starts at `warn` with a burn-down ledger.
- Write a custom raw-HTML rule. Rejected: the bundled `react/no-danger` rule already covers the attribute.

## Review

- Author: spec-readiness author agent OV-B
- Reviewer: independent review lane (spec-review), 2026-12-11
- R-1: Verified every grounding cite against the code: `eslint.config.ts:151` scopes the three families to `src/**/*.{ts,tsx}`, `:161` sets `react/no-danger` to `error`, `:169` sets `overstory/effect-cleanup` to `error`, `:177` carries the `ExportDefaultDeclaration` selector inside a `warn` clause, `:188` turns the clause off for `src/**/*.d.ts`; `effect-cleanup.ts:155` defines the rule and `:183` reports at each registration. Closed by: OVERSTORY-LINT-R001
- R-2: Every test binding exists: the `react/no-danger (HTML rendering safety)` block at `effect-cleanup.test.ts:33`, the `overstory/effect-cleanup (effect cleanup)` block at `:65` with its known-bad, clean and documented-limitations sub-blocks, and the `named exports (default-export refusal)` block at `:230`. The bound tests cover every case T-002 and T-003 name. Closed by: OVERSTORY-LINT-R001.2
- R-3: The resolutions hold: A-1's both-families-at-`error` posture matches `:161` and `:169`, A-3's report-at-registration wording matches `effect-cleanup.ts:183`, D-1's `Refuses: none.` rows match the config (no refusal codes), and R001.3's `warn` plus burn-down ledger matches the config comment and the override block. Closed by: OVERSTORY-LINT-R001.3
- R-4: The cross-repo row `PIPE-TS-LINT-R001` is in the spec index under the pipelines repository, so the shared-contract citation stands. Closed by: decided D-1
- Hand-checked so far: all 4 rows of this directory (R001, R001.1, R001.2, R001.3), the refusal posture of every row, and every grounding cite and test name.

- Independent review (independent review lane (spec-review), 2026-12-11): mechanically verified all 4 rows against the code at the branch tip — every cited `file:line`, `file::symbol` and bound-test path resolves and each computed delivery_state is plausible — and deep-checked all of them semantically (Trigger/Outcome/Refuses vs implementation; bound tests assert the outcome, not just imports).
- No untrue row found: the semantic deep-check and the mechanical pass over every row agree with the code; the readiness lane's closures stand.
