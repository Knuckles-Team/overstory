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

## Failure modes

| Row | Invalid input | Missing dependency | Concurrency or race | Partial failure | Retry and idempotency | Timeout or limit | Authz boundary | Upgrade, migration, rollback |
|---|---|---|---|---|---|---|---|---|
| `OVERSTORY-DESIGN-R001` | OVERSTORY-DESIGN-R001 (the hygiene test rejects a SKILL.md with no frontmatter, a name that differs from its directory, or no description). | n/a: the test only reads local skill files and package.json and has no runtime dependency. | n/a: the test only reads files and mutates no shared state. | n/a: the test writes nothing, so no partial state exists. | n/a: a pure read gives the same verdict on every run. | n/a: the scan is a bounded directory listing with no network call or limit. | n/a: no served method, the test is a source audit and grants no access. | n/a: the test persists no type and a renamed skill directory simply fails the name match. |
| `OVERSTORY-DESIGN-R007` | OVERSTORY-DESIGN-R007 (the export scan reports each duplicated component name with its files). | n/a: the test reads src/components/ui and package.json from the checkout, so no external dependency exists. | n/a: the test reads files and holds no shared mutable state. | n/a: the test writes nothing, so no partial result exists. | n/a: a pure read repeats with the same verdict. | n/a: the scan covers a small flat directory and sets no timeout. | n/a: no served method, the test is a source audit and grants no access. | n/a: no persisted type, a renamed primitive only changes the duplicate scan result. |
| `OVERSTORY-DESIGN-R008` | OVERSTORY-DESIGN-R008 (src/index.css declares one @font-face with a local url and font-src 'self' denies any remote font URL). | OVERSTORY-DESIGN-R008 (a missing woff2 file falls back to the system font stack with font-display swap). | n/a: the font is a static asset and the served policy is immutable per process. | n/a: one font file either loads or the fallback stack renders, so no mixed state. | n/a: a repeat request returns the same static bytes. | n/a: font-display swap shows fallback text at once and never blocks rendering. | OVERSTORY-DESIGN-R009 (style-src-elem and font-src directives are set by the same security middleware). | OVERSTORY-DESIGN-R009 (an operator style source override reaches style-src-elem through the shared environment variable mapping). |
| `OVERSTORY-DESIGN-R009` | OVERSTORY-DESIGN-R009 (cspNonce returns undefined when the meta tag still holds the placeholder, so no bogus nonce is applied). | OVERSTORY-DESIGN-R009 (a document without the placeholder passes through with the unchanged policy). | n/a: each response draws its own nonce with secrets.token_urlsafe and shares no state. | n/a: the HTML body is buffered whole before the nonce is bound, so a response is never half nonced. | OVERSTORY-DESIGN-R009 (a retried request gets a new nonce and the old one is never reused). | n/a: the middleware buffers one HTML document with no timeout of its own. | OVERSTORY-DESIGN-R008 (the same middleware sets the style directives, and a directive with 'unsafe-inline' is left unchanged). | n/a: the nonce is per response and holds no stored state to migrate. |
| `OVERSTORY-DESIGN-R004.2.1` | OVERSTORY-DESIGN-R004.2.1 (the hook skips updates while visual viewport scale differs from 1, so pinch zoom does not reflow). | OVERSTORY-DESIGN-R004.2.1 (without window.visualViewport the hook still reacts to window resize and focusin). | OVERSTORY-DESIGN-R004.2.1 (a new resize cancels the pending animation frame before it schedules the next). | n/a: the hook only sets one CSS variable and never writes partial application data. | OVERSTORY-DESIGN-R004.2.1 (a repeated resize event sets the same height value, so the update is idempotent). | n/a: the hook uses animation frames with no timeout or retry limit. | n/a: client layout code with no served method or permission. | OVERSTORY-DESIGN-R004.2.2 (device, fold and keyboard acceptance beyond the bounded slice is owned there). |
| `OVERSTORY-DESIGN-R004.2.2` | OVERSTORY-DESIGN-R004.2.2 (the matrix generates sizes and zoom levels instead of named device resolutions). | OVERSTORY-DESIGN-R004.2.2 (missing native device evidence keeps the row planned and unaccepted). | OVERSTORY-DESIGN-R004.2.1 (the shared viewport hook cancels a pending frame when resizes overlap). | OVERSTORY-DESIGN-R004.2.2 (a journey that loses a draft or focus mid-resize fails the whole matrix case). | OVERSTORY-DESIGN-R004.2.2 (the matrix replays the same journey per viewport and gives a stable verdict). | n/a: the acceptance row sets no timeout of its own and relies on the browser test runner limits. | n/a: no served method, the row checks client layout only. | n/a: the row adds no stored data, so nothing needs migration. |
| `OVERSTORY-DESIGN-R005.1` | OVERSTORY-DESIGN-R005.1 (workspaceBranchPath returns an empty path for a null or retired href, so no stale breadcrumb remains). | OVERSTORY-DESIGN-R005.1 (a command whose parent is not loaded becomes a root branch). | OVERSTORY-DESIGN-R005.2 (the transition state commits independently of any animation, so rapid navigation does not queue). | n/a: branch building is a pure function with no write and no partial state. | n/a: the same commands always produce the same tree. | n/a: the tree builds in memory from loaded entries with no timeout. | n/a: the branches only link to destinations already admitted by the router. | n/a: the branch tree is derived at render time and stores nothing. |
| `OVERSTORY-DESIGN-R011` | OVERSTORY-DESIGN-R011 (validateCapture rejects a wrong path, viewport, theme, fixture, PNG signature, dimension or sha256 digest). | OVERSTORY-DESIGN-R011 (a missing capture or metadata file stops the import before the published folder is touched). | n/a: the importer is a single maintainer script run and not a concurrent service. | OVERSTORY-DESIGN-R011 (the full set is validated and encoded before the first file is written, and the encoder rejects unsupported color metadata). | OVERSTORY-DESIGN-R011 (a repeated import writes identical bytes and the same manifest). | OVERSTORY-DESIGN-R011 (maxImageBytes of one million bytes bounds each delivered file). | n/a: the script is a local tool with no served method. | OVERSTORY-DESIGN-R011 (the manifest schemaVersion is 2 and the import removes the retired explore-wide.png file). |
| `OVERSTORY-DESIGN-R002.1.1` | OVERSTORY-DESIGN-R002.1.1 (usePreference accepts only listed theme values and falls back to the default for any other stored value). | OVERSTORY-DESIGN-R002.1.1 (a missing Arbora artwork or font falls back to the token field and system font stack). | n/a: tokens are static CSS and the preference store is a single client key per setting. | n/a: a preference change applies as one root class change, so no half-applied theme exists. | n/a: reapplying the same preference sets the same root class. | n/a: styling has no timeout or limit. | n/a: client styling with no served method or permission. | OVERSTORY-DESIGN-R002.1.1 (a legacy glass preference maps to the light palette, which preserves saved choices). |
| `OVERSTORY-DESIGN-R004.1.1` | OVERSTORY-DESIGN-R004.1.1 (the header row has a narrow-width rule that reflows it, and the map width hook enforces a minimum). | n/a: the header and map hooks use only local state and need no outside service. | OVERSTORY-DESIGN-R004.2.1 (resizes that overlap keep selection, drafts and focus through the shared viewport hook). | n/a: the shell holds no write path, so no partial persistence exists. | n/a: re-rendering the header at the same width yields the same layout. | n/a: layout has no timeout or retry. | n/a: the shell renders only routes the router already admitted. | n/a: the map width preference is a single client value with no schema to migrate. |
| `OVERSTORY-DESIGN-R005.2` | OVERSTORY-DESIGN-R005.2 (the motion preference accepts only system or reduce and falls back to system). | n/a: the preference lives in client storage and CSS media queries need no service. | OVERSTORY-DESIGN-R005.2 (state commits independently of animation, so an interrupted transition leaves no stale state). | n/a: the preference is one value, so no partial update exists. | OVERSTORY-DESIGN-R005.2 (setting the same preference again leaves the same root class). | n/a: motion rules set no timeout or limit. | n/a: client appearance with no served method or permission. | n/a: the motion value is optional and absent storage means system, so no migration is needed. |
| `OVERSTORY-DESIGN-R002.1.2` | OVERSTORY-DESIGN-R002.1.2 (the density cases cover each remaining surface at the listed viewports). | n/a: surface styling needs no outside service. | n/a: CSS layout has no shared mutable state. | n/a: styling writes no data, so no partial state exists. | n/a: rendering the same surface gives the same layout. | n/a: layout has no timeout or limit. | n/a: styling grants no access, since the router admits each route. | n/a: CSS holds no persisted type, so nothing needs migration. |
| `OVERSTORY-DESIGN-R004.1.2` | OVERSTORY-DESIGN-R004.1.2 (a ROUTES entry without declared actions must be on the listed exception set or the registry test fails). | OVERSTORY-DESIGN-R004.1.2 (the matrix runs with a synthetic identity and API, and the embedded IDE falls back to in-memory storage with a notice). | n/a: matrix cases run as independent browser tests with no shared state. | OVERSTORY-DESIGN-R004.1.2 (one failing route or viewport fails its own case and the others still report). | OVERSTORY-DESIGN-R004.1.2 (the cases are generated from ROUTES and give the same set on every run). | n/a: the browser test runner bounds each case and the row adds no limit. | OVERSTORY-DESIGN-R004.1.2 (capability-gated routes are listed as declaring no controls until their data source serves). | n/a: the registry is source code and holds no persisted data to migrate. |
| `OVERSTORY-DESIGN-R005.3.1` | OVERSTORY-DESIGN-R005.3.1 (an unknown or absent route id resolves to the fluid scene and never throws). | n/a: the resolver is a pure function of the scene and route id. | n/a: the resolver is a pure function with no shared state. | n/a: the resolver returns one scene and writes nothing. | OVERSTORY-DESIGN-R005.3.1 (the same inputs always give the same scene). | n/a: the resolver is a constant-time switch with no timeout. | n/a: the scene follows the route the router already admitted and reveals no data. | OVERSTORY-DESIGN-R005.3.1 (the plain scene and saved manual choices pass through unchanged). |
| `OVERSTORY-DESIGN-R005.3.2` | OVERSTORY-DESIGN-R005.3.2 (acceptWallpaperEvidence refuses missing, unknown-kind, unknown-subject and unrelated records). | OVERSTORY-DESIGN-R005.3.2 (no records or an incomplete record yields refused missing and static scenery). | OVERSTORY-DESIGN-R005.3.2 (per-subject sequence check refuses out-of-order records). | OVERSTORY-DESIGN-R005.3.2 (each record is judged alone so refused records never block accepted ones). | OVERSTORY-DESIGN-R005.3.2 (seen-id set refuses a duplicate record id). | OVERSTORY-DESIGN-R005.3.2 (records older than maxAgeMs are refused stale and future ones refused). | n/a: pure client helper reads no service and grants no access, the caller supplies knownSubjects. | n/a: pure function with no stored state, so nothing migrates or rolls back. |
| `OVERSTORY-DESIGN-R005.4` | OVERSTORY-DESIGN-R005.4 (readPreference falls back to off when the saved value is not off, subtle or expressive). | OVERSTORY-DESIGN-R005.4 (a missing 2d context or contextlost leaves the static photo). | OVERSTORY-DESIGN-R005.4 (sync stops the timer first, so visibility, resize and media events never stack timers). | OVERSTORY-DESIGN-R005.4 (a paint exception sets failed, stops the loop and hides the canvas). | n/a: nothing is retried, sync restarts one timer after stop and the preference write is idempotent. | OVERSTORY-DESIGN-R010.1 (WALLPAPER_BUDGET caps pixels, device pixel ratio, particles and frame rate). | n/a: preference lives in browser local storage and no served method or principal is involved. | OVERSTORY-DESIGN-R005.4 (the overstory.wallpaper-motion key keeps its meaning and unknown values fall back to off). |
| `OVERSTORY-DESIGN-R005.5` | OVERSTORY-DESIGN-R005.5 (readPreference falls back to clear when the saved weather value is not one of the seven conditions). | OVERSTORY-DESIGN-R005.5 (the manual preview needs no provider, and following stays unbuilt without an authorized one). | n/a: single local preference updated by one synchronous state change. | n/a: one localStorage write whose failure is caught in usePreference while the state still updates. | n/a: choosing the same condition again repeats the same draw and sends no request. | OVERSTORY-DESIGN-R005.4 (the same bounded particle budget limits every weather draw). | OVERSTORY-DESIGN-R005.5 (weather following needs an explicitly chosen location and an authorized provider, not yet built). | OVERSTORY-DESIGN-R005.5 (the overstory.wallpaper-weather key defaults to clear when its value is unknown). |
| `OVERSTORY-DESIGN-R012.1` | OVERSTORY-DESIGN-R012.1 (an operator tier override must name high, medium or low). | OVERSTORY-DESIGN-R012.1 (the lower tiers list fewer passes, so a missing GPU capability drops to a lower tier). | n/a: the tier is chosen on the single render loop of one scene. | OVERSTORY-DESIGN-R012.1 (each tier lists the passes it keeps, so a dropped pass never leaves a half-lit scene). | n/a: choosing the same tier again enables the same pass list. | OVERSTORY-DESIGN-R012.9 (measured p95 frame time sets each tier budget). | n/a: client-side rendering with no served method and no principal. | n/a: planned pipeline with no stored data, the tier is chosen at runtime. |
| `OVERSTORY-DESIGN-R012.2` | OVERSTORY-DESIGN-R012.2 (a mesh with no base colour, normal or roughness input is reported by the audit). | OVERSTORY-DESIGN-R012.2 (a missing texture set or trim sheet leaves the mesh untextured and fails the audit). | n/a: the audit reads one scene graph snapshot in a single pass. | OVERSTORY-DESIGN-R012.2 (the audit lists every offending mesh, not only the first). | n/a: running the audit twice on the same scene gives the same report. | OVERSTORY-DESIGN-R012.8 (texture and material budgets bound each asset by tier). | n/a: client-side audit with no served method and no principal. | n/a: the audit stores nothing and the material set is asset data owned by R012.10. |
| `OVERSTORY-DESIGN-R012.3` | OVERSTORY-DESIGN-R012.3 (an empty plot or a block under its declared furniture density fails the audit). | OVERSTORY-DESIGN-R012.3 (background beyond the play area must carry skyline, terrain or water, never a flat plane). | n/a: the audit reads one fixture layout in a single pass. | OVERSTORY-DESIGN-R012.3 (the audit lists every empty plot, not only the first). | n/a: running the audit again on the same layout gives the same report. | OVERSTORY-DESIGN-R012.8 (triangle budgets per tier limit how much dressing a block may carry). | n/a: client-side audit with no served method and no principal. | n/a: the audit stores nothing and the layout comes from the served layout of R012.6. |
| `OVERSTORY-DESIGN-R012.4` | OVERSTORY-DESIGN-R012.4 (a character missing any of the eight clips fails the clip coverage test). | OVERSTORY-DESIGN-R012.1 (the shared rig and skinned meshes need the pipeline passes bound before characters appear). | OVERSTORY-DESIGN-R012.4 (local avoidance keeps characters from crossing the same path point or building). | OVERSTORY-DESIGN-R012.4 (a character is never frozen in a bind pose when a clip is missing). | n/a: replaying the same clip on the same path repeats the same motion. | OVERSTORY-DESIGN-R012.9 (the frame-time budget bounds how many animated characters a tier may draw). | n/a: client-side animation with no served method and no principal. | n/a: planned module with no stored data, clips and rig ship as assets under R012.10. |
| `OVERSTORY-DESIGN-R012.5` | OVERSTORY-DESIGN-R012.5 (a state change with no declared sequence must not pop and fails the sequence test). | OVERSTORY-DESIGN-R005 (reduced-motion preference selects the crossfade variant). | OVERSTORY-DESIGN-R012.5 (a new state change interrupts a running sequence instead of stacking). | OVERSTORY-DESIGN-R012.5 (an interrupted sequence ends in the final state of the newest change). | OVERSTORY-DESIGN-R012.5 (replaying a state already shown runs no second sequence). | OVERSTORY-DESIGN-R012.5 (each sequence lasts between 1.5 and 6 s). | n/a: client-side animation with no served method and no principal. | n/a: planned module with no stored data, sequences replay from live state. |
| `OVERSTORY-DESIGN-R012.6` | OVERSTORY-DESIGN-R012.6 (an edit that disconnects the graph or overlaps is refused). | OVERSTORY-DESIGN-R012.6 (overrides read and write through the served layout, so an unreachable layout refuses the edit). | OVERSTORY-DESIGN-R012.6 (the served layout orders overrides so every viewer sees one result). | OVERSTORY-DESIGN-R012.6 (an edit that fails to persist is not shown as applied). | OVERSTORY-DESIGN-R012.6 (storing the same override twice leaves one layout). | n/a: an edit is a single validated change with no batch to time out. | OVERSTORY-DESIGN-R012.6 (overrides are stored through the served layout, which authorizes the writer). | OVERSTORY-DESIGN-R012.6 (overrides stay valid against the generated graph after a layout change). |
| `OVERSTORY-DESIGN-R012.7` | OVERSTORY-DESIGN-R012.7 (labels that would overlap hide by priority and text under 12 CSS px fails the test). | OVERSTORY-DESIGN-R005.1 (semantic zoom supplies the zoom levels that choose label sets). | n/a: label layout recomputes from one camera state on the render loop. | n/a: label layout is computed whole each frame, so there is no partial result. | n/a: recomputing labels for the same zoom gives the same set. | OVERSTORY-DESIGN-R012.7 (camera moves take at most 0.8 s). | n/a: client-side layout with no served method and no principal. | n/a: planned module with no stored data. |
| `OVERSTORY-DESIGN-R012.8` | OVERSTORY-DESIGN-R012.8 (an asset without a style-guide archetype or palette match is not admitted). | OVERSTORY-DESIGN-R012.8 (the check reads docs/art-direction.md, whose absence fails the check). | n/a: the check judges one asset at a time against a fixed guide. | OVERSTORY-DESIGN-R012.8 (an asset that fails any check never enters the asset lock). | n/a: checking the same asset again gives the same verdict. | OVERSTORY-DESIGN-R012.8 (triangle, texture and material budgets bound each asset by tier). | OVERSTORY-DESIGN-R012.8 (only licenses on the allowlist are admitted). | n/a: the style guide is a versioned document and the lock records each asset recipe. |
| `OVERSTORY-DESIGN-R012.9` | OVERSTORY-DESIGN-R012.9 (drift beyond tolerance needs re-approval of the pinned image). | OVERSTORY-DESIGN-R012.9 (the test needs the local no-auth stack and a reference GPU, and fails without them). | n/a: the test renders viewpoints in sequence on one browser page. | n/a: one failing viewpoint fails the whole test and nothing is partly accepted. | n/a: rerunning the test measures again and the pinned images do not change. | OVERSTORY-DESIGN-R012.9 (p95 frame time must stay at or under 16.7 ms high tier and 33 ms low tier). | n/a: the local stack runs in no-auth mode on loopback only, so no principal is checked. | OVERSTORY-DESIGN-R012.9 (pinned images are re-approved by a person when the pipeline changes). |
| `OVERSTORY-DESIGN-R012.10` | OVERSTORY-DESIGN-R012.10 (an asset outside the two routes or off the manifest is not admitted). | OVERSTORY-DESIGN-R012.10 (craft-suite app tools are reached through Arbora, so a missing tool fails that entry). | n/a: the runner processes manifest entries one after another in a single run. | OVERSTORY-DESIGN-R012.10 (only outputs that pass the style check enter the asset lock). | OVERSTORY-DESIGN-R012.10 (the same seed always produces the same asset and hash). | OVERSTORY-DESIGN-R012.10 (each generator stays inside its triangle budget). | OVERSTORY-DESIGN-R012.10 (craft-suite calls go through Arbora, which authorizes each tool). | OVERSTORY-DESIGN-R012.10 (the lock records tool versions so any asset can be regenerated). |
| `OVERSTORY-DESIGN-R002.2` | OVERSTORY-DESIGN-R002.2 (the token test fails when any role is absent or a motion value leaves 150 to 250 ms). | OVERSTORY-DESIGN-R002.2 (components that read a missing token are caught by the token role test). | n/a: static stylesheet read by the browser with no shared mutable state. | n/a: one stylesheet loads whole, and a failed load leaves browser defaults. | n/a: loading the stylesheet again gives the same tokens. | OVERSTORY-DESIGN-R002.2 (every motion duration token must lie between 150 and 250 ms). | n/a: design tokens are public static styling with no principal. | n/a: tokens are plain CSS with no stored data, rollback is a revert of src/index.css. |
| `OVERSTORY-DESIGN-R002.3` | n/a: styling tokens take no input, and the token test reads fixed CSS values. | OVERSTORY-DESIGN-R002.5 (a missing contrast preference falls back to the base glass tokens, and more-contrast makes chrome opaque). | n/a: static CSS has no shared mutable state, so no race exists. | OVERSTORY-DESIGN-R002.5 (a failed backdrop-filter support check leaves the opaque backing, so text stays readable). | n/a: the tokens are declarative and apply the same way on every render. | n/a: no timed work, the cascade resolves at style time. | n/a: tokens carry no data and no access decision. | OVERSTORY-DESIGN-R013 (the token audit keeps the contract table in step when token values change). |
| `OVERSTORY-DESIGN-R002.4` | OVERSTORY-DESIGN-R002.4 (usePreference accepts only the ids in DOMAIN_IDS and falls back to neutral). | n/a: the domain table is a compiled constant in theme-domain.ts, so nothing external is needed. | n/a: the choice is a single synchronous localStorage preference with one writer per tab. | OVERSTORY-DESIGN-R002.6 (a failed localStorage write leaves the session choice in memory, with no half-applied tokens). | n/a: selecting the same domain writes the same value and the same attribute. | n/a: no timed work, the attribute is written in one effect. | n/a: the domain tunes appearance only and reads no protected data. | OVERSTORY-DESIGN-R002.4 (a stored unknown id such as a removed domain resolves to neutral). |
| `OVERSTORY-DESIGN-R002.5` | n/a: the media query takes no input and the unit test reads fixed CSS. | n/a: an absent media feature leaves the default tokens in force. | n/a: the media query is evaluated by the browser with no shared state. | n/a: one atomic CSS block applies as a whole. | n/a: the cascade is declarative, and re-evaluation gives the same result. | n/a: no timed work. | n/a: no data and no access decision. | OVERSTORY-DESIGN-R013 (token changes are kept in step by the token audit and the design-system table). |
| `OVERSTORY-DESIGN-R002.6` | OVERSTORY-DESIGN-R002.6 (formatTimestamp returns the input text with a null machine value when Date.parse fails). | n/a: Intl.DateTimeFormat ships with the browser, and a missing locale falls back to the default. | n/a: formatTimestamp is a pure function with no shared state. | n/a: the formatter returns one value and does no multi-step write. | n/a: the formatter is pure, so repeating it gives the same result. | n/a: no timed work and no size limit. | n/a: the formatter handles a timestamp the caller already holds. | n/a: no stored data, and the density tokens are plain CSS values. |
| `OVERSTORY-DESIGN-R003.1` | OVERSTORY-DESIGN-R003.1 (the palette trims the query and filters entries, and an empty query shows recents first). | OVERSTORY-DESIGN-R003.1 (recents list only destinations still admitted, so a revoked or missing entry never appears). | OVERSTORY-DESIGN-R003.1 (the palette reads views and recents fresh on each open, so a second tab edit shows at the next open). | OVERSTORY-DESIGN-R006.1 (a failed saved-view removal reverts the list and shows recovery text). | OVERSTORY-DESIGN-R003.1 (theme and density actions set a value, so running them twice leaves the same state). | n/a: the palette is local state and waits on no network call. | OVERSTORY-DESIGN-R003.1 (recents and destinations come from the admitted catalog, so a role without access sees no entry). | OVERSTORY-DESIGN-R003.1 (stored recents keep only in-app hrefs, and unknown shapes are dropped on read). |
| `OVERSTORY-DESIGN-R003.2` | OVERSTORY-DESIGN-R003.2 (isTextEntry ignores keys typed in inputs, textareas, selects and editable regions). | n/a: the registry is a compiled constant with no external dependency. | OVERSTORY-DESIGN-R003.2 (the pending g key expires after 1500 ms and a modifier key cancels the sequence). | OVERSTORY-DESIGN-R003.2 (a failed navigation is caught and the person stays on the current route). | n/a: opening the sheet twice leaves one open dialog, and repeats are harmless. | OVERSTORY-DESIGN-R003.2 (the 1500 ms sequence window bounds the second key). | OVERSTORY-DESIGN-R003.1 (go-to targets resolve through workspace navigation, and the admission-aware catalog owns access). | n/a: the registry holds no stored data. |
| `OVERSTORY-DESIGN-R003.3` | n/a: the audit takes a fixed screen list and no input. | OVERSTORY-DESIGN-R010.1 (the audit shares the synthetic fixture and the production bundle reference). | n/a: the audit runs screens in sequence with no shared mutable state. | n/a: the audit reports each screen on its own, so a partial run lists the failing screens. | n/a: re-running the audit on the same fixture gives the same result. | OVERSTORY-DESIGN-R010.1 (the browser harness bounds each screen run). | OVERSTORY-DESIGN-R003.1 (each route is audited under the shared admission shell). | n/a: the audit stores nothing. |
| `OVERSTORY-DESIGN-R005.6` | OVERSTORY-DESIGN-R005.6 (usePreference accepts only listed scene ids and falls back to plain). | OVERSTORY-DESIGN-R005.6 (WorkspaceWallpaper skips the canvas context when the scene is plain). | n/a: one synchronous preference with one writer per tab. | OVERSTORY-DESIGN-R005.4 (a failed storage write keeps the session scene and leaves effects bounded). | n/a: reading the default has no side effect, and the test asserts the default is not persisted. | OVERSTORY-DESIGN-R005.4 (wallpaper effects stay bounded in backing size and frame cost). | n/a: appearance preference only, with no protected data. | OVERSTORY-DESIGN-R005.6 (saved scene choices are kept, so an upgrade changes only the default for new people). |
| `OVERSTORY-DESIGN-R006.1` | n/a: undoable receives callbacks from trusted code and no person input. | n/a: the sonner toast ships in the bundle. | OVERSTORY-DESIGN-R006.1 (the settled flag makes Undo, timeout and page exit run exactly once). | OVERSTORY-DESIGN-R006.1 (a commit failure reverts the change and shows the recovery text). | OVERSTORY-DESIGN-R006.1 (the settled flag stops a second Undo or a second commit). | OVERSTORY-DESIGN-R006.1 (the 8 second window ends in a commit). | n/a: undoable decides no access, and each caller's commit enforces its own rule. | n/a: pending undo state lives in memory and is gone after a reload. |
| `OVERSTORY-DESIGN-R006.2` | OVERSTORY-DESIGN-R006.2 (viewHref rejects non-workspace paths, and an empty name or owner leaves the list unchanged). | n/a: localStorage ships with the browser, and a read failure returns an empty store. | OVERSTORY-DESIGN-R003.1 (the palette re-reads the saved list on each open, so two tabs converge). | OVERSTORY-DESIGN-R006.2 (a failed storage write keeps the returned list for the session). | OVERSTORY-DESIGN-R006.2 (saving the same href or name replaces the older entry, so repeats leave one view). | OVERSTORY-DESIGN-R006.2 (the list is capped at 20 views and names at 80 characters). | OVERSTORY-DESIGN-R003.1 (the owner key scopes the list, and the palette gates restore by admission). | OVERSTORY-DESIGN-R006.2 (isSavedView drops malformed stored entries, so older or edited storage cannot break the list). |
| `OVERSTORY-DESIGN-R010.1` | n/a: the test takes a fixed screen and size list and no input. | OVERSTORY-DESIGN-R003.3 (the audits share the synthetic fixture and the production bundle). | n/a: the test runs sequentially in one browser with no shared state. | n/a: each size is measured on its own, so a partial run names the failing screen. | n/a: a repeat run measures the same fixture, and budgets decide pass or fail. | OVERSTORY-DESIGN-R010.1 (the budgets are the limits, and a slow frame or late paint fails the run). | n/a: the test measures timing and reads no protected data. | n/a: the test keeps no state, and the budgets sit in the test source. |
| `OVERSTORY-DESIGN-R013` | n/a: the tokens are fixed CSS values and take no input. | n/a: the CSS ships with the bundle and has no external dependency. | n/a: static CSS has no shared mutable state. | n/a: the CSS block applies as a whole. | n/a: the cascade is declarative and gives the same result on every load. | n/a: no timed work. | n/a: tokens carry no data and no access decision. | OVERSTORY-DESIGN-R013 (the token audit and the design-system table keep the documented colors in step). |
| `OVERSTORY-DESIGN-R014` | OVERSTORY-DESIGN-R014 (getToolIcon returns the wrench icon for an unknown tool id, and updateEnabledTools never adds a duplicate). | OVERSTORY-DESIGN-R014 (ToolsMenu renders nothing when the available tool list is empty). | OVERSTORY-DESIGN-R014 (updateEnabledTools is pure and setEnabledTools takes the functional previous state). | n/a: a toggle changes one list entry, so no multi-step write exists. | OVERSTORY-DESIGN-R014 (checking an already enabled tool returns the same list). | n/a: the menu is local state with no timed work. | n/a: the tool list comes from the backend configuration, which owns access. | n/a: the enabled list is component state and is not persisted by this component. |
| `OVERSTORY-DESIGN-R015.1` | `OVERSTORY-DESIGN-R015.2` | n/a: the token file is the root dependency; no upstream artifact feeds it. | n/a: a static source file with no concurrent writers; the drift check reads it in one pass. | `OVERSTORY-DESIGN-R015.2` | `OVERSTORY-DESIGN-R015.2` | n/a: the source is a small static file parsed in one pass; no network or long-running step exists. | n/a: build-time data with no authenticated surface. | `OVERSTORY-DESIGN-R015.2` |
| `OVERSTORY-DESIGN-R015.2` | `OVERSTORY-DESIGN-R015.2` | n/a: the only dependency is the token file itself; a missing file fails the run instead of passing silently. | n/a: the check writes nothing and runs in a single pass; two runs cannot interleave. | `OVERSTORY-DESIGN-R015.2` | `OVERSTORY-DESIGN-R015.2` | n/a: the whole check parses 106 tokens and compares four artifacts well under a second; no external service is called. | n/a: a build-time script with no user or authenticated surface. | `OVERSTORY-DESIGN-R015.2` |
| `OVERSTORY-DESIGN-R015.3` | `OVERSTORY-DESIGN-R015.3` | n/a: the package has no runtime dependency; its payload is the generated artifacts of `OVERSTORY-DESIGN-R015.1`. | n/a: static files that consumers read; nothing writes at runtime. | `OVERSTORY-DESIGN-R015.2` | `OVERSTORY-DESIGN-R015.2` | n/a: manifest reads are instant; no network step ships inside the package. | n/a: no authenticated surface; publishing credentials live outside the repository. | n/a: the first shipped version; later versions follow the repository release flow. |
| `OVERSTORY-DESIGN-R015.4` | `OVERSTORY-DESIGN-R015.4` | n/a: every documented group exists in the core source; a missing group would print empty rather than fail silently. | n/a: a print-only command; it writes no files. | n/a: the command renders or fails as one pass; no intermediate state is stored. | n/a: a pure function of the source; repeated runs cannot differ. | n/a: printing the colour slices and their palette indices is instant; the nearest-entry search is bounded by the 256-entry palette. | n/a: no authenticated surface. | `OVERSTORY-DESIGN-R015.2` |
| `OVERSTORY-DESIGN-R015.5` | `OVERSTORY-DESIGN-R015.5` | `OVERSTORY-DESIGN-R015.2` | n/a: the merge happens in memory before any write; two merges cannot interleave. | `OVERSTORY-DESIGN-R015.5` | `OVERSTORY-DESIGN-R015.2` | n/a: extension files are small static documents merged in one pass. | n/a: build-time merge with no user or service surface. | `OVERSTORY-DESIGN-R015.2` |
| `OVERSTORY-DESIGN-R015.7` | `OVERSTORY-DESIGN-R015.1` | n/a: the token file is the root dependency; the families are plain data. | n/a: a static source file with no concurrent writers. | n/a: the generator writes every artifact or fails the check. | n/a: regenerating gives the same bytes. | n/a: a small static file parsed in one pass. | n/a: build-time data with no authenticated surface. | n/a: the change is additive; a consumer ignores tokens it does not read. |
| `OVERSTORY-DESIGN-R016` | OVERSTORY-DESIGN-R016 (an answer that does not fit the schema shows the error state) | OVERSTORY-DESIGN-R016 (a door that does not answer keeps the last choice and says so) | n/a: one person chooses | OVERSTORY-DESIGN-R016 (a cut request is repeated with the same key) | OVERSTORY-DESIGN-R016 (the same choice sends the same wish) | OVERSTORY-DESIGN-R016 (the list comes in pages) | OVERSTORY-DESIGN-R016 (a value that the person may not use shows the refusal) | OVERSTORY-DESIGN-R016 (an unknown form of control offers free choice only) |

