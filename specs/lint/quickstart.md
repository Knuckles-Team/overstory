# OVERSTORY-LINT quickstart

Run the proofs from the repository root.

## Rule unit tests

```bash
pnpm exec vitest run src/lib/eslint
```

Expected: the effect-cleanup rule test passes; each family proves a known-bad input fails and a clean input passes.

## Whole-repository lint sweep

```bash
pnpm exec eslint src
```

Expected: the run states the files it scanned, reports zero errors for the raw-HTML and effect-cleanup families, and reports the measured default-export count as warnings. A run over an empty universe fails.

## Type check and build

```bash
pnpm run typecheck
pnpm run build
```

Expected: the strict type-checked baseline is intact; the rule module and its test type-check and build.
