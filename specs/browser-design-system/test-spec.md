# Design-system verification

## Loaded branch browsing regression

`WorkspaceCommandBranches.test.tsx` covers native links, confirmed relationship
grouping, breadcrumb focus and retirement, including retirement while hidden by
search. Run `corepack pnpm exec playwright test --config e2e/workspace-branches.config.ts`
for the rendered Operate journey with synthetic identity and fleet responses.
Check keyboard drill-in, immediate ancestor return, global search and branch restoration.
Check 44 CSS px targets, no horizontal overflow, native surface selection and real Back/Forward. Capture 320-by-740, 740-by-320, 1440-by-900 and 587-by-913
CSS px layouts under both motion preferences.

This is partial OVERSTORY-DESIGN-R005.1 evidence for loaded branches. No camera
animation or scaled screenshot is introduced. Full dynamic depth, real touch,
manual screen-reader, native-device and installed-provider acceptance remain open.

## General verification matrix

| Test | Fixture | Pass |
|---|---|---|
| Token contrast | Light/dark token table | Text and controls meet WCAG 2.2 AA contrast where applicable |
| Keyboard and focus | Chat, Atlas filter/query/result, operational form | Full task completion, visible focus, correct dialog focus restore |
| Accessible names | Repeated Atlas clauses and error forms | Unique names, associated errors, sensible announcements |
| Responsive | 320/375/768/1440px screenshots | No overflow or unreachable primary action |
| Motion and touch | Reduced-motion and touch profile | Equivalent action/feedback without gesture or animation |
| States | Loading/empty/stale/denied/error/success fixtures | Text distinctions, no color-only meaning |
| Reuse/privacy | Source/asset/dependency audit | No duplicate primitive, real-user data or telemetry request |
| Skill distillation | Compare each adopted rule with existing public skill and component ownership | Distinct rule has license record, owner, example and failing/passing UI check; duplicate names and copied text rejected |
| Strict style policy | Built bundle served by `SecurityHeadersMiddleware` in headless Chromium | No `securitypolicyviolation` event for `style-src-elem` or `font-src`; each document nonce differs (OVERSTORY-DESIGN-R008, OVERSTORY-DESIGN-R009) |
| Offline review | Run synthetic journeys with local networking only | Accessibility review completes without remote critique or telemetry |

Run `pnpm run typecheck`, `pnpm run test`, `pnpm run test:e2e`, `pnpm run build`, and `pre-commit run --config .config/pre-commit.yaml --all-files` on the exact commit. E2E provisions local fixtures and browser; no live hosted environment is required for a PR. CCCC's configured staged rule rejects new functions above cyclomatic 10/cognitive 15 and regressions. Use configured jscpd and Dupehound if available; missing configuration is a gap. KISS requires adapting existing components and tokens before adding a primitive. Record automated accessibility findings plus manual keyboard/screen-reader notes and screenshot artifact digests in `tasks.md`.

## Responsive workspace acceptance matrix

The following are planned tests, not existing receipts. Test every registered static destination and representative authorized/denied dynamic leaves, including nested leaves deeper than three levels. Generate action cases from the shared census rather than hand-picking top-level pages.

| Requirement | Required proof |
|---|---|
| OVERSTORY-DESIGN-R002.1 | Token/layout snapshots and task-completion review at the declared viewport matrix. |
| OVERSTORY-DESIGN-R004.1 | All-route/action coverage at 320 CSS px, narrow/tall, low-height landscape, 4:3,16:9,32:9 and generated intermediate dimensions; no unsupported/mobile-only omission. |
| OVERSTORY-DESIGN-R004.2 | Resize during form editing, stream updates and graph navigation. Test keyboard-open and 200-percent zoom states without lost state or unreachable controls. |
| OVERSTORY-DESIGN-R005.1 | Keyboard/screen-reader/touch and reduced-motion journeys through deepest fixtures, interrupted transition and focus restoration tests. |
| OVERSTORY-DESIGN-R010 | Reproducible load/interaction traces, memory/idle checks and budget assertions plus reduced-motion tests on the exact release candidate. |

Run each relevant journey with loading, empty, stale, denied, unavailable, validation error, success and in-flight cancellation fixtures. Use synthetic tenant data. No auth tokens, private reasoning, real account data or secrets may appear in screenshots, tool results or logs. Existing source and security gates remain mandatory.

## Workspace density regression

`e2e/workspace-density.spec.ts` drives the rendered Explore route with synthetic
identity and unavailable-service fixtures. Its earlier baseline checks a retained unsent query, keyboard disclosure focus, pane overflow and one/two-column geometry. That baseline enforced a 100rem maximum surface width at 320×740, 740×320, 1024×768, 1440×900, 2560×720 and 587×913. A 480px container inside a 1440px viewport proves the
layout depends on available workspace width. Screenshots and geometry are test
attachments. This is density evidence, not all-route parity, real-service
acceptance, screen-reader certification or semantic-zoom acceptance.

Run with `corepack pnpm exec playwright test --config e2e/workspace-layout.config.ts
e2e/workspace-density.spec.ts`. Existing Work, Explore and Operate rendered unit
suites cover retained actions and service states. The Canopy Glass children below
replace the maximum-width assumption for working lists, not bounded reading prose.

## Partial viewport continuity regression

