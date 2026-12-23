# OVERSTORY-DESIGN — Implementation plan

Governing spec: [spec.md](spec.md). Rows: [requirements.md](requirements.md).

## Summary

One documented set of tokens, responsive patterns and interaction states serves every browser surface. The live caller is `App` (src/App.tsx:375) wrapping each route in `WorkspaceFrame`. The reuse candidates are the `src/components/ui/` primitives, the `src/index.css` tokens, `ThemeProvider` and `WorkspaceWallpaper`; no new theme API or renderer is added.

## Technical Context

- **Language/Version**: TypeScript with React (Node per package.json); Python 3.14 for the server in agent/overstory
- **Primary Dependencies**: React, Radix UI primitives, Tailwind, Vite, Vitest, Playwright; FastAPI on the server side
- **Storage**: N/A (browser preferences in local storage only)
- **Testing**: Vitest with jsdom (`pnpm test`), Playwright (`pnpm test:e2e`), pytest for the server; coverage thresholds 90 lines, 90 functions, 85 branches
- **Target Platform**: Phone, tablet and desktop browsers
- **Project Type**: web application
- **Performance Goals**: p75 INP at most 200 ms, LCP at most 2.5 s, CLS at most 0.1 (row OVERSTORY-DESIGN-R010)
- **Constraints**: Same-origin fonts and strict style policy, WCAG 2.2 AA contrast, no unsolicited telemetry, no duplicate primitives
- **Scale/Scope**: 21 active rows over src/index.css, src/components/ui and src/components/workspace

## Constitution Check

- I One owner per concept: pass. Each row names one owning module.
- II Extend before you create: pass. Each `Shape:` sentence names the helper to reuse.
- XXIV Complete rows: pass. Every active row holds a caller chain, a shape and a test reference.
- XI Code stays small: pass. The Build contract lists the complexity and size limits.
- XXI Public files stay portable: pass. The spec holds no host data.
- R-I The browser shows; arbora decides: pass. Data access goes through the arbora client.
- R-II No fabricated data in the interface: pass. Views show served data or an honest state.

## Project Structure

Existing paths this spec owns:

```text
src/index.css                              existing  tokens, fonts, focus, reduced motion
src/components/ui/                         existing  primitives and their audits
src/components/theme-provider.tsx          existing  theme, motion and wallpaper preferences
src/components/workspace/                  existing  frame, map, viewport, wallpaper, appearance
src/lib/csp-nonce.ts                       existing  runtime style nonce
agent/overstory/server.py                  existing  SecurityHeadersMiddleware
e2e/                                       existing  browser journeys; gains the planned cases
docs/design-system.md                      existing  token documentation
```

## Phase 0: Research

No unknowns. The caller chain, shape and test of every row come from the current code, so this spec adds no research.md.

## Phase 1: Design

The design system reuses the shipped tokens and primitives. The sections below keep the existing design notes and evidence rules.

1. **Owner.** This repository owns the tokens, primitives, shell styling and interaction patterns. Arbora owns the data behind every view.
2. **Cohesion.** Tokens change in `src/index.css`; appearance choices change in `theme-provider.tsx`; palette and shortcut behavior change in the workspace components.
3. **Dependency direction.** Components read tokens; tokens never name a component. Domain presets set tokens only. Views call the shared primitives.
4. **Interface depth.** `useTheme` hides storage and root attributes. `undoable` hides the toast. The palette hides the catalog behind one dialog.
5. **Special cases.** One: the photo backdrop adds blur over its image. Every other surface shares the same recipes.
6. **State.** Appearance preferences, recents and saved views live in browser storage. No new server state exists.
7. **Environment.** Browser media features: reduced motion, reduced transparency, more contrast, forced colors and coarse pointer. No new flag.

### Design-system architecture

### Reuse

