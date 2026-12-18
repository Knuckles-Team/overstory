# OVERSTORY-DESIGN — Accessible Arbora browser design system

Part: webui.design — Browser Design System

**ID:** OVERSTORY-DESIGN
**Owner:** overstory
**Related ID:** OVERSTORY-DESIGN-R001
**Delivery:** specified; acceptance audit open
**Acceptance:** open

## Outcome

A contributor builds new Arbora browser surfaces from one documented set of tokens, responsive patterns and interaction states. Chat, Atlas and an operational form remain usable by keyboard, screen reader, touch and reduced-motion users. Visual review compares a stable before/after screenshot set, and new components reuse the existing UI primitives. The design guidance can be used with the universal spec/design/accessibility skills, but this spec is complete without installing any external skill or reading a private document.

## User scenarios and testing

### User Story 1 - Complete a task by keyboard and reduced motion (Priority: P1)

A keyboard, screen-reader or reduced-motion user completes the chat, Atlas query and operational form journeys. The user needs visible focus, named controls and distinct state text so that no task depends on color, gesture or animation.

**Acceptance scenarios**

1. Given a keyboard-only user on the chat, Atlas or form journey, When they tab through every control, Then each control has an accessible name and a visible focus indicator, and a closed dialog returns focus to its trigger.
2. Given `prefers-reduced-motion` is set, When the page loads, Then nonessential animation is off and status feedback stays visible.
3. Given a read is loading, empty, stale, denied, failed or pending, When the view renders, Then each state shows distinct text in addition to color.

### User Story 2 - Use every route at any viewport (Priority: P2)

A mobile or tablet user reaches every route and action from 320 CSS px to ultrawide, and keeps drafts and focus through resize, fold and zoom.

**Acceptance scenarios**

1. Given a 320 CSS px viewport, When the user opens any route, Then no whole-page horizontal overflow occurs and every required action is reachable.
2. Given an unsent draft, When the viewport resizes or the on-screen keyboard opens, Then the draft, selection and focus remain.

### User Story 3 - Load the interface under the strict style policy (Priority: P2)

An operator serves the built interface under the strict style policy and sees no blocked font or style.

**Acceptance scenarios**

1. Given the served policy, When the page loads, Then Inter loads from the same origin and no remote font or stylesheet is requested.
2. Given two HTML responses, When each is read, Then each carries a different style nonce.

### User Story 4 - Choose a calm, bounded wallpaper (Priority: P3)

A user picks a wallpaper scene and motion level, and may preview weather by hand.

**Acceptance scenarios**

1. Given the saved choice Off, When the workspace loads, Then the static scene shows and no wallpaper animation runs.
2. Given Follow workspace, When the user changes route, Then the scene follows the route and shows no invented activity.

### User Story 5 - Do professional work quickly in a calm interface (Priority: P1)

A legal or medical professional reads records for long periods and repeats the same tasks many times a day.
The person needs calm, still content surfaces and short keyboard paths, so that attention stays on the work.

**Acceptance scenarios**

1. Given a fresh profile, When a workspace route loads, Then the backdrop is plain, content surfaces are opaque and nothing animates after data settles.
2. Given the command palette, When the person types and presses Enter, Then the highlighted destination or action runs without a pointer.
3. Given a reversible action, When the person runs it, Then it applies at once and offers Undo instead of a confirmation.
4. Given a domain theme, When an operator selects it, Then only the accent and density tokens change.

## Edge Cases

- A browser without `VisualViewport` keeps the layout viewport sizing.
- A browser that denies local storage keeps default appearance and stays usable.
- Forced-color and reduced-transparency modes replace glass with opaque surfaces.
- A hidden document or constrained device shows the static wallpaper.
- A missing or stale evidence record never draws activity or topology.

## Assumptions

- The three named journeys (chat, Atlas query and an operational form) are the first acceptance scope; a new journey adds its own evidence.
- Contrast targets follow WCAG 2.2 AA and are measured on composited pixels.
- Weather following needs an explicitly chosen location and an authorized provider; the manual preview needs neither.
- Native device, manual screen-reader and installed-provider acceptance run on the exact release candidate.

## Requirements