Run `pnpm exec playwright test --config e2e/workspace-viewport.config.ts` for
the rendered Explore query journey. It edits a draft while a synthetic response is pending, then changes viewport dimensions. Keyboard actions inspect results and return to the retained editor. One case uses native Chromium viewport
resize; another simulates visual-viewport occlusion independently of layout
viewport size. Both use reduced motion. Neither establishes native soft-keyboard,
fold hardware, browser zoom or live-provider acceptance.

`WorkspaceViewport.test.tsx` covers retained selection/focus, pinch-zoom reflow
avoidance, fallback without VisualViewport, and listener cleanup. These tests
do not complete OVERSTORY-DESIGN-R004.2; its broader acceptance remains open.

## Native browser zoom regression

Run `pnpm exec playwright test --config e2e/workspace-zoom.config.ts` for actual
200-percent Chromium zoom. A permission-free local extension sets the browser
tab zoom in an isolated temporary profile. This does not simulate zoom through
CSS, device-scale emulation or pinch scaling. The test checks focus visibility
across each control's center and edges, keyboard query execution, result
inspection and retained edits. Window widths are 1280, 640 and 740 pixels.
Each journey uses reduced motion and synthetic identity/API responses.


## Persistent loaded workspace map evidence

Run `pnpm exec playwright test --config e2e/workspace-persistent.config.ts`.
The synthetic journey selects a fleet child and capability through the persistent map.
It checks URL state, Back/Forward, native task focus and retained unsent chat DOM.
Map/list presentation adds no history. Four viewports cover desktop, narrow, landscape and irregular dimensions.
Each viewport checks focused link hit targets with normal and reduced motion.
A separate isolated Chromium profile checks keyboard navigation at actual 200-percent tab zoom.
The browser extension sets native zoom; it does not emulate CSS scaling.
`WorkspaceFrame.test.tsx` checks callback retirement and stable task DOM across map and legacy layout changes.

This evidence supports partial OVERSTORY-APPS-R046, OVERSTORY-APPS-R049 and OVERSTORY-DESIGN-R002.1/R005.1 delivery.
The existing broad requirements and tasks remain open.
The map includes loaded admitted destinations, not every legacy capability or dynamic leaf.
Live authentication, installed providers, manual screen readers and physical fold hardware remain unverified.

The persistent-map keyboard matrix also covers filter, list selection, breadcrumb return and three Back/Forward cycles.
It runs at narrow width and native 200-percent zoom with normal and reduced motion.
Edge hit tests include the fixed assistant trigger and its animated halo.
The outer workspace scrollport reserves focus clearance when the persistent frame is active.
This supplements the existing four-viewport continuity journey, including short landscape.

## Scoped workspace identity evidence

Run `pnpm exec playwright test --config e2e/workspace-identity.config.ts`.
Assert the actual light, dark or glass root class before testing each theme.
Capture desktop and narrow layouts with a loaded selected capability.
Check rendered shell text contrast at 4.5:1 or greater, including the hovered current context.
Check that selected controls remain visible without frame overflow.
Run the persistent-map browser matrix for keyboard, history, reduced motion and native 200-percent zoom continuity.
The synthetic captures cover the owned shell, not a global theme audit or complete migration.
R002.1 and the broader design acceptance remain open.

Fresh 320-by-740 captures occur before focus or scroll, with the map initially closed.
Check at least 340 pixels of initial task height and visible header targets of at least 44 pixels.
Check initial visible readiness controls, then keyboard-reached fleet controls and bottom-scroll controls.
New main readiness content precedes the fleet filter; it is not forced above the fold.
Assert that the workspace viewport ends above the launcher's maximum halo extent.
Check assistant open/close layout and focus restoration, and full-height primary Work.
Expanded map controls retain native-zoom and reduced-motion coverage in the persistent browser matrix.
This evidence covers initial and tested focus/scroll states, not all provider content or manual accessibility.

The earlier compact-header baseline used the README PNG and one-row desktop geometry.
Canopy Glass supersedes that layout. Check the existing brand artwork loads and full-width header controls stay visible as rows wrap. The center must use released space.
Retain keyboard min/max rail sizing, pointer drag and persisted width checks.
Check reduced-motion animation removal and opaque forced-colors/reduced-transparency fallbacks.
Hit-test command-dialog close and assistant close controls above the shell header.
Unit tests cover retired portal slots, retained task identity and malformed or unavailable preference storage.
These checks do not establish live WebMCP, manual screen-reader, provider or complete migration acceptance.


## Native task contrast regression

Extend the existing identity journey under OVERSTORY-DESIGN-R002 and OVERSTORY-DESIGN-R002.1.
Measure native Operate headings, body text, labels, inputs, links and enabled buttons beside the shell.
Require at least six native task samples and a 4.5:1 contrast ratio for every sample.
Run light, dark and glass at the existing desktop and narrow widths.
This planned check does not establish browser acceptance or repair the reported glass contrast gap.

## Theme class retirement

`ThemeProvider.test.tsx` mounts the provider with a persisted glass preference.
Four cases switch repeatedly to light, dark, system-light and system-dark, then return to glass.
Each case requires exactly one theme class, persistent selection and preservation of unrelated root classes.
These mounted tests prove class retirement, not rendered palette contrast.

## Palette focus return

`WorkspacePaletteFocus.test.tsx` mounts the real Radix dialog and header disclosure.
Mock only layout rectangles because jsdom does not render responsive geometry.
Require native task focus after shortcut Escape and Close.
Require the visible command trigger after the original opener is removed or becomes hidden.
The expanded header must not require reopening More for command access.
A secondary utility disclosure retains its own explicit open state.
Selection must preserve focus assigned by the native destination.
The existing identity browser fixture adds light, dark and glass cancellation cases at 390 and 1440 pixels.
Extend those cases for shortcut, always-visible command trigger and desktop-to-narrow cancellation.
Cancellation preserves explicit utility disclosure state rather than opening a closed menu.
Mounted proof does not replace this pending rendered check or resolve native glass text contrast.