`src/index.css` defines theme tokens. `src/components/ui/` supplies primitives; `src/lib/nav-registry.ts` supplies navigation; `src/components/atlas/` and `src/Chat.tsx` are the first journey surfaces. Reuse their actual components rather than cloning a button, dialog, filter, tooltip or renderer. Keep interaction rules in a concise local design contract and examples in tests/stories. The design contract defines focus ring, control label, touch target, contrast, responsive breakpoint behavior, reduced-motion replacement and status-language conventions. It should describe the visible behavior rather than prescribe a new framework.

### Interaction model

Inputs and actions expose name, role, state and error association. Dynamic results announce concise status through a live region without announcing entire datasets. A dialog receives focus on open and restores it on close. Destructive actions use a confirmation step bound to the selected object. Filter clauses use index/field/operator information in their labels. Keyboard interaction never depends on hidden hover controls. Touch gestures have visible buttons. A progress state has a cancel affordance only if cancellation is safe. Motion is removed or shortened under reduced-motion while state changes remain legible.

### Review evidence

Create synthetic chat, Atlas and operational-form fixtures. Cover viewport widths 320, 375, 768 and 1440px, with light/dark and reduced-motion variants. Commit small baseline/after screenshots only if the repository's artifact policy permits. Otherwise publish CI artifacts and record URLs/digests in `tasks.md`. No screenshot may contain real tenant, personal or secret data. Assess contrast and accessible names automatically, then perform keyboard and screen-reader manual review with a short result record. Check copied patterns and external text against licensing before adoption; do not add a telemetry network call.

### Fresh checkout

Run `pnpm install --frozen-lockfile`, `uv venv --python 3.12`, `uv pip install -e '.[test]'`; browser tests start local host/API fixtures. Existing `pnpm run dev` and `dev:server` support exploratory review. All required evidence is generated from the checkout and CI fixtures, independent of a shared deployment.

### Free-scaling workspace design

OVERSTORY-DESIGN-R002.1/R004.1/R004.2/R005.1/R010 extend the current token, accessibility and responsive owners. A single focused pane on small screens retains persistent context and a visible pane switcher. Larger screens progressively add related panes. Container/visual viewport constraints, content size and pointer capability determine layout, not a whitelist of device names. Test representative CSS dimensions and generated intermediate sizes; do not invent Galaxy Fold hardware specifications. Internal wide-data regions are labelled and keyboard-scrollable. Every editor, chart, admin action and leaf remains reachable.

Prefer compact native DOM controls and the existing primitives. Coarse-pointer 44 px targets can coexist with compact desktop 32–36 px targets when accessibility requirements allow. Suggested motion ranges are feedback 120 ms, panel 180–240 ms and semantic transition 240–320 ms, subordinate to measured budgets and reduced-motion preferences. Animations use transform/opacity where appropriate, are cancellable, and never become an essential information channel. No perpetual background decoration or continuous idle requestAnimationFrame. Respect CSP nonces and same-origin font requirements.

Reuse table virtualization, graph worker layout and LOD transport rather than adding a second renderer/data pipeline. Cancel superseded requests, bound streams and caches, preserve focus during virtualization and supply readable table/list alternatives to visual graphs. Acceptance reports fixture cardinality, browser/device, network, cold/warm state and measurement method. A failed budget remains open even if screenshots look good. Representative mobile and desktop journeys, not a single fast developer machine, determine release qualification.

### Consolidated workspace acceptance

OVERSTORY-APPS-R049.1/R049.2 define three primary contexts instead of page-per-feature navigation. Density and responsiveness must serve that redesigned composition. Preserving an old standalone page under a compact rail is not visual acceptance. Reuse accessible domain widgets inside the new context surfaces. Record task navigation and scrolling outcomes alongside performance, focus and viewport evidence.

### Loaded workspace branch navigation

Extend the existing command catalog for partial OVERSTORY-DESIGN-R005.1 and
OVERSTORY-APPS-R046.2.2 delivery. Branches and the flat searchable list consume the
same validated, caller-visible destinations. Context roots contain loaded leaves;
confirmed fleet capabilities nest under their server and trace nodes under their
loaded trace. No other relationship is inferred. Drilling changes readable DOM
content without camera travel, scaling text or adding browser-history entries.
Breadcrumbs return to any visible ancestor and restore focus; selecting a leaf
uses the existing typed dispatcher and retained workspace surface. Missing
branches retire immediately with their catalog. Full dynamic-leaf, shared-entity,
installed-provider and manual accessibility acceptance remain open.

