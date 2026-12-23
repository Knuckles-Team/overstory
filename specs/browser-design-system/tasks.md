# Design-system delivery

**States:** SPECIFIED → BUILDING → BUILT → ACCEPTED. Current: **SPECIFIED**; no full three-journey acceptance evidence is recorded.

- [x] T001 OVERSTORY-DESIGN-R002 Inventory tokens and primitives on current main; publish the local token/interaction contract with light/dark values.
- [ ] T002 OVERSTORY-DESIGN-R002 Build synthetic chat, Atlas and operational-form fixtures and capture baseline viewport matrix. Progress: `e2e/design-baseline.browser.ts` captures synthetic chat, Atlas and an operational form at the six viewports in light and dark, hashes each image into a manifest bound to the commit, and CI uploads it as the `design-baseline` artifact. Baseline captured on every run; the reviewed comparison stays manual.
- [ ] T003 OVERSTORY-DESIGN-R002 Audit WCAG 2.2 AA, keyboard, screen reader, responsive and reduced-motion behavior; rank defects by user impact.
- [ ] T004 OVERSTORY-DESIGN-R002 Repair defects by reusing existing components, including distinct repeated-filter labels and mobile wrapping.
- [ ] T005 OVERSTORY-DESIGN-R002 Run tests/quality gates and capture after screenshots on exact commit; verify no telemetry, duplicate primitives or unlicensed text. Progress: `e2e/design-baseline.browser.ts` captures synthetic chat, Atlas and an operational form at the six viewports in light and dark, hashes each image into a manifest bound to the commit, and CI uploads it as the `design-baseline` artifact. Open: the reviewed before/after comparison on the exact commit.
- [ ] T006 OVERSTORY-DESIGN-R002 Attach merged commit, CI artifact digests and manual review, then mark ACCEPTED only if every listed test passes. Progress: the `design-baseline` CI artifact carries the commit and image digests; acceptance needs the merged-commit run and the manual review, so this row stays open.

No task above names a requirement ID individually; together they must close every ID in [requirements.md](requirements.md) — `OVERSTORY-DESIGN-R001`, `OVERSTORY-DESIGN-R002`, `OVERSTORY-DESIGN-R003`, `OVERSTORY-DESIGN-R004`, `OVERSTORY-DESIGN-R005`, `OVERSTORY-DESIGN-R006`, `OVERSTORY-DESIGN-R007`, `OVERSTORY-DESIGN-R008`, `OVERSTORY-DESIGN-R009`.

## Duplicate-primitive and telemetry audit (OVERSTORY-DESIGN-R007)

- [x] T007 OVERSTORY-DESIGN-R007 Add `src/components/ui/__tests__/no-duplicate-primitives.test.ts`: every exported primitive name in `src/components/ui/` resolves to exactly one file. Also assert that no telemetry/analytics/session-replay dependency is declared in `package.json` (OVERSTORY-DESIGN-R007).

## Strict style policy (OVERSTORY-DESIGN-R008, OVERSTORY-DESIGN-R009)

- [x] T008 OVERSTORY-DESIGN-R008 Self-host Inter and remove the remote font import (OVERSTORY-DESIGN-R008).
- [x] T009 OVERSTORY-DESIGN-R009 Add a per-document style nonce to `SecurityHeadersMiddleware` with tests (OVERSTORY-DESIGN-R009).
- [x] T010 OVERSTORY-DESIGN-R009 Pass the nonce to Radix Select and ScrollArea, and to react-remove-scroll through `__webpack_nonce__` (OVERSTORY-DESIGN-R009).
- [x] T011 OVERSTORY-DESIGN-R009 Patch out the sonner runtime style injection and import its bundled stylesheet (OVERSTORY-DESIGN-R009).
- [x] T012 OVERSTORY-DESIGN-R008 Add the browser probe as an e2e test that fails on any `securitypolicyviolation` event (OVERSTORY-DESIGN-R008, OVERSTORY-DESIGN-R009). Bound test: `e2e/strict-style-policy.browser.ts`.
- [x] T013 OVERSTORY-DESIGN-R008 Open a dialog, a select and a toast under the probe; the shell-only probe covers load-time injectors only.
- [x] T014 OVERSTORY-DESIGN-R009 Remove the `script-src` `eval` violation in the `api-validation` chunk; this is outside OVERSTORY-DESIGN-R009 scope.
- [ ] T015 OVERSTORY-DESIGN-R008 Rebuild the served bundle on the deployment host after merge.