The PR-only `workspace-browser` CI job runs the existing focused identity configuration on Ubuntu Chromium.
It uses locked frontend dependencies, read-only repository permission and synthetic fixtures without live credentials.
The job includes native task readability assertions rather than excluding the known glass gap.
Its eventual rendered result must be recorded separately from local mounted test results.


## Translucent glass muted text

The token audit composites the glass page background over white before checking muted-text contrast at 4.5:1.
It reuses the existing OKLCH conversion and contrast helpers rather than treating the background as opaque.
The hosted identity journey remains the rendered check for native Operate descriptions and controls in each theme.

## Documentation screenshots

OVERSTORY-DESIGN-R011: run `pnpm screenshots:test` for fixture coverage and
manifest rejection of mismatched paths, dimensions, revisions, bytes and partial sets.
Run `pnpm screenshots:refresh` in Chromium, then `pnpm screenshots:check`.
The six captures assert loaded scene content, no alerts and no page overflow.
They reject external and unknown API requests. Inspect all six PNGs.
The provenance binds the source revision, viewport, theme, fixed synthetic fixture
and browser version to each image digest. Hosted artifacts must contain the
PNG files, not only attachment bodies. Full design acceptance remains open.

## Canopy Glass bounded-slice qualification

The following matrix is planned, not a receipt. Extend the existing provider,
workspace component and browser suites before claiming any listed result.

| Requirement | Proof seam | Required checks |
|---|---|---|
| OVERSTORY-DESIGN-R002.1.1 | `design-tokens.test.ts`, `ThemeProvider.test.tsx`, rendered identity/Explore journeys | Check light/dark/glass native and composited contrast. Cover hover/selected/focus states, higher-opacity glass reading surfaces and original logo. Test compact/comfortable persistence and invalid/blocked storage fallback. |
| OVERSTORY-DESIGN-R004.1.1 | `WorkspaceContextRail.test.tsx`, `WorkspaceFrame.test.tsx`, rendered identity/density journeys | Use one full-width header. Keep labelled contexts, current context, search and main actions visible without opening More. Reject capsule/max-width working gutters, overflow and duplicate navigation. Check useful map resizing and optional selected detail. |
| OVERSTORY-DESIGN-R005.2 | Provider/frame/palette tests and actual rendered motion checks | Check system reduced motion from first render and in-app reduction precedence. Exercise immediate state on repeated input and close/cancel during transition. Reject stale callback focus and idle decoration. Retain all text. |
| OVERSTORY-APPS-R049.2.1 | `ExploreWorkspace.test.tsx`, shell/query/palette suites and rendered Explore journey | Retain query/results through each detail tool. Cover return, real Back/Forward and resize. Reject placeholder inspectors and auth/tool authority changes. |

Cover 320×740, 390×844, 844×390, 768×1024, 1024×768, 1440×900,
1920×1080, 2560×720 and generated intermediate dimensions. Include a constrained
container, low-height viewport, actual 200-percent browser zoom, 200-percent text
enlargement and 400-percent zoom/reflow. Do not replace these with CSS transforms.
Inspect initial paint before focus/scroll and resize during draft editing, pending
responses and selection. Main navigation stays visible; narrow map disclosure is
allowed. Preserve safe-area/visual-viewport and focus clearance above the assistant.
Record physical keyboard/fold/touch gaps separately from synthetic viewport tests.

Inspect all theme/density combinations, coarse-pointer 44 px targets, unsupported
blur, opaque preference, reduced transparency and forced colors. Contrast targets
remain 4.5:1 for normal text and 3:1 for meaningful boundaries/focus. Check actual
compositing, not just token values. Capture and review real rendered shell, list,
selected detail, errors and keyboard focus. Image provenance names exact source,
fixture, viewport and browser; old documentation captures are not new theme proof.

R010 performance acceptance stays open. Before traces, declare device/browser,
network, fixture and measurement method. Initial evaluation loads are 10,000
records, 2,000 graph nodes/5,000 edges and 10 stream events/second. Exercise scroll,
select, resize, navigation and reduced effects on desktop and constrained touch.
Retain p75 INP ≤200 ms, LCP ≤2.5 s, CLS ≤0.1, p95 visible local feedback ≤100 ms
and p95 frame interval ≤16.7 ms on the declared 60 Hz reference. Report unsupported
metrics; lab samples are not field p75. Check bounded memory, cancellation, idle
work and blur costs. Scoped fixtures do not prove these loads or broader budgets.

Manual screen-reader and full-route state/accessibility review remain open. Live-update pause, stable selection and graph/editor/run/administration/authentication rollout need separate evidence. All-leaf WebMCP equivalence and composed provider qualification remain open.
No result in this bounded matrix alone accepts the full redesign.


### Cross-view semantic fill safety

The Canopy palette also changes existing semantic-fill consumers outside Explore.
Cover the unsecured-install warning, destructive Badge, calendar marker and shared disabled controls.
Check paired foregrounds at rest and over 90% hover fills on each reading surface.
Disabled controls retain their disabled semantics and use solid muted text/background pairs, not reduced text opacity.
The hosted fixture must capture the dark security warning and disabled send control.
In both forced-color palettes, check the visible Arbora word uses CanvasText on Canvas.
Assert the brand link and its text color, contrast and actual screenshot appearance.