The portalled command dialog shares the workspace's existing deferred focus
reveal and listener cleanup. Its height and placement follow the visual viewport
at normal scale. Resizing must keep a retained focused leaf reachable. Pinch zoom
does not reflow the workspace or force focus scrolling. Keyboard occlusion tests
using an overridden viewport height remain simulated evidence.

### Persistent loaded workspace frame

Extend the existing workspace requirements without new decomposition. Keep the
three-context rail and task surfaces. Add a persistent map/list of loaded
caller-visible destinations beside those surfaces. Let the URL select the map
branch. Native links, breadcrumbs and search use the existing typed dispatchers.
Presentation changes add no browser history. Preserve the stable chat instance
and all existing controls during viewport changes. Narrow layouts stack the map
and task surface with explicit focus controls. This bounded shell does not
migrate legacy pages or prove all dynamic leaves and installed providers.

### Canopy Glass workspace continuation

OVERSTORY-DESIGN-R002.1.1/R004.1.1/R005.2 extend the existing token, responsive
and motion owners. OVERSTORY-APPS-R049.2.1 owns the bounded shared-shell and
Explore list/detail implementation. This supersedes the earlier compact-header
presentation, not its retained state, map resizing, authority or focus contracts.

Extend `src/index.css`, `WorkspaceFrame.css`, the current `ThemeProvider` and
existing workspace components; do not create another theme provider, router,
primitive library or data layer. The design is original: reference imagery informs
material and hierarchy, not copied artwork, component markup or runtime APIs.
Use the repository's existing Arbora logo without tracing or replacing it and
keep same-origin Inter. Light and glass use calm ivory/sage; dark uses deep green.
Use higher-opacity translucent native reading surfaces over the same atmospheric field. No new
public asset, package or telemetry is required by this slice.

The topbar fills the workspace width, with visibly labelled Work, Explore and
Operate, current context, command/search entry and main actions. It expands into
rows rather than a centered capsule or hidden main-navigation menu. Appearance
and secondary utilities may use a disclosure; primary navigation and search may
not. Retain a keyboard/pointer-resizable map, its bounded persisted width and
explicit narrow-layout access. Give released space to the task center, not an
empty rail or fixed-width outer gutter. A selected evidence record can open useful
detail; no selection must not reserve a placeholder inspector. Long prose remains
bounded for reading while lists and graphs use available width.

Persist compact/comfortable and reduced-motion/opaque appearance choices through
the existing provider. Handle invalid or unavailable storage safely. Coarse-pointer
minimums win over compact spacing; a system reduction request wins over expressive
preferences. Retire previous theme classes on change and preserve unrelated root
classes. Narrow reflow does not remount Chat, discard query drafts, restart streams
or change navigation authority. Keep native links, modified clicks and the shared
manual/WebMCP destination dispatchers.

Use short transition tokens for actual state changes. Commit state immediately;
retarget repeated input instead of queueing full animations or stale completion
callbacks. Limit blur to shell chrome, at most two visible, nonnested layers.
Unsupported blur, reduced transparency, opaque preference and forced colors retain
the same text, states and controls. No moving wallpaper, perpetual shimmer,
ornamental graph activity, fake progress or idle animation loop.

#### Rollout and acceptance boundary

First qualify the shared shell and existing Explore search → selection →
properties/relationships/history → collection journey. Reuse actual returned
metadata and readable list rows. Do not fabricate evidence, confidence, activity
or backend relationships to fill space. Keep empty, denied and failed states
honest and actionable. Subsequent graph, editor, run, administration, authentication
and remaining route work stays under R002/R003/R004/R005/R006 and
OVERSTORY-APPS-R049.1.2/R049.2; this slice cannot complete the redesign.