| ID | Behavior | Proof |
|---|---|---|
| OVERSTORY-DESIGN-R002 | Document semantic color, type, spacing, focus, density and state tokens with light/dark contrast targets. Use current `src/index.css` tokens as the source | Token audit and snapshots |
| OVERSTORY-DESIGN-R003 | Every control has an accessible name and visible focus. Repeated filter rows name their individual clauses. Dialogs trap/restore focus | Chat/Atlas/form keyboard E2E |
| OVERSTORY-DESIGN-R004 | Responsive patterns cover 320px mobile through desktop without horizontal overflow or hidden required actions | Viewport matrix and screenshot diff |
| OVERSTORY-DESIGN-R005 | Gestures have click/keyboard alternatives; `prefers-reduced-motion` disables nonessential motion without hiding feedback | Touch and reduced-motion E2E |
| OVERSTORY-DESIGN-R006 | Loading, empty, stale, denied, error, success and pending states are distinct in text as well as color. Long operations are interruptible where safe | State-fixture rendered tests |
| OVERSTORY-DESIGN-R007 | No new duplicate UI primitives or unsolicited telemetry. Any third-party idea is paraphrased only after license review | Source diff and dependency audit |
| OVERSTORY-DESIGN-R008 | Inter font files ship inside the build with `@font-face` and a fallback stack. No remote font or stylesheet import | Browser probe under the served policy |
| OVERSTORY-DESIGN-R009 | Each HTML document gets a fresh style nonce. Runtime `<style>` injectors carry it or ship bundled CSS. No `'unsafe-inline'` for style elements | Server nonce tests and browser probe |

The review covers one chat flow, Atlas query/filter/result flow, and one operational form with both successful and denied outcomes. It does not declare the entire application WCAG conformant based on those journeys. A new journey must add its own acceptance evidence. The spec's assets are local screenshot fixtures and token documentation under this feature directory or the existing component system; no private host is required.

## Design guidance assimilation

OVERSTORY-DESIGN-R001 distills useful outside accessibility, responsive, interaction and visual guidance into this component system and the public universal design/accessibility skills. Review each candidate pattern for license, overlap and observable user benefit before adding it. Keep the existing `src/components/ui/` primitives and `src/index.css` tokens as the implementation seams; use a workflow across the current atomic skills if a review spans several disciplines. The review rubric ranks keyboard and screen-reader failure first, then hidden mobile actions, unclear feedback, motion sensitivity and visual polish. It must include a documented before/after review of chat, Atlas and an operational form at phone and desktop widths. Do not install duplicate skill names, copy unlicensed skill text, add a remote critique service, or introduce unsolicited telemetry. A design review is local and reproducible from synthetic fixtures.

## Completion

BUILT requires merged token/interaction guidance and any source adjustments. ACCEPTED requires measured WCAG 2.2 AA checks on the three named journeys, human review of screenshots, responsive/reduced-motion tests and exact commit/CI evidence. The absence of telemetry and duplicate primitives must be verified, not assumed.

Requirement IDs are defined in [requirements.md](requirements.md); delivery state per ID is in `status.json`.

## Strict style policy (OVERSTORY-DESIGN-R008, OVERSTORY-DESIGN-R009)

The server sends `style-src-elem 'self'`. The browser blocks any inline `<style>` element without a matching nonce. A probe of the built bundle under that policy found four sources of blocked styles.

| Source | Behavior | Fix |
|---|---|---|
| `src/index.css` | Imports Inter from a remote font service | Self-hosted `src/assets/fonts/InterVariable.woff2` (SIL OFL 1.1) with `@font-face` |
| sonner | `__insertCSS` appends an empty `<style>`, then fills it; this triggers the empty-content hash violation | A pnpm patch removes the call; `src/index.css` imports `sonner/dist/styles.css` |
| Radix Select and ScrollArea | Render a fixed viewport `<style>` element | `src/components/ui/select.tsx` and `scroll-area.tsx` pass the document nonce |
| react-remove-scroll (Radix Dialog, Select, Menu) | Inserts scroll-lock rules through react-style-singleton | `installCspNonce()` sets `__webpack_nonce__`, which get-nonce reads |

The vite `html.cspNonce` option writes a placeholder into `<meta property="csp-nonce">`. `SecurityHeadersMiddleware` buffers each HTML response, replaces the placeholder with a fresh nonce, and adds the nonce to both style directives. It drops `etag` and `last-modified` and sets `cache-control: no-store` on that document. A directive with an acknowledged `'unsafe-inline'` relaxation receives no nonce, because a nonce disables `'unsafe-inline'`. `src/lib/csp-nonce.ts` reads the nonce for client code. The application does not use the next-themes provider, so next-themes injects no script or style.

## Complete responsive Arbora workspace

This extension is SPECIFIED, not an implementation or acceptance claim. It extends the existing owner rather than creating a duplicate redesign specification. The current-state feature inventory and migration obligations are in [the app-surface inventory](../arbora-app-surface/workspace-coverage.md). Every feature remains in scope on mobile and every permitted semantic leaf is directly navigable.