Preserve keyboard focus and scroll reachability beside the in-flow native assistant.
At short heights, keyboard-focus and hit-test the final relationship action.
Check 200% text enlargement separately from the existing native 200% browser-zoom journey.
Enlarged navigation must wrap without local or document overflow. These checks do not accept all-route accessibility.

### Hosted feedback regressions

Repeat the integrated Explore composition under StrictMode, including close and
reselection, rather than qualifying only the inner evidence component. Browser
coverage must retain the same focus assertions. Use accessible combobox names
for appearance controls. Capture fresh narrow entry, top-entry after resize,
explicitly expanded map and focused selected evidence separately. Assert the
header starts at the viewport top in entry captures. Automatic narrow map
collapse must leave visible task content. Explicit map expansion must stay
keyboard reachable without consuming the entire short viewport. The legacy
glass class must resolve the same light palette. Opaque and reduced-motion
assertions independently prove material and behavior rather than filename labels.

Narrow evidence interaction must click an actual result, then assert the selected
heading is focused and in the viewport. Close from that visible detail and assert
the retained search is focused and visible. Do not first click a lower inspector
control: Playwright scrolls it and mask missing application focus reveal.

## Viewport continuity evidence partition

OVERSTORY-DESIGN-R004.2.1 binds the existing viewport, query and native-assistant tests.
Preserve their draft, identity, focus, wheel-scroll and real-control hit assertions.
A compact assistant must not compress its composer into a hidden nested scrollport.
Keep actual candidate screenshots and failed cases visible until qualification passes.

OVERSTORY-DESIGN-R004.2.2 requires the full parent matrix, not another source-only fixture.
Exercise native keyboards, fold and orientation changes, safe areas and visual viewports.
Include interrupted streams and graph navigation across every applicable surface.
Check selection, history, drafts, progress and focus, plus readable 200-percent browser zoom.
Record exact revisions, device/browser conditions, results and remaining gaps.

## Retained acceptance verification

OVERSTORY-DESIGN-R002.1.2 retains the original density/hierarchy verification matrix and outstanding token/contrast review.
OVERSTORY-DESIGN-R004.1.2 retains the complete registered-route/action and dynamic-leaf matrix from R004.1.
Run the outstanding journeys with actual keyboard, touch, state and viewport coverage before claiming their acceptance.
The scoped Canopy shell, evidence and Work diagram fixtures do not replace those journeys.

The gate-wrapper metadata tests keep broad ancestor rollups open and preserve qualified source receipts.
Those data-only guards do not establish product acceptance.

### Intrinsic compact draft sizing

The retained two-line draft measures 229 CSS pixels in the 320-by-740 fixture.
Its working pane remains 300 pixels high, with no overlay or reserved launcher band.
Do not force that content into the old 224-pixel fixture cap.
Instead, require a useful working pane larger than the compact assistant and at least 200 pixels high.
Require adjacent task and assistant edges, ordinary scrolling, complete composer hit targets and retained draft text.
Enlarged-text cases retain their full keyboard and wheel reachability checks without fixed-height assumptions.

The 200-percent-text journey must inspect the remaining Message options label,
not only its accessible name. Preserve text bounds and keyboard reachability.
OVERSTORY-APPS-R005.4.1 removes the obsolete Ask, Plan and Code selector.
This presentation must not change action handlers or authority.

## Liquid Glass reference correction acceptance

R002.1.1/R004.1.1/R005.2: inspect actual alpha and backdrop-filter on the
header, map, collection, inspector and native assistant. Check transparent
ancestors, a static multihued field, 20–24 px framing and luminous edges.
Composite each authored material over the field's bounded darkest/lightest
colors for normal and muted text. Keep native controls/focus readable.

At 1440×900, the full-width inset header stays thin. The evidence region uses the released assistant width.
The idle assistant reserves no strip or third column. Capture selected list/detail and unselected card grid,
320 px mobile, dark, opaque and forced-color states. Record one short native
selection/disclosure video with normal motion and check reduced motion separately.
Review pixels against both references before claiming fidelity; fixtures do not
prove live-provider completeness or close broader parent requirements.


The 2026-10-25 desktop material baseline is approved at source `9478612`.
`design-tokens.test.ts` pins its palette and original wallpaper digest.
The next owner-requested refinement reduces the five light glass fill alphas by about 15 percent relative to that baseline.
The composited contrast tests remain unchanged; dark and accessibility fallback materials remain unchanged.
The real preview run `40157438929` records desktop/mobile, collection/detail and Agent disclosure with synthetic records.
Keep product-language clarity, all-route accessibility and required checks separate from this bounded visual approval.

The next synthetic capture uses plain-language Chat, Knowledge and Tools destinations.
Capture the actual visible default composer and first-use guidance at desktop and narrow widths.
Knowledge records use project documentation, setup notes and task results, not research-specific product labels.
Keep Settings and advanced data tools available through their native disclosures.
Keyboard-only skip controls must reveal with visible focus, without reserving idle header cells.
At 200-percent text, text-bearing header controls reflow rather than overflow fixed icon columns.
An expanded secondary assistant must remain reachable by ordinary wheel scrolling as well as focus.
These cases do not claim live-provider execution or full-route acceptance.

## Context-aware wallpaper acceptance

These cases describe future evidence, not existing implementation or accepted recordings.
Tests enter real appearance controls and the shared frame, not an isolated renderer demonstration.