R010 retains declared device/browser/network/fixture provenance and all existing
budgets. Qualify 10,000 evidence records, a 2,000-node/5,000-edge graph and a
10-event-per-second run stream as initial evaluation fixtures, not supported-load
claims. Measure desktop and constrained-touch journeys; keep virtualization, LOD,
worker, cancellation, bounded-cache and idle-memory work open until proved. A
bounded screenshot or mounted test neither establishes field percentiles nor
accepts performance, all-route mobile parity or manual accessibility.

### Glass theme transitions

The existing OVERSTORY-DESIGN-R002 token owner includes the glass palette in `src/index.css`.
`ThemeProvider` must select one theme class and retire the previous palette when the user changes themes.
The provider must preserve unrelated root classes and resolve system selection from the current color preference.
Mounted transition tests cover repeated glass-to-light, glass-to-dark and glass-to-system changes.
These tests do not establish native task contrast or explain the reported glass screenshot defect.

### Command palette cancellation focus

Under OVERSTORY-DESIGN-R005.1, capture the actual focused opener when the modal opens.
On cancellation, restore a connected, visible, enabled opener or the visible command trigger.
The expanded header keeps the command trigger reachable through reflow.
If an opener is removed, choose a connected, visible fallback without opening a utility disclosure.
Native selection and URL navigation retain destination-owned focus rather than restoring stale context.

### Documentation screenshot refresh

OVERSTORY-DESIGN-R011 owns repeatable visual documentation of the workspace.
Capture the actual Work, Explore and Operate routes at existing narrow and wide sizes.
Use fixed synthetic responses, time, theme and reduced motion.
Wait for scene content, local fonts and layout. Refuse live backend traffic.
Persist PNG files and source/fixture/viewport provenance independently of reporters.
Update stable documentation paths only after the complete capture succeeds.
A read-only CI job publishes review artifacts, never repository writes.
Human review precedes committing refreshed images. The six documentation views
are not full responsive, provider, accessibility or design-system acceptance.

### Hosted Canopy feedback

R004.1.1 preserves a useful task region after narrow reflow: only the automatic
wide-screen map default collapses at narrow widths. Explicit Map/Focus map choices
and focused map controls remain available in a bounded scrollable region. Capture
top-entry and focused-task states separately; scrolling the task into view is not
evidence that the top header is clipped. The floating chat launcher's reserved
band remains a separate native-chat composition obligation until replaced.

R002.1.1 treats the stored `glass` theme as a compatibility alias for light. Show Canopy
light for either stored value, not two identical palette choices. Keep the existing
independent Glass framing/Opaque framing material control.
Assert effective classes, surface transparency and motion preferences in browsers.

#### Work diagram scrollport integration

R004.1.1 must reveal an entire focused diagram scrollport. The expanded header
exposed clipping in the legacy equal-row Work composition. Size containment on
the graph-bearing route measures its actual grid/flex allocation. Cap only the
diagram viewport against that task height and the screen, retaining the existing
20rem maximum. An intrinsic 16rem block-size fallback prevents collapse in auto-height
embeddings. Keep internal pan, the equivalent dependency list and outer
workspace scrolling when content exceeds the screen. This is a bounded
integration correction, not native-chat composition acceptance.

#### Forced-color selection readability

R002.1.1 must preserve readable selected labels under forced colors. Hosted pixels
exposed white text backplates over selected navigation labels. Use system Canvas
and CanvasText for selected content, with Highlight borders and existing weight
to mark selection. Keep automatic forced-color adjustment and recapture both
light and dark system palettes. Computed contrast alone cannot detect backplate
painting defects; actual screenshot review remains required.

#### Work focus clearance correction

Hosted geometry isolated the remaining graph clipping to false launcher clearance.
Work already places chat in flow, but inherited a six-rem bottom scroll inset.
Native focus centered the diagram above its task scrollport edge.
Remove that inset only for Work; retain clearance where the floating launcher exists.
Require full diagram visibility after native focus, before browser-test reveal.
Keep responsive sizing, keyboard pan, and the equivalent dependency list unchanged.

