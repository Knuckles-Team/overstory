# OVERSTORY-LINT — Test specification

Governing spec: [spec.md](spec.md).

| Test ID | Requirement | Level | Setup and input | Expected observation | Evidence |
|---|---|---|---|---|---|
| T-001 | `OVERSTORY-LINT-R001.1` | Rule unit | A component that sets the raw-HTML injection point, plus a component that renders ordinary markup and a sanitized renderer | The injection point reports one error at the element; the clean components are silent for the family. | `src/lib/eslint/__tests__/effect-cleanup.test.ts` (HTML-safety block) |
| T-002 | `OVERSTORY-LINT-R001.2` | Rule unit | Effects that register a listener, a subscription and a repeating timer without a cleanup; an effect with two registrations; a bare return; a nested setup; and clean effects that return a teardown, a named cleanup, a disposed handle or a cleared timer; plus a by-reference callback and a concise-body arrow | Each registering effect without a cleanup reports at the effect and names the registration; each cleanup or non-registering effect is silent; the two documented limitations stay silent by refusal, not by a missed leak. | `src/lib/eslint/__tests__/effect-cleanup.test.ts::overstory/effect-cleanup (effect cleanup)` |
| T-003 | `OVERSTORY-LINT-R001.3` | Rule unit | A default-exported function declaration and a default-exported expression; a named export and a named re-export | The default exports report and ask for a named export; the named forms are silent. | `src/lib/eslint/__tests__/effect-cleanup.test.ts` (named-exports block) |
| T-004 | `OVERSTORY-LINT-R001.1` | Configuration and fixture | A known-bad fixture that default-exports, registers a listener without cleanup and sets the injection point, beside a clean fixture that does none of these, linted through the repository configuration | The run reports all three families on the known-bad file and stays silent on the clean file; the fixtures are removed before the change lands. | Recorded fixture pair; `pnpm exec eslint` over the fixture files |
| T-005 | `OVERSTORY-LINT-R001.2` | Whole-repository sweep | `pnpm exec eslint src` over the full source tree | The run states the files it scanned, reports zero errors for the raw-HTML and effect-cleanup families, and reports the measured default-export count as warnings; an empty universe would fail. | `pnpm exec eslint src` output recorded at the change |

## Negative and boundary cases

A rule that has not been proved to fail on a known-bad input is not trusted; its pass does not count. A lint run over an empty universe fails, because a pass over nothing is not a pass. The effect-cleanup rule refuses to guess: a callback passed by reference and a concise-body arrow are documented limitations, and a real leak hidden behind them is the runtime companion test's job, not a silent static pass. The named-exports clause never becomes a self-updating baseline: its `warn` posture carries a counted burn-down ledger that flips it to `error`.

## Quality and release proof

Run `pnpm run typecheck`, `pnpm exec eslint src`, `pnpm exec vitest run src/lib/eslint` and `pnpm run build`. The whole-repository lint run is the gate that states the files it scanned; the rule unit test proves each family fails on a known-bad input. Run `pre-commit run --config .config/pre-commit.yaml --all-files` and hosted CI on the exact commit. Record the commit, the CI URL and the sweep outcome as evidence.
