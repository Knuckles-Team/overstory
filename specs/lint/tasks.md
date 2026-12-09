# OVERSTORY-LINT — Implementation tasks

Governing spec: [spec.md](spec.md). Design: [plan.md](plan.md). Rows: [requirements.md](requirements.md).

Each task line reads `- [x] T001 [P] [US1] <ID>-R012.4 description`. The task number and the row ID are required.
`[P]` marks a task that may run in parallel. `[US1]` names the user story. Order tasks producer first.

- [x] T001 [US1] OVERSTORY-LINT-R001 Frontend lint rule families (rollup).
- [x] T002 [P] [US1] OVERSTORY-LINT-R001.1 Raw-HTML injection is refused.
- [x] T003 [P] [US2] OVERSTORY-LINT-R001.2 An effect that registers without a cleanup is refused.
- [x] T004 [P] [US3] OVERSTORY-LINT-R001.3 A module default-export is reported.

The effect-cleanup rule module `src/lib/eslint/effect-cleanup.ts` is the producer for `.2`; it is type-checked and linted like any other src file, and its unit test `src/lib/eslint/__tests__/effect-cleanup.test.ts` binds the three families to their rows. The lint configuration `eslint.config.ts` registers the three families over the src TypeScript and TSX sources, with a declaration-file override for the named-exports clause. Severity follows the ledger rule: the two zero-debt families land at `error`, the default-export clause starts at `warn` with a counted burn-down ledger. The known-bad and clean fixture pair is recorded in test-spec.md and removed before the change lands.