The follow-up geometry check confirmed full native diagram visibility.
A nearly full-height details card still intersected the one-rem scroll inset.
Work now applies that clearance to focused controls through scroll margins instead.
Its unobstructed scrollport can show physically fitting content edge to edge.
Original wide and narrow whole-card visibility checks remain unchanged.
All viewport cases must expose every details field through keyboard scrolling.
Oversized low-height and enlarged-text cards require complete reachability, not simultaneous visibility.

#### Retain the full viewport continuity obligation

R004.2 now separates bounded source continuity from complete device and surface acceptance.
R004.2.1 owns the retained implementation and current workspace tests.
R004.2.2 preserves every unfulfilled parent criterion, including native keyboard and fold behavior.
The canonical generator must leave R004.2 and its responsive ancestor open while that child is unspecified by implementation.
Preserve every acceptance criterion. Regenerate status with the canonical tool.

#### Acceptance rollup correction

The source-delivery children did not exhaust their original parent acceptance criteria.
Explicit retained-acceptance children now preserve those obligations in canonical generated rollups.
Parent requirement text and qualified child evidence remain unchanged.
Regenerate every spec status and audit ancestor states after source and receipt commits.
The metadata regression must not create feature-acceptance bindings for retained work.

### Reference-matched Liquid Glass correction

R002.1.1/R004.1.1/R005.2 retain their existing owners. The earlier 92 percent
chrome opacity and solid primary panels did not produce the intended material.
Replace them with visibly translucent sage/blue framing, luminous edges and
higher-opacity white evidence cards. Author the nonliteral static light field
in CSS, without remote imagery or idle animation. Keep a thin full-width inset
header and an integrated contextual Agent entry with in-place expansion.

Compare real desktop/mobile browser captures against the supplied composition
references. Record a short normal-motion selection/assistant disclosure video
and a separate reduced-motion fixture. Source tests or mockups alone cannot
accept visual fidelity. Opaque, unsupported-blur, reduced-transparency and forced
colors retain readable surfaces and all controls. No backend authority changes.

### Context-aware wallpaper amendment

The browser owns scene presentation, not orchestration, connector state or processing-load inference.
R005.3/R005.4/R005.5 extend the existing motion owner; R010 retains the complete performance obligation.
Existing qualified source criteria and receipts remain unchanged.
The current conversation-first release does not depend on this amendment.

#### Reuse and wiring

The live path starts at `src/App.tsx:499` with `ThemeProvider`.
`src/App.tsx:375` mounts `WorkspaceFrame` for supported workspace routes.
The workspace component `WorkspaceFrame.tsx:110` reads the current context through `useWorkspaceCommandNavigation`.
The workspace component `WorkspaceAppearance.tsx:7` exposes existing appearance controls through `useTheme`.
Future scene preferences extend these seams, not a second store or route system.
The workspace stylesheet `WorkspaceFrame.css` owns the shared background beneath existing glass surfaces.
Future rendering must preserve `src/index.css` tokens, native controls and the approved wallpaper fallback.
No attachment code, shader framework, weather API or remote asset becomes an implementation dependency through this amendment.

#### Scene meaning

| Appearance element | Functional fit | Allowed visible response | Missing-data behavior |
|---|---|---|---|
| Light / Sunlit canopy | Workspace attention | Selected workspace or context produces one bounded light transition. | Static canopy; no inferred processing, learning or synchronization. |
| Fluid gradient | Any context; calmer alternative | Context or selection changes produce one bounded gradient transition. | Static gradient; no status or performance claim. |
| Trunk | Agent harness | Matching supplied harness events produce bounded trunk highlights. | Static trunk or selection feedback; no invented harness lifecycle. |
| Branches and leaves | Knowledge | Selected records or supplied knowledge relationships produce bounded highlights. | Static decorative branches/leaves; no inferred facts, topology, counts or agents. |
| Roots | Source-system connectors | Selected connectors highlight roots; matching connector/tool events produce bounded pulses. | Selection feedback only; connector presence never establishes connected, healthy or running state. |
| Weather | Actual weather after opt-in, or manual preview | Selected observed conditions or labelled previews control atmospheric effects. | Explicit unknown/stale/offline state and static fallback; never inferred failure or workload. |