- OVERSTORY-DESIGN-R002.1: Purposeful density and Arbora visual hierarchy.
- OVERSTORY-DESIGN-R004.1: Full mobile and arbitrary-aspect feature parity.
- OVERSTORY-DESIGN-R004.2: Resize, fold and visual viewport continuity.
- OVERSTORY-DESIGN-R005.1: Accessible interruptible semantic zoom.
- OVERSTORY-DESIGN-R010: Measured performance under representative load.

## Canopy Glass theme completion path

The original sage/ivory material language extends this specification, not a new
owner or theme API. OVERSTORY-DESIGN-R002.1.1 defines material and density,
R004.1.1 defines the fully expanded responsive header, and R005.2 defines
meaningful interruptible motion. Their shared-shell and existing Explore journey
slice is OVERSTORY-APPS-R049.2.1. The current component, token, logo, route, identity
and WebMCP contracts remain authoritative.

The header uses available width and reflows visibly into rows. It never becomes a centered capsule or hides main context navigation/search. Keep a useful resizable
map, dominant center and only real selected-evidence detail. Opaque reading
surfaces and reduced-motion/transparency/forced-color alternatives preserve
information. No decorative panels, invented data or idle visual effects count as
density or dynamism.

Theme completion still includes all Work/Explore/Operate capabilities, graph,
editor, run, administration and authentication surfaces. The existing R002–R006,
R010, OVERSTORY-APPS-R049.1.2/R049.2/R050 obligations remain open. Source tests,
synthetic rendered screenshots and a polished shell cannot establish full
redesign, accessibility, mobile, performance or served-provider acceptance.

## Context-aware wallpaper options

OVERSTORY-DESIGN-R005.3 adds scene selection and truthful activity mapping.
OVERSTORY-DESIGN-R005.4 adds wallpaper controls and lifecycle safeguards.
OVERSTORY-DESIGN-R005.5 adds optional weather-linked ambience and explicit manual previews.
R010 retains performance acceptance; R002.1.1 retains material and contrast acceptance.
Scene names describe appearance, never product destinations or backend authority.
Chat, Knowledge and Tools remain the visible destination labels.
The first proof covers Sunlit canopy and Fluid gradient behind the existing glass surfaces.
Roots represent source connectors; the trunk represents the harness; branches and leaves represent knowledge.
Light represents workspace attention. Weather follows actual conditions only after explicit opt-in.
Event-bound ecosystem scenes follow the first proof; optional weather scenes come last.
This amendment adds no renderer, shader dependency, backend event contract or release prerequisite.
Existing source receipts do not prove these new requirements.

## Canonical design-token source (OVERSTORY-DESIGN-R015)

OVERSTORY-DESIGN-R015 rolls up seven child rows. The browser token set lives once in
`packages/design-tokens/tokens.json`, a DTCG-format file; the `src/index.css` theme blocks,
the package CSS, the typed module and the terminal colour map are generated from it, and the
drift check fails the build, the pre-commit hooks and CI when any artifact diverges. The
`@knuckles-team/arbora-design-tokens` package ships the source, the CSS, the terminal map and
the typed module, the last as compiled JavaScript and type declarations the package's own
`prepack` step emits from the generated source at pack time; `dist/` is gitignored build
output and is never committed. The package publishes under the organization npm scope through
the shared npm lane: a `design-tokens-v<version>` tag publishes the tagged version from a
GitHub-hosted job with provenance. Its README documents the per-target subsets and the
`--extend` namespaces an app uses for domain tokens. The source also carries the biome
palette (seven accent hue families with status, category and series roles) and the
feature-motion scale every surface reuses.

**Acceptance scenarios**

1. Given the token file, When the drift check runs, Then every generated artifact and the `src/index.css` marker region match it byte for byte.
2. Given a consumer target, When its subset is printed, Then the slice equals the documented group list and every terminal colour carries a 256-palette index per theme.
3. Given an app extension file, When it merges over the source, Then its namespace reaches the generated output and any collision with the core fails the merge.
4. Given the typed-module source, When the package is packed, Then the pack-time build emits the compiled module and declarations, every manifest export resolves inside the assembled pack tree, the compiled module carries the token source's values, and no compiled file is tracked in git.
5. Given a pushed `design-tokens-v<version>` tag, When the release workflow runs, Then the shared npm lane publishes the tagged version from a GitHub-hosted job with provenance, and no other ref publishes the package.