## Responsive workspace extension: implementation and evidence open

- [x] T016 OVERSTORY-DESIGN-R002.1 Add container-width panes and bounded reading widths to Work, Explore and Operate under OVERSTORY-DESIGN-R002.1. Add keyboard-operable optional context disclosures. This is partial delivery.
- [ ] T017 OVERSTORY-DESIGN-R002.1 Complete screenshot/task review and attach merged-revision acceptance evidence. Progress: `e2e/design-baseline.browser.ts` captures synthetic chat, Atlas and an operational form at the six viewports in light and dark, hashes each image into a manifest bound to the commit, and CI uploads it as the `design-baseline` artifact. Open: the reviewed screenshot and task review on the merged revision.
- [ ] T018 OVERSTORY-DESIGN-R004.1 Implement full mobile and arbitrary-aspect feature parity. Run the planned acceptance in test-spec.md. Attach the exact merged revision and evidence. No runtime result is claimed by this specification. Progress: `e2e/responsive-route-matrix.browser.ts` runs every registered route across the six viewport shapes in the `workspace-browser` job; no route keeps the desktop-only gate (`workspace.ide` passes with an in-memory storage fallback and notice). Each route declares its primary `actions` in the registry and the matrix asserts each control is visible and enabled at every viewport. Open: exact merged revision and evidence, generated intermediate dimensions and reviewed screenshots.
- [x] T019 OVERSTORY-DESIGN-R004.2 Add retained workspace visual-viewport sizing, safe-area padding and deferred focused-control reveal under OVERSTORY-DESIGN-R004.2. This is partial delivery.
- [ ] T020 OVERSTORY-DESIGN-R004.2 Complete fold, native keyboard, 200-percent browser zoom, stream and graph acceptance. Attach the exact merged revision and evidence.
- [ ] T021 OVERSTORY-DESIGN-R005.1 Implement accessible interruptible semantic zoom. Run the planned acceptance in test-spec.md. Attach the exact merged revision and evidence. No runtime result is claimed by this specification.
- [ ] T022 OVERSTORY-DESIGN-R010 Implement measured performance under representative load. Run the planned acceptance in test-spec.md. Attach the exact merged revision and evidence. No runtime result is claimed by this specification.

## Workspace density validation

On the topic worktree based on `4879ff7c79c4ff2ff84722ae61c717d423fe425e`:

- Workspace component regression suite: 12 files, 93 tests passed.
- `pnpm run typecheck`: passed.
- `pnpm run build`: passed, including regeneration of packaged frontend assets.
- `workspace-density.spec.ts`: passed in Chromium with reduced motion, six
  viewport screenshots and constrained container geometry.
- `mkdocs build --strict`: passed.

These receipts cover partial layout work under OVERSTORY-DESIGN-R002.1. The full
requirement remains open. They do not establish all-route mobile parity, real-service task completion, manual
screen-reader acceptance, semantic zoom, or release acceptance. The generated
status remains authoritative after merge; no status file is hand-edited.

## Partial viewport continuity evidence

The retained workspace boundary sizes to the visual viewport at normal scale.
It preserves mounted editors and reveals focus after resized scroll areas settle.
Pinch zoom keeps the existing layout. Short viewports can scroll the workspace
chrome and task area instead of reducing the task area to zero.

Validation on the topic branch based on `3d49ff399e1653c8b68689544a1b5f1699e7b4b4`:

- Workspace component suite: 13 files, 95 tests passed.
- Two rendered query journeys passed in Chromium with reduced motion.
  Native viewport resize and simulated keyboard occlusion retain drafts and pending results.
- Three existing Work browser journeys passed, including task inspection and cancellation review.
- Typecheck, focused ESLint, production asset regeneration and strict documentation build passed.

This is partial OVERSTORY-DESIGN-R004.2 evidence. Native soft-keyboard, fold-device,
200-percent browser zoom, stream and graph journeys, manual accessibility and
live-provider acceptance remain open. Synthetic identity and API responses do
not establish authenticated service acceptance.

## Browser zoom and keyboard continuation