Follow context emphasizes light for the selected workspace, knowledge branches/leaves in Knowledge and source-connector roots in Tools.
A selected harness view may emphasize the trunk without asserting harness activity.
Manual scene selection changes appearance only and remains stable across navigation.
The actual task graph retains its explicit labels and supplied relationships; wallpaper branches do not replace it.
Wallpaper selection never enables tools, starts tasks or changes permissions.
Activity requires actual served evidence already available to the current view.
Future implementation must document event fields, identity scope, ordering and terminal-state handling before enabling each pulse.
Unavailable contracts block activity effects, not the static option or underlying product feature.
Every status retains its native text; wallpaper never becomes the sole status channel.

#### Motion controls and safety

Settings expose Follow context or a named manual scene, plus Off, Subtle and Expressive wallpaper motion.
The first proof keeps the released static appearance until the user selects wallpaper motion.
Preferences reuse bounded validation and blocked-storage fallback in `ThemeProvider`.
Existing system/in-app reduction remains authoritative; no preference re-enables prohibited effects.
Subtle uses existing transition tokens; Expressive permits stronger scene movement, never moving reading text or full-screen blur.
Expressive duration and amplitude require explicit capture review before acceptance.
New input replaces obsolete transitions immediately; state commits independently of rendering callbacks.
Hidden documents cancel wallpaper animation without accumulating replay work.
Battery-saving signals, when available, and measured resource pressure reduce effects or select the static fallback.
Unavailable battery APIs never justify guessing battery state or requesting permissions.
Renderer failure, context loss and reduced transparency preserve an opaque or approved static presentation.
Effects remain noninteractive and absent from the accessibility tree.
Weather introduces no audio, sharp lightning flashes, strobing or failure semantics.

R005.5 defines a prospective, opt-in ambient exception to R005.2/R010's default no-idle wallpaper policy.
Existing default-source motion tests remain idle-free; neither Expressive nor context changes imply consent to ambient playback.
Continuous playback requires explicit ambience selection and complete R005.4/R005.5 safety plus R010 resource acceptance.

#### Weather source and material boundaries

Weather following starts only after the user chooses a location, provider and enabled mode.
Prefer an authorized existing weather source through Arbora; host-mediated MCP may supply that source.
The browser adds no direct connector access; missing served capability requires a separate owning contract.
No new provider API or permission exists through this amendment.
No automatic GPS, inferred/private location, network lookup or location transmission occurs before that choice.
Manual previews need no provider or location and always show their preview status in Settings.
Supported previews are Clear, Rain, Snow, Thunderstorm, Fog, Heat and Cloudy.
Before integration, define typed condition, source kind, chosen-location identifier, observation time, fetch time and freshness fields.
Document the provider's condition mapping, refresh limit and numeric expiry policy before enabling weather following.
Freshness distinguishes current, unknown, stale and offline; missing observation time never qualifies as current.
Unknown/unsupported conditions use static fallback; stale/offline data retains its label, never a claim of current conditions.
Changing location/provider invalidates previous responses; disabling stops future requests and ignores late responses.
No location or weather data enters unsolicited telemetry or unrelated services.

Thunderstorm may add raindrops to decorative glass regions and edges behind protected content surfaces.
Droplets, fog and snow never cover text, focus indicators or controls, or intercept pointer input.
Heat distorts only the background, never content, layout, hit targets or UI coordinates.
One renderer/lifecycle serves the background and glass effects; panels never create separate rendering contexts.
Opaque, reduced-motion, forced-color and resource fallback modes preserve the complete interface without weather effects.

#### Resource acceptance and delivery order