## Row test entries

Each row and the test that proves it, as its Verification cell states.

- `OVERSTORY-DESIGN-R001`: `src/components/ui/__tests__/no-duplicate-skill-names.test.ts::skill_name_inventory`.
- `OVERSTORY-DESIGN-R007`: `src/components/ui/__tests__/no-duplicate-primitives.test.ts::design_system_primitive_inventory`.
- `OVERSTORY-DESIGN-R005.3.1`: `canopy-glass.browser.ts`, `e2e/canopy-glass.browser.ts::Follow_workspace_resolves_real_page_context`, `src/components/workspace/__tests__/WorkspaceWallpaper.test.tsx::caps_backing_pixels`.
- `OVERSTORY-DESIGN-R016`: planned L2 `src/components/chat/__tests__/ReasoningPicker.test.tsx::offers the values of the model`.

## Canonical design-token source rows

| Test | Requirement | Level and setup | Expected observation |
|---|---|---|---|
| `src/__tests__/design-tokens-source.test.ts::token_source_is_the_single_canonical_definition` | OVERSTORY-DESIGN-R015.1 | Unit: parse the token file and both theme blocks of `src/index.css` | Every declared custom property resolves to one token; every token reaches the browser; the package CSS matches the marker region. |
| `src/__tests__/design-tokens-source.test.ts::generated_artifacts_match_the_source_and_drift_fails` | OVERSTORY-DESIGN-R015.2 | Unit: run the check on the repository and on a temporary fixture tree, tampering one artifact at a time | Clean trees pass; each tampered artifact fails naming the file; regeneration is byte-stable; a malformed source is refused before writing. |
| `src/__tests__/design-tokens-source.test.ts::package_manifest_exports_json_css_and_typed_module` | OVERSTORY-DESIGN-R015.3 | Unit: read the package manifest, README and module surface; assert no compiled file is tracked; assemble a pack tree in a temporary directory from the manifest file list plus a fresh compile | Name, version, license and every export target resolve to shipped files of the assembled pack tree; the `.` export resolves to the compiled `dist/` module; importing the compiled module yields the token source's values; the README documents each export and target; no compiled file is tracked in git. |
| `src/__tests__/design-tokens-source.test.ts::documented_subsets_and_terminal_colour_fallbacks` | OVERSTORY-DESIGN-R015.4 | Unit: run the subset command per target | Each target prints its documented groups; every terminal colour carries a 0-255 palette index per theme; an unknown target fails. |
| `src/__tests__/design-tokens-source.test.ts::extension_namespaces_merge_and_refuse_collisions` | OVERSTORY-DESIGN-R015.5 | Unit: merge a fixture namespace into a temporary output directory | Extension tokens reach the output under their namespace; group and name collisions fail before writing; the core check stays green. |
| `src/__tests__/design-tokens-release.test.ts::release_workflow_publishes_only_from_design_tokens_tags` | OVERSTORY-DESIGN-R015.6 | Unit: read the release workflow file | The workflow triggers only on `design-tokens-v*` tags, calls the pipelines npm lane at the package's working directory with the `design-tokens` tag prefix and publishing enabled, and grants the job the permissions the lane's publish step needs. |
| `src/__tests__/design-tokens-source.test.ts::token_source_carries_the_biome_families_and_the_feature_motion_scale` | OVERSTORY-DESIGN-R015.7 | Unit: parse the token file | Seven hue families with six tones each, seven series colours and the feature-motion scale exist with a dark value, and every on-solid, ink and soft-ink pair meets 4.5:1. |