- [x] T023 OVERSTORY-DESIGN-R004.2.1 Reserve scroll range and focus clearance for the former floating assistant trigger in Explore and Operate. The native-assistant continuation supersedes that exclusion with normal document flow.
- [ ] T024 OVERSTORY-DESIGN-R004.2 Complete OVERSTORY-DESIGN-R004.2 acceptance across all workspace journeys and native devices.

The native Chromium zoom regression reproduces a partially obscured Run Query
button before this repair. It uses Tab, Shift+Tab, Enter and Space to edit,
submit, inspect results and return to the retained draft. Browser zoom is set
to 200 percent in a fresh profile. The test records the browser zoom value,
doubled pixel ratio, halved CSS viewport width and unchanged visual-viewport scale.
This is partial evidence; the full requirement remains open. It does not establish physical fold-device, native soft-keyboard, manual screen-reader or live-service acceptance.

## Loaded destination branch delivery

- [x] T025 OVERSTORY-DESIGN-R005.1 Present the existing validated command catalog as native DOM branches and a flat searchable list.
- [x] T026 OVERSTORY-DESIGN-R005.1 Nest only confirmed fleet capabilities and selected-trace nodes beneath their loaded parents.
- [x] T027 OVERSTORY-DESIGN-R005.1 Restore breadcrumb focus, retain the branch while searching, and retire unavailable entries.
- [ ] T028 OVERSTORY-DESIGN-R005.1 Complete `OVERSTORY-APPS-R046.2.2` and OVERSTORY-DESIGN-R005.1 acceptance across deepest dynamic leaves, real touch, manual screen readers and installed providers.

This bounded source implementation uses main `c5c8ce0a3b5b9a09f30c5f9098a83407be396c22`.
Branch drill-in is instantaneous native DOM navigation, not camera animation.
It adds no browser-history entries until a destination is selected. The existing
catalog bounds and typed dispatchers remain authoritative. It does not migrate
legacy pages, infer backend relationships or complete the broad parent rows.


Validation on this branch:

- Workspace component suite: 14 files, 101 tests passed.
- Branch browser journeys: 2 passed, with normal and reduced motion across four viewport shapes.
- Existing viewport continuity journeys: 2 passed, including simulated keyboard occlusion.
- Native Chromium 200-percent zoom journeys: 3 passed at 1280, 640 and 740 physical pixels.
- Production asset regeneration, TypeScript compilation and strict documentation build passed.

The browser fixtures supply synthetic identity and API responses. They are not
live-provider or manual screen-reader acceptance. Earlier runs exposed hidden
focus after dialog resize and animation settling. The shared viewport hook now
repairs both cases. The final browser chain ran on unchanged source.

Rendered captures use synthetic fleet data. The desktop capture is
`branches-1440x900.png`, SHA-256 `1a697b1fe14272569417f50929f08d02d6b62ed0b8aa6b5a15624b1eb481480d`.
The narrow capture is `branches-320x740.png`, SHA-256
`31e22b9af6b865d0b056c13e8a4ab15161cbafe1e38328172122c9d5f4873ad3`.
The browser test writes these files into its configured output directory.


## Glass class retirement

- [x] T029 OVERSTORY-DESIGN-R002.1.1 Add glass to the provider theme type and retire its root class when selection changes.
- [x] T030 OVERSTORY-DESIGN-R002.1.1 Exercise repeated light, dark and both system-preference transitions with four mounted regression cases.
- [ ] T031 OVERSTORY-DESIGN-R002.1.1 Resolve the reported native glass task contrast gap with rendered regression evidence.

All four mounted cases failed before class cleanup and passed after it.
This result does not prove native task contrast or complete OVERSTORY-DESIGN-R002 acceptance.

## Palette cancellation focus

- [x] T032 OVERSTORY-DESIGN-R005.1 Reproduce shortcut Escape, shortcut Close and desktop-to-narrow hidden-trigger failures in mounted Radix tests.
- [x] T033 OVERSTORY-DESIGN-R005.1 Restore a reachable opener or visible More summary without reopening the compact disclosure.
- [x] T034 OVERSTORY-DESIGN-R005.1 Cover removed opener and native destination focus preservation in mounted tests.
- [x] T035 OVERSTORY-DESIGN-R005.1 Run the focused three-theme rendered cancellation cases on a supported browser runner.