| Requirement | Future proving tests | Positive and negative cases |
|---|---|---|
| OVERSTORY-DESIGN-R005.3 | Extend `WorkspaceFrame.test.tsx` and `canopy-glass.browser.ts`. | Follow context and manual override preserve Chat/Knowledge/Tools labels, navigation, drafts and identity. Assert Canopy/Fluid first. Assert Roots=connectors, Trunk=harness, Branches/leaves=knowledge and Light=workspace. Require matching supplied relationships/events for activity. Reject missing, stale, duplicate, unrelated and out-of-order events. Preserve the actual task graph. |
| OVERSTORY-DESIGN-R005.4 | Extend `ThemeProvider.test.tsx`, `WorkspaceFrame.test.tsx` and `canopy-glass.browser.ts`. | Assert Off/Subtle/Expressive, invalid/blocked storage, initial reduction and preference changes during motion. Interrupt repeated input and hide/show cycles without stale callbacks or replay. Exercise unavailable battery signals, resource fallback, unsupported rendering and context loss. Preserve text, focus, controls and contrast. |
| OVERSTORY-DESIGN-R005.5 | Extend `ThemeProvider.test.tsx`, `WorkspaceFrame.test.tsx` and `canopy-glass.browser.ts`. | Prove explicit provider/location opt-in, manual-preview labels and all seven conditions. Reject automatic GPS/network lookup, secret location, expired or mismatched responses and requests after disable. Cover unknown, stale, offline and unsupported states. Assert droplets/fog/snow spare content; heat preserves UI coordinates. |

Capture wide and 320px layouts in light/dark, opaque, reduced-motion, reduced-transparency and forced-color states.
Review brightest/darkest animation frames against existing 4.5:1 text and 3:1 control/focus targets.
Compare normal-motion recordings with separate reduced-motion evidence at the exact candidate revision.
Assert one shared renderer after opening panels, changing scenes or navigating repeatedly.
Assert zero wallpaper animation work while Off, reduced or hidden.
Without explicit ambience opt-in, settled scenes must schedule no continuous animation.
Expressive selection alone must never enable weather requests or ambient playback.
Effects must never add audio, sharp flashes, independent status announcements or pointer interception.

R010 evidence must name numeric frame-work, backing-pixel, allocation and memory-growth budgets before capture.
Retain all existing R010 latency, load and provenance targets; wallpaper tests do not replace them.
Measure identical Off/Subtle/Expressive runs, including streaming, selection, typing, resize and repeated scene replacement.
Run five-minute samples with ambience off/on and 25 scene replacements; record memory and live-resource counts before and after.
Missing measurement support remains an explicit acceptance gap, not a passing result.
Event/provider fixtures prove browser mapping only; served evidence remains necessary before claiming real activity or current-weather support.

## Named palette continuation

OVERSTORY-DESIGN-R002.1.1 adds deterministic per-palette light/dark action and neutral
state contrast, persistence, green reset and semantic-token isolation checks.
Mount Settings to exercise labelled palette selection and remount persistence.
Qualify real-browser light/dark, opaque, reduced-transparency and forced-colors
galleries separately; source tests do not establish composited pixel acceptance.

### Default frost regression

The R005.4 default must retain the accepted backdrop, not only its computed blur.
A 120-by-150 pixel crop starts at (1250, 600) in the approved 1440-by-900 desktop capture from runtime `83d52c8`.
This text-free inspector region compares exact pixels with motion disabled.
Active scenes use separate reviewed captures; their moving pixels do not use this static golden.

### Route-derived scene slice (R005.3)

Cover canonical route mapping, unknown-context neutral fallback, persisted manual
override and unchanged default zero-work photo. Verify Off remains static and route changes clean up effects. Exercise the actual workspace navigation and retained draft
with Follow workspace enabled in the existing browser suite. Keep the accepted
default pixel golden and reduced-motion coverage. No live-event acceptance claim.

R005.3.1 owns the route/manual tests above. R005.3.2 retains the parent event and
topology journeys, including stale, duplicate, unrelated and out-of-order rejection.
That evidence seam is not implemented or covered by the route selection tests.

### Subtle by default, with explicit opt-out (R005.4)

Test absent and invalid preferences, persisted Off, saved manual scenes and immediate opt-out.
Verify that mounting does not persist a default or overwrite any valid choice.
Default animation remains capped at 12 FPS; reductions and constrained resources remain static.
Keep hidden/offscreen cleanup, opaque/forced-color hiding and renderer fallback coverage.
The original glass golden explicitly selects Off and Canopy; new-default captures receive separate visual review.

## Brand color and composer tools menu