## Failure modes

| Row | Invalid input | Missing dependency | Concurrency or race | Partial failure | Retry and idempotency | Timeout or limit | Authz boundary | Upgrade, migration, rollback |
|---|---|---|---|---|---|---|---|---|
| `OVERSTORY-DESIGN-R015.1` | `OVERSTORY-DESIGN-R015.2` | n/a: the token file is the root dependency; no upstream artifact feeds it. | n/a: a static source file with no concurrent writers; the drift check reads it in one pass. | `OVERSTORY-DESIGN-R015.2` | `OVERSTORY-DESIGN-R015.2` | n/a: the source is a small static file parsed in one pass; no network or long-running step exists. | n/a: build-time data with no authenticated surface. | `OVERSTORY-DESIGN-R015.2` |
| `OVERSTORY-DESIGN-R015.2` | `OVERSTORY-DESIGN-R015.2` | n/a: the only dependency is the token file itself; a missing file fails the run instead of passing silently. | n/a: the check writes nothing and runs in a single pass; two runs cannot interleave. | `OVERSTORY-DESIGN-R015.2` | `OVERSTORY-DESIGN-R015.2` | n/a: the whole check parses 106 tokens and compares four artifacts well under a second; no external service is called. | n/a: a build-time script with no user or authenticated surface. | `OVERSTORY-DESIGN-R015.2` |
| `OVERSTORY-DESIGN-R015.3` | `OVERSTORY-DESIGN-R015.3` | n/a: the package has no runtime dependency; its payload is the generated artifacts of `OVERSTORY-DESIGN-R015.1`. | n/a: static files that consumers read; nothing writes at runtime. | `OVERSTORY-DESIGN-R015.2` | `OVERSTORY-DESIGN-R015.2` | n/a: manifest reads are instant; no network step ships inside the package. | n/a: no authenticated surface; publishing credentials live outside the repository. | n/a: the first shipped version; later versions follow the repository release flow. |
| `OVERSTORY-DESIGN-R015.4` | `OVERSTORY-DESIGN-R015.4` | n/a: every documented group exists in the core source; a missing group would print empty rather than fail silently. | n/a: a print-only command; it writes no files. | n/a: the command renders or fails as one pass; no intermediate state is stored. | n/a: a pure function of the source; repeated runs cannot differ. | n/a: printing the colour slices and their palette indices is instant; the nearest-entry search is bounded by the 256-entry palette. | n/a: no authenticated surface. | `OVERSTORY-DESIGN-R015.2` |
| `OVERSTORY-DESIGN-R015.5` | `OVERSTORY-DESIGN-R015.5` | `OVERSTORY-DESIGN-R015.2` | n/a: the merge happens in memory before any write; two merges cannot interleave. | `OVERSTORY-DESIGN-R015.5` | `OVERSTORY-DESIGN-R015.2` | n/a: extension files are small static documents merged in one pass. | n/a: build-time merge with no user or service surface. | `OVERSTORY-DESIGN-R015.2` |
| `OVERSTORY-DESIGN-R015.6` | `OVERSTORY-DESIGN-R015.3` | n/a: the workflow depends on the tagged commit's package manifest alone; the lane is called at the pipelines' published revision. | n/a: one tag triggers one run; the lane publishes only when the tag matches the manifest version. | n/a: the lane's gates run before publish; a failed gate stops the lane before the registry is touched. | n/a: a rerun republishes nothing — the registry refuses a version it already holds. | n/a: the workflow runs the shared lane's steps; their limits belong to the lane. | n/a: publishing needs the repository's npm credential or trusted publishing; the workflow grants only read contents and id-token. | n/a: the tag and the registry hold the release state; later versions publish through the same lane. |