The three original mounted cases failed before the repair and passed afterward.
All six new mounted cases and thirteen existing command tests passed locally.
This evidence leaves native glass text contrast and broader design acceptance open.


## Hosted palette and native contrast evidence

The Ubuntu Chromium job on source `07138071486168669dbc7887591a08a4eaec630e` passed all three palette cancellation cases.
Its light and dark identity journeys passed. Glass failed the native route description at 4.3300:1 against a 4.5:1 target.
An alpha-aware token regression reproduced the insufficient glass muted-text contrast locally before the token change.
The repair brightens only the glass muted-text token; dark and light palettes remain unchanged.
Rendered confirmation of this repair remains pending. No whole-theme or full accessibility acceptance follows from this focused evidence.


## Hosted drag actionability

The hosted run on `db91e9ad7aecdc25ca85c2c6d56b134aea455a4c` passed glass identity and native text readability.
Dark identity and all three palette cancellation cases also passed.
Light stopped at the pointer-resize assertion: the expected 14-rem width remained 22 rem.
The fixture now waits for a stable, actionable separator after keyboard resizing before beginning the raw drag.
It retains the same 14-rem result and preference-persistence assertions. Fresh full-matrix confirmation remains pending.

## Documentation screenshot refresh

- [x] T036 OVERSTORY-DESIGN-R011 qualify all six synthetic workspace captures in hosted Chromium and inspect the actual pixels.
- [x] T037 OVERSTORY-DESIGN-R011 import the six reviewed PNGs and provenance; update README/docs images and pass the integrity command.
- [x] T038 OVERSTORY-DESIGN-R011 qualify the published asset head with hosted lint, tests, hooks and browser verification.