| Test | Requirement | Level and setup | Expected observation |
|---|---|---|---|
| `src/__tests__/design-tokens.test.ts::brand_primary_in_both_modes` | OVERSTORY-DESIGN-R013 | Unit: parse `:root` and `.dark` from `src/index.css` | Primary and sidebar-primary equal `#04bd88`; the foreground pair is at least 4.5:1. |
| `src/components/__tests__/ToolsMenu.test.tsx::renders_icon_left_switch_right` | OVERSTORY-DESIGN-R014 | Component: open the menu with four tools | Each row is a menu-item checkbox with the icon first and a switch last; no plain checkbox role. |
| `src/components/__tests__/ToolsMenu.test.tsx::toggles_a_tool_and_keeps_menu_open` | OVERSTORY-DESIGN-R014 | Component: click one row | Its checked state flips and every row stays visible. |
| `src/components/__tests__/ToolsMenu.test.tsx::uses_known_icons_and_wrench_fallback` | OVERSTORY-DESIGN-R014 | Unit: `getToolIcon` for the three known ids and unknown ids | Three distinct icons; every unknown id resolves to the wrench. |
| `src/components/__tests__/ToolsMenu.test.tsx::renders_nothing_without_tools_and_helper_is_pure` | OVERSTORY-DESIGN-R014 | Component: empty tool list | Nothing renders; `updateEnabledTools` adds and removes ids without duplicates. |
| `e2e/strict-style-policy.browser.ts` | OVERSTORY-DESIGN-R008, OVERSTORY-DESIGN-R009 | Production bundle served by a static host that applies the real default policy read from `server.py` and a fresh nonce per document, in headless Chromium; open a select, a dialog and a toast | No `securitypolicyviolation` event for `font-src` or `style-src`; each document nonce differs; the probe detects an un-nonced inline style. |
| `e2e/responsive-route-matrix.browser.ts` | OVERSTORY-DESIGN-R004.1, OVERSTORY-DESIGN-R004.1.2 | Cases parsed from `ROUTES` at 320 px, narrow tall, short landscape, 4:3, 16:9 and 32:9 with a synthetic identity and API | Every ungated route mounts its body, has no whole-page horizontal overflow and raises no page error, and every action declared in the registry is visible and enabled; a still-gated route shows the explicit limitation. |

## Planned tests

These tests do not exist yet. Each row keeps its cited name until the test lands.

| Test | Requirement | Level and setup | Expected observation |
|---|---|---|---|
| `e2e/workspace-density.spec.ts::remaining_surface_density` | OVERSTORY-DESIGN-R002.1.2 | Graph, editor, run, administration and authentication surfaces at the declared viewport matrix | Useful panes, readable text and no clipped content. |
| `e2e/workspace-viewport.browser.ts::resize_device_continuity` | OVERSTORY-DESIGN-R004.2.2 | Resize, fold, keyboard and 200-percent zoom during stream and graph journeys | Draft, selection, history, progress and focus survive. |
| `src/components/workspace/__tests__/wallpaperEvidence.test.ts::wallpaper_evidence` | OVERSTORY-DESIGN-R005.3.2 | Evidence fixtures: missing, unknown, stale, duplicate, unrelated and out of order | Static scenery stays; no work or topology is invented. |
| `e2e/performance-budget.spec.ts::performance_budget` | OVERSTORY-DESIGN-R010 | Declared reference device, network and fixture cardinality | INP, LCP, CLS and frame times stay inside the declared budgets. |
| `e2e/scene-fidelity.browser.ts::golden_viewpoints_and_frame_time` (planned) | OVERSTORY-DESIGN-R012 | Every 3D surface on the release candidate | Every R012.x bound test passes. |
| `src/components/knowledge-graph-3d/__tests__/pipeline.test.ts::passes_per_tier` (planned) | OVERSTORY-DESIGN-R012.1 | Each quality tier | Exactly the declared passes run; the high tier binds shadows, ambient occlusion, bloom, tone mapping and the environment map. |
| `src/components/knowledge-graph-3d/__tests__/audit.test.ts::no_untextured_meshes` (planned) | OVERSTORY-DESIGN-R012.2 | The live scene graph of each 3D surface | Zero meshes outside the marker allowlist lack base-colour, normal and roughness inputs. |
| `src/components/knowledge-graph-3d/__tests__/audit.test.ts::no_empty_space` (planned) | OVERSTORY-DESIGN-R012.3 | The bundled fixture | Zero empty plots; every block meets the declared furniture density. |
| `src/components/knowledge-graph-3d/__tests__/characters.test.ts::clip_coverage_and_blending` (planned) | OVERSTORY-DESIGN-R012.4 | Every character on a walked path | All eight clips present; crossfades at most 0.25 s; foot-speed error under 10 percent. |
| `src/components/knowledge-graph-3d/__tests__/sequences.test.ts::state_changes_animate` (planned) | OVERSTORY-DESIGN-R012.5 | Each building state change, with and without reduced motion | Declared sequence within 1.5–6 s, interruptible; crossfade under reduced motion. |
| `src/components/knowledge-graph-3d/__tests__/roads.test.ts::network_and_edits` (planned) | OVERSTORY-DESIGN-R012.6 | Generated network plus valid and disconnecting edits | Connected graph with crosswalks; a disconnecting edit is refused; a valid edit persists and re-routes. |
| `src/components/knowledge-graph-3d/__tests__/labels.test.ts::no_overlap` (planned) | OVERSTORY-DESIGN-R012.7 | Every zoom level over the bundled fixture | No visible label rectangles intersect; every label is at least 12 CSS px. |
| `src/components/knowledge-graph-3d/__tests__/assets.test.ts::style_guide_conformance` (planned) | OVERSTORY-DESIGN-R012.8 | Every locked asset | Archetype, palette conformance and per-tier budgets. |
| `e2e/scene-fidelity.browser.ts::golden_viewpoints_and_frame_time` (planned) | OVERSTORY-DESIGN-R012.9 | Golden viewpoints on the declared reference GPU against the local no-auth stack | Images within tolerance of the approved goldens; measured p95 frame time within each tier budget. |
| `src/components/knowledge-graph-3d/__tests__/generators.test.ts::seeded_generators_within_budget` (planned) | OVERSTORY-DESIGN-R012.10 | Every generator and every manifest entry | Same seed gives the same asset; geometry within budget on the shared atlas; each entry regenerates to its locked hash. |