Release obsolete assets, listeners and rendering resources after scene replacement.
Before performance acceptance, declare device, browser, viewport, pixel ratio, fixture load and measurement method.
Declare numeric backing-pixel, texture/framebuffer-byte, frame-work and memory-growth budgets alongside existing R010 input/frame targets.
Compare Off, Subtle and Expressive under identical workloads; record failures and unsupported metrics.
Resolution adaptation and static fallback must preserve input responsiveness before visual fidelity.
Do not promise 120 FPS, zero overhead or hardware capability without measurements.
First qualify Canopy/Fluid composition and controls, then evidence-bound Roots/Trunk/Knowledge, then opt-in weather.
No stage closes broader material, accessibility, live-provider or performance acceptance without its own exact-candidate evidence.

#### First page-mounted renderer slice

The shared `WorkspaceFrame` now mounts one decorative 2D canvas behind task surfaces.
Existing Appearance settings persist Off/Subtle/Expressive, four abstract scenes
and seven explicitly manual weather previews. Off is the default; default Canopy,
Off and Clear preserve the original photo pixels. Other Off combinations render
one static frame. Tree/roots/leaves/light are metaphors, not graph topology or
agent/tool activity; no event or weather provider is fabricated. Context following
and evidence-bound activity remain unimplemented acceptance work.

Backing allocation is capped at 800,000 pixels and DPR 1.5.
RGBA pixel storage is at most 3.2 MB, not a total browser-memory claim.
Each frame draws at most 24 botanical elements, 24 weather particles and eight storm droplets. Subtle schedules at most 12 draws/second and
Expressive at most 24; actual achieved cadence is device dependent. No shader,
texture download, audio, lightning flash, content filter or pointer handler exists.
Hidden/offscreen canvases stop their timer; no time is accumulated for replay.
Reduced motion is static; opaque/reduced transparency and forced colors hide the
canvas. Save-Data or reported device memory at or below 2 GB selects static output.
Missing 2D rendering or context loss retains the existing photo fallback.
Resize/media/visibility listeners and observers are removed on unmount.

Scoped renderer tests cover allocation bounds, settings, timer limits, offscreen
pause, reduction, fallback and cleanup. Hosted visual and input/frame/memory measurements remain required for the exact candidate before R010 performance acceptance.
This source slice does not close broader design or live-weather requirements.

### Named palette continuation

Extend OVERSTORY-DESIGN-R002.1.1 through the existing colorizer and Settings.
The green choice restores the exact accepted CSS baseline. Named alternatives
derive coordinated action, neutral and focus tokens. Semantic status colors,
typography, wallpaper and glass geometry stay unchanged. Preserve stored legacy
accent provenance and unknown custom hues. Browser gallery qualification remains
outstanding until exact-candidate pixels are reviewed.

#### Route-derived wallpaper selection (R005.3)

Add Follow workspace to the existing scene selector without changing the default
Canopy or Off motion preference. Resolve only the mounted canonical route ID.
Work uses the harness tree; Explore uses knowledge canopy; Operate uses connector roots.
The workspace entry or unknown context uses neutral fluid/light. Named scenes
remain persisted manual overrides. Route selection is decorative context, not
activity, graph topology, conversation identity, or weather evidence. Preserve
renderer budgets, lifecycle cleanup and the stable task/chat subtree. Broader
evidence-bound activity acceptance remains open.

R005.3 now rolls up two distinct obligations without changing its original text.
R005.3.1 covers route selection and manual overrides; R005.3.2 retains evidence-bound
activity and topology. The latter remains planned with no fake implementation markers.

#### Wallpaper default policy update (R005.4)

The latest user direction supersedes the earlier Off-default policy above.
Missing or invalid motion preferences now use Subtle, capped at 12 frames per second.
Keep the Canopy scene default and all valid saved choices, including Off and manual scenes.
Persistence writes only on explicit selection, so no preference migration is needed.
Reduced motion, resource constraints, hidden/offscreen pauses and material safeguards still take precedence.
No weather, audio, live activity or topology defaults change.
The accepted static glass golden now explicitly selects Off; it is not the animated default capture.
Review separate new-default screenshots and keep the original golden unchanged.