Hosted [run 40120522758](https://github.com/Knuckles-Team/overstory/actions/runs/40120522758)
passed all six captures, the screenshot contract tests, and the existing identity/catalog browser journeys.
The downloaded artifact passed archive digest verification. Pixel review covered all six PNGs before import.
The clean rendered source is `167797965f7942f6849e44201fbb081f93ed37f1`, the Actions merge of `caf326ad` onto `99c31995`.
The light-theme images use Linux Chromium 156.0.8078.4 and the fixed `workspace-docs-v1` fixture.
Visible text and controls were readable with no unexpected overlap, horizontal clipping, loading state or error alert.
Narrow views show their initial viewport; scrollable panels continue below it.
The manifest and six image digests pass `pnpm screenshots:check`.

Local Chromium cannot start in this environment. Full local ESLint hit the memory limit; hosted qualification was explicitly approved.
Asset head `033e3154911e595f7bf899cc6274cdee8a97964c` passed
[run 40121492380](https://github.com/Knuckles-Team/overstory/actions/runs/40121492380), including full lint/typecheck, PR tests, hooks, Python compatibility and browser verification.
A second artifact reproduced five PNGs byte-for-byte. Operate wide differed only at 20 border pixels by one RGB level, with no content or layout change.
Pixel review confirmed the second output. No bit-exact cross-run rasterization guarantee is made.
Only R011 qualifies for delivery; final PR validation and review remain merge requirements.
This bounded workflow does not complete the earlier design requirements.

## Canopy Glass continuation

- [x] T039 OVERSTORY-DESIGN-R002.1.1 Define OVERSTORY-DESIGN-R002.1.1/R004.1.1/R005.2 and the original material, expanded-header, density, motion and fallback contract before runtime changes.
- [ ] T040 OVERSTORY-DESIGN-R002.1.1 Implement shared token/material and compact/comfortable appearance behavior; qualify actual contrast, coarse-pointer sizing and storage fallback. Progress: `e2e/shell-responsive.browser.ts` asserts every shared button and input keeps a 44 px target under a coarse pointer, and the denied-storage fallback is covered by `ThemeProvider.test.tsx`. Open: composited contrast evidence and compact/comfortable captures on the merged commit.
- [ ] T041 OVERSTORY-DESIGN-R004.1.1 Implement full-width visible context/search/action rows and optional real detail; qualify resize, map sizing, focus, zoom and retained drafts. Progress: the 320 px context trail no longer runs under the assistant and appearance controls (`src/components/WorkspaceNavigation.tsx`); `e2e/responsive-header.browser.ts` fails on overlap at all six viewports and `e2e/shell-responsive.browser.ts` keeps a chat draft through resizing. Open: map sizing, focus and zoom qualification.
- [ ] T042 OVERSTORY-DESIGN-R005.2 Implement interruptible state-linked motion and system/in-app reduced effects; qualify initial paint, repeated input, cancellation and idle behavior.
- [ ] T043 OVERSTORY-DESIGN-R002.1.1 Record exact source, scoped validation results and reviewed rendered artifacts for `OVERSTORY-APPS-R049.2.1`. Never mark a planned browser test as passed.
- [ ] T044 OVERSTORY-DESIGN-R002 Complete graph, editor, run, administration, authentication and remaining route theme/state/accessibility rollout.
- [ ] T045 OVERSTORY-DESIGN-R004.1 Complete all-route mobile, arbitrary-aspect, native zoom/keyboard/fold, touch and manual screen-reader acceptance.
- [ ] T046 OVERSTORY-DESIGN-R010 Qualify declared representative loads, interaction/frame budgets, memory/idle behavior and constrained-device fallback.
- [ ] T047 OVERSTORY-DESIGN-R002.1.2 Complete capability migration, measured redesign and composed-provider acceptance under `OVERSTORY-APPS-R049.1.2`, `OVERSTORY-APPS-R049.2` and `OVERSTORY-APPS-R050`.

This section records specification work only. Local implementation and synthetic
source/browser results must be recorded separately when available. Earlier hosted
screenshots and compact-header receipts remain historical, not Canopy Glass
acceptance. No broader completion follows from the shared-shell/Explore slice.

## Viewport continuity evidence partition

- [x] T048 OVERSTORY-DESIGN-R004.2.1 Retain the existing bounded viewport and query source evidence.
- [ ] T049 OVERSTORY-DESIGN-R004.2.1 Qualify compact native chat after the enlarged-text clipping repair; retain actual browser captures.
- [ ] T050 OVERSTORY-DESIGN-R004.2.2 Complete every remaining parent obligation with exact-candidate browser and native-device evidence.

R004.2 remains open until both children meet their complete criteria.
The residual child retains fold, native keyboard, safe-area, stream, graph and all-surface continuity acceptance.
Do not infer that authored test bindings complete those journeys.

## Retained acceptance ledger correction

- [ ] T051 OVERSTORY-DESIGN-R002.1.2 Complete the remaining density, hierarchy, token documentation and contrast acceptance inherited from R002/R002.1.
- [ ] T052 OVERSTORY-DESIGN-R004.1.2 Complete the remaining all-route/action responsive acceptance inherited from R004.1.

The original parent obligations and qualified source-child receipts remain intact.
The generated ancestor state must remain open while either retained acceptance child remains open.
Metadata guard tests preserve this distinction; they are not feature-acceptance evidence.

## Context-aware wallpaper delivery

- [ ] T053 OVERSTORY-DESIGN-R005.3 Add context/manual scene selection through the existing provider and shared frame. Qualify Canopy/Fluid first, then evidence-bound connector roots, harness trunk and knowledge branches/leaves. Progress: the pure evidence gate `acceptWallpaperEvidence` (`src/components/workspace/wallpaperEvidence.ts`) refuses missing, unknown, unrelated, stale, future, duplicate and out-of-order records (`wallpaperEvidence.test.ts::wallpaper_evidence`). Open: no Arbora event or relationship read feeds it yet, so no scene consumes it.
- [ ] T054 OVERSTORY-DESIGN-R005.4 Add wallpaper motion controls and lifecycle safeguards. Prove reduction, interruption, contrast and static fallback through real controls. Record exact-candidate R010 resource evidence without closing broader acceptance.
- [ ] T055 OVERSTORY-DESIGN-R005.5 Add opt-in weather following and labelled manual previews after the scene proof. Qualify provider/location scope, freshness states and glass-safe effects. Keep default idle tests and all broader acceptance open.

## Named palette source continuation

- Extended R002.1.1 before implementation; reused the colorizer and legacy accent
  storage rather than adding another theme wrapper or preference store.
- Added seven named Settings choices, bounded shared state/focus tokens, green
  reset and material/accessibility fallbacks. Semantic statuses stay independent.
- Scoped deterministic token, colorizer, Settings/provider and consent tests pass.
  Exact-candidate browser gallery and aggregate gates remain outstanding; this
  bounded implementation does not close parent design acceptance.

### Route-derived scene follow-on

- [x] T056 OVERSTORY-DESIGN-R005.3 Extend R005.3 through the existing appearance selector and canonical route ID, preserving manual overrides and Off by default.
- [x] T057 OVERSTORY-DESIGN-R005.3.1 Add scoped mapping, static lifecycle and manual override coverage.
- [ ] T058 OVERSTORY-DESIGN-R005.3.1 Qualify exact-head rendered navigation, draft retention and unchanged default glass in hosted browser CI before merge.
- [ ] T059 OVERSTORY-DESIGN-R010 Keep evidence-bound activity and broader R010 performance acceptance open; page selection alone supplies neither.

- [x] T060 OVERSTORY-DESIGN-R005.3.1 Implement route-derived selection and manual overrides; exact-head hosted qualification remains required.
- [ ] T061 OVERSTORY-DESIGN-R005.3.2 Connect current Arbora evidence before adding activity or topology; qualify all rejection cases.

## Overstory documentation capture refresh

- OVERSTORY-DESIGN-R011: Import the six successful synthetic browser captures from
  CI run `40230399141`, artifact `12613176256`. The recorded clean source is
  `aeb9d63307a363027d6c0f022297232f1bdac632`, the tested merge of final naming
  head `8cb5d30ae7490fa5cf25e7b8630c723d0505b395` with `e310d997`.
- Review all six initial viewports. Preserve shared README/gallery asset paths,
  original PNG digests and the lossless Knowledge WebP delivery receipt.
  All delivered images remain below one million bytes and match captured pixels.
- This refresh illustrates the branded interface. It does not establish live
  provider availability or close broader design acceptance.

## Row coverage

- [x] T062 OVERSTORY-DESIGN-R001 implement and prove: Design guidance distilled into component system and skills
- [x] T063 OVERSTORY-DESIGN-R003 implement and prove: Controls have accessible names and visible focus
- [x] T064 OVERSTORY-DESIGN-R006 implement and prove: Status states are distinguishable by text, not only color
- [ ] T065 OVERSTORY-DESIGN-R012 implement and prove: 3D scene fidelity language
- [ ] T066 OVERSTORY-DESIGN-R012.1 implement and prove: Lighting and image pipeline
- [ ] T067 OVERSTORY-DESIGN-R012.2 implement and prove: Surfaces are materials, not colours
- [ ] T068 OVERSTORY-DESIGN-R012.3 implement and prove: No dead space
- [ ] T069 OVERSTORY-DESIGN-R012.4 implement and prove: Characters are alive
- [ ] T070 OVERSTORY-DESIGN-R012.5 implement and prove: The world reacts
- [ ] T071 OVERSTORY-DESIGN-R012.6 implement and prove: Roads are a network the operator can shape
- [ ] T072 OVERSTORY-DESIGN-R012.7 implement and prove: Legible at every zoom
- [ ] T073 OVERSTORY-DESIGN-R012.8 implement and prove: One art direction
- [ ] T074 OVERSTORY-DESIGN-R012.9 implement and prove: Fidelity is measured, not asserted
- [ ] T075 OVERSTORY-DESIGN-R012.10 implement and prove: An agent-driven asset pipeline contributors can run

## Brand color and composer tools menu (OVERSTORY-DESIGN-R013, OVERSTORY-DESIGN-R014)

- [x] T076 OVERSTORY-DESIGN-R013 Set the default primary, sidebar-primary and button-primary tokens to `#04bd88` with the dark foreground in `src/index.css`; keep custom palette foregrounds; update `docs/design-system.md` and the token audit.
- [x] T077 OVERSTORY-DESIGN-R014 Extract `ToolsMenu` to `src/components/ToolsMenu.tsx`, add `DropdownMenuSwitchItem` to `src/components/ui/dropdown-menu.tsx`, and bind `src/components/__tests__/ToolsMenu.test.tsx`.

## Professional cross-domain interface

- [ ] T078 OVERSTORY-DESIGN-R002.2 Add the type, spacing, radius, elevation, motion and target roles to `src/index.css`; replace gradient headings; bind the token test.
- [ ] T079 OVERSTORY-DESIGN-R002.3 Make content glass tokens opaque, raise the chrome backing, limit blur to image backdrops and bind the contrast tests.
- [ ] T080 [P] OVERSTORY-DESIGN-R002.5 Add the more-contrast media block and its token test.
- [ ] T081 [P] OVERSTORY-DESIGN-R002.6 Add tabular numerals, the reading measure and `formatTimestamp`; adopt it in the Operate readiness panel.
- [ ] T082 OVERSTORY-DESIGN-R005.6 Add the `plain` scene default, move background choices under an Advanced disclosure and remove decorative motion.
- [ ] T083 OVERSTORY-DESIGN-R002.4 Add `DOMAIN_THEMES`, the `data-domain` attribute and the Settings choice.
- [ ] T084 OVERSTORY-DESIGN-R003.1 Add palette keyboard selection, actions, recents and saved views.
- [ ] T085 [P] OVERSTORY-DESIGN-R003.2 Add the shortcut registry, the go-to sequences and the sheet.
- [ ] T086 [P] OVERSTORY-DESIGN-R006.1 Add `undoable` and adopt it for removing a saved view.
- [ ] T090 OVERSTORY-DESIGN-R006.1 Replace the remaining confirmations for reversible actions, starting with disabling an MCP server in `SkillsView`.
- [ ] T087 [P] OVERSTORY-DESIGN-R006.2 Add saved views and the Explore Save view control.
- [ ] T088 OVERSTORY-DESIGN-R003.3 Fix the reported names and colors; bind the per-screen accessibility run.
- [ ] T089 OVERSTORY-DESIGN-R010.1 Bind the workspace budgets and fix any regression in the owning component.
- [x] T091 OVERSTORY-DESIGN-R015.1 Extract the current `src/index.css` `:root` and `.dark` declarations into the canonical `packages/design-tokens/tokens.json` source and bind the source audit.
- [x] T092 OVERSTORY-DESIGN-R015.2 Write `scripts/design-tokens.mjs` (generate, check, subset), rewrite the `src/index.css` marker region from it, and wire `tokens:check` into the build and the pre-commit hooks.
- [x] T093 OVERSTORY-DESIGN-R015.3 Ship `packages/design-tokens/package.json` and `README.md` so `@knuckles-team/arbora-design-tokens` exports the JSON source, the CSS, the terminal map and the typed module.
- [x] T094 OVERSTORY-DESIGN-R015.4 Document the web, mobile, desktop and terminal subsets and the per-colour 256 fallbacks in the package README; bind the subset command.
- [x] T095 OVERSTORY-DESIGN-R015.5 Support namespaced extension files through `--extend` with group and name collision refusal; bind the merge test.
- [x] T096 OVERSTORY-DESIGN-R015.3 Rename the package to `@knuckles-team/arbora-design-tokens`, move the compiled module to pack-time build output (`prepack` runs `tokens:compile`, `dist/` stays gitignored and is never committed), and rebuild the package audit to assemble the pack tree in a temporary directory and verify the exports resolve.
- [x] T097 [US1] OVERSTORY-DESIGN-R015.6 Wire `.github/workflows/design-tokens-release.yml` so a `design-tokens-v<version>` tag publishes the package through the shared npm lane from a GitHub-hosted job with provenance; bind the workflow-structure test.
- [x] T098 [US1] OVERSTORY-DESIGN-R015.7 Add the biome hue families, surface and ink ramps, series colours and the feature-motion scale to the token source and regenerate; bind the source test.
- [ ] T099 [US1] OVERSTORY-DESIGN-R016 Show and choose the setting.
  - Files: new: `src/components/chat/ReasoningPicker.tsx`, `src/components/views/LLMTemplatesView.tsx`, new: `src/components/chat/__tests__/ReasoningPicker.test.tsx`.
  - Outcome: The test must show a model of each form, one with unknown controls, a refused value and an answer with two attempts.
  - Refusal triggers: REASONING_VALUE_UNKNOWN, REASONING_VALUE_FORBIDDEN.
  - Accept: `pytest src/components/chat/__tests__/ReasoningPicker.test.tsx::offers the values of the model -q`.