## Professional cross-domain interface

The synthetic fixture and the production bundle under the real policy serve every browser case.
`e2e/professional-ui.config.ts` runs one headless browser, so timing evidence is not shared with other tests.

| Test | Requirement | Level and setup | Expected observation |
|---|---|---|---|
| `src/__tests__/design-tokens.test.ts::token_roles_cover_type_space_radius_elevation_motion_target` | OVERSTORY-DESIGN-R002.2 | Unit: parse `:root` from `src/index.css`; scan `src/components` | Every role exists; motion tokens lie in 150 to 250 ms; no gradient-clipped heading. |
| `src/__tests__/design-tokens.test.ts::glass_is_chrome_only_with_a_legibility_backing` | OVERSTORY-DESIGN-R002.3 | Unit: composite chrome tokens over the field floor and white | Backing alpha at least 0.80 light and 0.85 dark; text at least 4.5:1; ring at least 3:1; content tokens opaque; no content blur. |
| `e2e/professional-ui.browser.ts::composited_contrast_and_glass_per_screen` | OVERSTORY-DESIGN-R002.3 | Browser: Work, Explore and Operate at both sizes, light and dark, plain and photo backdrops | Every visible text element reaches its WCAG ratio over the worse backdrop; no content container blurs. |
| `e2e/professional-ui.browser.ts::ui_boundaries_reach_3_to_1` | OVERSTORY-DESIGN-R002.3 | Browser: every screen, light and dark, wide and phone | The edge of each text field, select and switch reaches 3:1 against its surroundings. |
| `src/lib/__tests__/theme-domain.test.tsx::domain_presets_tune_allowlisted_tokens_only` | OVERSTORY-DESIGN-R002.4 | Unit: each preset in light and dark | Only allowlisted tokens; pairs meet 4.5:1 text and 3:1 ring; the root attribute follows the choice. |
| `src/__tests__/design-tokens.test.ts::more_contrast_mode_strengthens_lines_and_text` | OVERSTORY-DESIGN-R002.5 | Unit: read the `prefers-contrast: more` block | Borders use `--input`; muted text uses `--foreground`; chrome is opaque without blur. |
| `src/__tests__/design-tokens.test.ts::data_uses_tabular_numerals_and_reading_measure` | OVERSTORY-DESIGN-R002.6 | Unit: read the base layer | Tabular numerals for data elements; 72-character reading measure; density heights. |
| `src/lib/__tests__/format-time.test.ts::formats_locale_time_and_keeps_machine_value` | OVERSTORY-DESIGN-R002.6 | Unit: fixed UTC instant and invalid input | Readable local text; invalid input is shown unchanged. |
| `src/components/workspace/__tests__/WorkspaceCommandPalette.test.tsx::palette_runs_actions_recents_and_enter` | OVERSTORY-DESIGN-R003.1 | Component: provider with three roots and loaded entries | Enter runs the first match; arrows move; recents list first; theme and density actions apply. |
| `e2e/professional-ui.browser.ts::top_task_click_counts` | OVERSTORY-DESIGN-R003.1 | Browser: the top tasks in research.md, counting clicks and non-text keys | Each task meets its target count. |
| `src/lib/__tests__/shortcuts.test.tsx::sheet_lists_every_registered_shortcut` | OVERSTORY-DESIGN-R003.2 | Unit and component: registry, sheet and key handler | Sheet rows equal the registry; no single-key shortcut fires in a text field; go-to sequences navigate. |
| `e2e/professional-ui.browser.ts::no_serious_accessibility_violations_per_screen` | OVERSTORY-DESIGN-R003.3 | Browser: the fifteen screens at both sizes in light and dark | Zero serious or critical rule violations. |
| `src/components/workspace/__tests__/WorkspaceWallpaper.test.tsx::plain_backdrop_is_the_default` | OVERSTORY-DESIGN-R005.6 | Unit: empty storage, then a saved photo scene | The plain scene draws nothing; a saved scene is kept. |
| `e2e/professional-ui.browser.ts::work_areas_stay_still` | OVERSTORY-DESIGN-R005.6 | Browser: Work, Explore and Operate after data settles | No infinite animation; the canvas does not repaint. |
| `src/lib/__tests__/undoable.test.ts::undo_restores_and_timeout_commits` | OVERSTORY-DESIGN-R006.1 | Unit with fake timers | Undo restores; timeout commits once; a failed commit reports specific recovery text. |
| `src/lib/__tests__/saved-views.test.ts::saved_views_store_url_state_only` | OVERSTORY-DESIGN-R006.2 | Unit: save, list, bound and remove | Only name, path and query are stored; entries are bounded; restore links are canonical. |
| `e2e/professional-ui.browser.ts::performance_budgets` | OVERSTORY-DESIGN-R010.1 | Browser: the declared reference in R010.1 | Idle frame p95 at most 17 ms; palette paint within 200 ms; CLS at most 0.1; LCP at most 2.5 s; at most 2500 kB of script per screen. |

## Canonical design-token source rows