### Professional cross-domain interface (amendment 2026-12-03)

The owner asked for a production-grade interface for professionals in domains such as legal and medical work.
It keeps an Arbora glass identity but must be calm, simple and quick to use.
This supersedes the Subtle wallpaper default of the R005.4 policy update above. Wallpaper motion now defaults to Off.
The measured findings and click counts are in [research.md](research.md).

#### Delivery order

1. Foundations (R002.2, R002.3, R002.5, R002.6, R005.6): token roles, chrome-only glass, more-contrast mode, data typography and the plain default backdrop.
   Other overstory lanes build on these names; later changes keep them stable.
2. Domain layer (R002.4): allowlisted token presets selected through the appearance provider.
3. Interaction (R003.1, R003.2, R006.1, R006.2): palette actions and recents, the shortcut registry, Undo and saved views.
4. Acceptance (R003.3, R010.1): the per-screen accessibility run and the workspace budgets.

#### Design decisions

- Content surfaces are opaque. Glass stays on the header rail, the workspace map and overlays.
- Blur runs only over an image backdrop. The plain default needs no blur, which removes the measured frame cost.
- The photograph and scenes stay available as opt-in choices under an Advanced background disclosure.
- Existing token names stay; values change. New roles are additive, so consumers need no rename.
- Domains change tokens only. A component never branches on the domain.
- Saved views and recents store URL state only, never record content.
- The two-shell inconsistency (finding F7) belongs to the app-surface owner. This spec removes only the decorative headings.

## Phase 2: Task approach

Order the work producer first: tokens and primitives, then the shell rows, then the planned acceptance rows (R002.1.2, R004.1.2, R004.2.2, R005.3.2, R008, R010). Rows on different files run in parallel. Each task line in tasks.md names one row.

## Complexity Tracking

None. The constitution check passed with no violation.

## Build contract

The change must meet these gate thresholds from the organization constitution table.

- Cyclomatic complexity 10 and cognitive complexity 15 per function (`pipelines_hooks/complexity`).
- Words per sentence 20 (`ste`).
- Clone similarity 0.85 blocking at 40 tokens (`dupehound`).
- KISS limits from `.config/kiss.toml`: 35 statements, 15 locals, 20 calls, 3 positional arguments, 4 indentation levels, 300 lines and 10 functions per file.
- Pre-land fast set: `format`, `hygiene`, `secrets`, `types`, `tests-fast`; post-land set: `spec`, `tests`, `supply-chain`.

Repository commands: `pnpm lint`, `pnpm typecheck`, `pnpm test:coverage` (thresholds: lines 90, functions 90, branches 85, statements 90 from vitest.config.ts) and `pnpm test:e2e` for browser rows.

No scanner gaming, no suppression and no duplicate implementation: a row reuses the helper named in its `Shape:` sentence.

## Production caller chain

Entry point: the browser loads `src/main.tsx:13`, which installs the style nonce (`src/main.tsx:7`) and mounts `App`; `App` wraps each route in `WorkspaceFrame` (src/App.tsx:375), which renders the map, the wallpaper (src/components/workspace/WorkspaceFrame.tsx:133) and the route content from the `src/components/ui/` primitives. The server sends the policy through `SecurityHeadersMiddleware` (agent/overstory/server.py:762). Obsolete paths to delete: none.

## Cross-repo seams

- Design-token package npm release lane: `OVERSTORY-DESIGN-R015.6` consumes the pipelines publish lane `PIPE-RELEASE-R033`; the wire shape, lane inputs and refusal codes are named in [contracts/npm-release-lane.md](contracts/npm-release-lane.md).
- Seam: choice of the reasoning setting: `ARBORA-OPS-R878.1`, `ARBORA-OPS-R930.1`, `ARBORA-OPS-R930.3`. Contract: [reasoning-choice.md](contracts/reasoning-choice.md).