| Test | Requirement | Level and setup | Expected observation |
|---|---|---|---|
| `src/__tests__/design-tokens-source.test.ts::token_source_is_the_single_canonical_definition` | OVERSTORY-DESIGN-R015.1 | Unit: parse the token file and both theme blocks of `src/index.css` | Every declared custom property resolves to one token; every token reaches the browser; the package CSS matches the marker region. |
| `src/__tests__/design-tokens-source.test.ts::generated_artifacts_match_the_source_and_drift_fails` | OVERSTORY-DESIGN-R015.2 | Unit: run the check on the repository and on a temporary fixture tree, tampering one artifact at a time | Clean trees pass; each tampered artifact fails naming the file; regeneration is byte-stable; a malformed source is refused before writing. |
| `src/__tests__/design-tokens-source.test.ts::package_manifest_exports_json_css_and_typed_module` | OVERSTORY-DESIGN-R015.3 | Unit: read the package manifest, README and module surface; assert no compiled file is tracked; assemble a pack tree in a temporary directory from the manifest file list plus a fresh compile | Name, version, license and every export target resolve to shipped files of the assembled pack tree; the `.` export resolves to the compiled `dist/` module; importing the compiled module yields the token source's values; the README documents each export and target; no compiled file is tracked in git. |
| `src/__tests__/design-tokens-source.test.ts::documented_subsets_and_terminal_colour_fallbacks` | OVERSTORY-DESIGN-R015.4 | Unit: run the subset command per target | Each target prints its documented groups; every terminal colour carries a 0-255 palette index per theme; an unknown target fails. |
| `src/__tests__/design-tokens-source.test.ts::extension_namespaces_merge_and_refuse_collisions` | OVERSTORY-DESIGN-R015.5 | Unit: merge a fixture namespace into a temporary output directory | Extension tokens reach the output under their namespace; group and name collisions fail before writing; the core check stays green. |
| `src/__tests__/design-tokens-release.test.ts::release_workflow_publishes_only_from_design_tokens_tags` | OVERSTORY-DESIGN-R015.6 | Unit: read the release workflow file | The workflow triggers only on `design-tokens-v*` tags, calls the pipelines npm lane at the package's working directory with the `design-tokens` tag prefix and publishing enabled, and grants the job the permissions the lane's publish step needs. |

## Failure modes

| Row | Invalid input | Missing dependency | Concurrency or race | Partial failure | Retry and idempotency | Timeout or limit | Authz boundary | Upgrade, migration, rollback |
|---|---|---|---|---|---|---|---|---|
| `OVERSTORY-DESIGN-R015.1` | `OVERSTORY-DESIGN-R015.2` | n/a: the token file is the root dependency; no upstream artifact feeds it. | n/a: a static source file with no concurrent writers; the drift check reads it in one pass. | `OVERSTORY-DESIGN-R015.2` | `OVERSTORY-DESIGN-R015.2` | n/a: the source is a small static file parsed in one pass; no network or long-running step exists. | n/a: build-time data with no authenticated surface. | `OVERSTORY-DESIGN-R015.2` |
| `OVERSTORY-DESIGN-R015.2` | `OVERSTORY-DESIGN-R015.2` | n/a: the only dependency is the token file itself; a missing file fails the run instead of passing silently. | n/a: the check writes nothing and runs in a single pass; two runs cannot interleave. | `OVERSTORY-DESIGN-R015.2` | `OVERSTORY-DESIGN-R015.2` | n/a: the whole check parses 106 tokens and compares four artifacts well under a second; no external service is called. | n/a: a build-time script with no user or authenticated surface. | `OVERSTORY-DESIGN-R015.2` |
| `OVERSTORY-DESIGN-R015.3` | `OVERSTORY-DESIGN-R015.3` | n/a: the package has no runtime dependency; its payload is the generated artifacts of `OVERSTORY-DESIGN-R015.1`. | n/a: static files that consumers read; nothing writes at runtime. | `OVERSTORY-DESIGN-R015.2` | `OVERSTORY-DESIGN-R015.2` | n/a: manifest reads are instant; no network step ships inside the package. | n/a: no authenticated surface; publishing credentials live outside the repository. | n/a: the first shipped version; later versions follow the repository release flow. |
| `OVERSTORY-DESIGN-R015.4` | `OVERSTORY-DESIGN-R015.4` | n/a: every documented group exists in the core source; a missing group would print empty rather than fail silently. | n/a: a print-only command; it writes no files. | n/a: the command renders or fails as one pass; no intermediate state is stored. | n/a: a pure function of the source; repeated runs cannot differ. | n/a: printing the colour slices and their palette indices is instant; the nearest-entry search is bounded by the 256-entry palette. | n/a: no authenticated surface. | `OVERSTORY-DESIGN-R015.2` |
| `OVERSTORY-DESIGN-R015.5` | `OVERSTORY-DESIGN-R015.5` | `OVERSTORY-DESIGN-R015.2` | n/a: the merge happens in memory before any write; two merges cannot interleave. | `OVERSTORY-DESIGN-R015.5` | `OVERSTORY-DESIGN-R015.2` | n/a: extension files are small static documents merged in one pass. | n/a: build-time merge with no user or service surface. | `OVERSTORY-DESIGN-R015.2` |
| `OVERSTORY-DESIGN-R015.6` | `OVERSTORY-DESIGN-R015.3` | n/a: the workflow depends on the tagged commit's package manifest alone; the lane is called at the pipelines' published revision. | n/a: one tag triggers one run; the lane publishes only when the tag matches the manifest version. | n/a: the lane's gates run before publish; a failed gate stops the lane before the registry is touched. | n/a: a rerun republishes nothing — the registry refuses a version it already holds. | n/a: the workflow runs the shared lane's steps; their limits belong to the lane. | n/a: publishing needs the repository's npm credential or trusted publishing; the workflow grants only read contents and id-token. | n/a: the tag and the registry hold the release state; later versions publish through the same lane. |
