# OVERSTORY-DESIGN research: professional cross-domain interface audit

This file records the evidence behind the professional interface rows (OVERSTORY-DESIGN-R002.2 to R002.6, R003.1 to R003.3, R005.6, R006.1, R006.2 and R010.1).
It extends the existing owners in [requirements.md](requirements.md); it is not a new spec.

## Method

- Build: the production bundle, served under the real default content security policy by `e2e/fixtures/strict-style/serve.mjs`.
- Data: the synthetic documentation fixture in `e2e/fixtures/documentation-screenshots.mjs`, plus twelve synthetic records. Every other API path answers 501.
- Screens: Work, Explore, Operate, Chat, Knowledge, Graph, Dashboards, Table explorer, Workflows, Usage, System status, Administration, Configuration, Memories and Decisions.
- Variants: 1440×900 and 390×844 CSS px, light and dark, reduced motion with more contrast, and four-times CPU slowdown with and without glass.
- Contrast: each visible text element is composited over its ancestor backgrounds. Glass routes are measured over the field floor and over white, and the worse value counts.
- Accessibility: an automated WCAG 2.2 A and AA rule engine per screen, plus 25 keyboard Tab stops on Work.
- Frames: the 95th percentile of 90 idle animation frames after the route settles. The browser renders in software, which stands in for a low-end graphics device.
- Six browsers ran in parallel. Load timings are therefore pessimistic; the bound budget test runs one browser.

Evidence images live in [evidence/](evidence/). File names give the screen and variant.

## Findings

Each finding names the measured value, the criterion it fails and the fix row.

| # | Finding | Measured | Criterion | Fix row |
|---|---|---|---|---|
| F1 | Background blur costs frames on low-end rendering. Glass covers 64 to 78 percent of the viewport on Work, Explore, Operate, Usage and Chat. | Idle frame p95 333 to 417 ms with glass; 16.7 to 16.8 ms on the same routes with opaque surfaces. | Stable 60 fps: idle p95 at most 16.7 ms. | R002.3, R010.1 |
| F2 | The decorative wallpaper animates by default behind work content. | The wallpaper canvas changed between two samples 400 ms apart on all four workspace routes. | No ambient motion behind content read for long periods. | R005.6 |
| F3 | Content surfaces are translucent over a photograph. Reading and record panels let the leaves show through. | `--glass-reading` 51 percent and `--glass-primary` 41 percent opacity; 12 translucent content containers on Explore. Breadcrumb text sits directly on the photograph at 3.04:1. | Content opaque and calm; text at least 4.5:1 over the worst backdrop. See `evidence/before-explore-wide-light.webp`. | R002.3, R005.6 |
| F4 | The focus ring loses contrast on light glass chrome. | `--ring` #245F70 over light chrome on the field floor: 2.22:1. | Non-text contrast at least 3:1 (WCAG 2.2 SC 1.4.11, 2.4.13). | R002.3 |
| F5 | Status and error text uses hard-coded palette utilities instead of semantic tokens. | An amber error message on Usage reads 1.84:1; a read-only badge on Dashboards reads 3.0:1. The source holds 677 hard-coded palette utilities. | Text at least 4.5:1; colors come from semantic roles. | R002.2, R003.3 |
| F6 | Automated accessibility rules fail on every audited screen. | Name does not contain visible label: 15 of 15 screens, 204 nodes (for example "Browse" named "Browse workspace"). Disallowed ARIA attribute (critical): chat input on Chat and Work. Unnamed button (critical): Graph. Color contrast (serious): 4 screens, 18 nodes. | Zero serious or critical violations per screen. | R003.3 |
| F7 | Decorative noise and two navigation models. Gradient-clipped headings appear 7 times. The older shell shows a robot emoji and a different product name and navigation. | 7 gradient headings; 2 shells with different brand, navigation and header. See `evidence/before-decisions-wide-light.webp`. | Calm, consistent navigation; no decorative effects in work views. | R002.2 (headings); shell unification routed to the app-surface owner |
| F8 | Common tasks take too many steps. The palette lists destinations only, Enter does not select, and there are no actions, recents or saved views. The workspace has no shortcut sheet. | See the click table below. | Fewer clicks; recognition over recall. | R003.1, R003.2, R006.2 |
| F9 | Layout shifts on load at phone width. | Cumulative layout shift 0.105 to 0.563 on 13 of 15 screens at 390×844; Explore 0.563, Work 0.506. | CLS at most 0.1. | R010.1 |
| F10 | Settings show eight flat selects, including wallpaper and weather, in one popover. Time values show raw machine format, and numbers are not tabular. | 8 selects at one level; Operate shows `2026-01-15T12:00:00.000Z`; 2 of 2 numeric cells lack tabular numerals. | Progressive disclosure; plain language; tabular numerals in data. | R002.6, R005.6 |
| F11 | Controls use many radii, and record rows are tall. | 6 to 7 distinct radii on interactive controls per workspace route (0 to 999 px). Record rows are 84 px; 5 of 12 records are visible at 1440×900. | Consistent radius roles; compact density shows more records. | R002.2, R002.6 |
| F12 | Load is slow on the reference slowdown. | Largest contentful paint 2.25 to 3.54 s unthrottled (11 of 14 measured screens above 2.5 s); 5.8 to 8.9 s at four-times slowdown. | LCP at most 2.5 s on the declared reference. | R010.1 (measured with one browser; regressions fixed in the owning route) |

What passed: text contrast in the workspace routes at rest (5.55:1 or better over the worst backdrop), visible focus at all 25 Tab stops on Work, no text below 12 px on wide layouts, and reduced motion stopping the wallpaper.

## Click and keystroke counts for top tasks

Counts exclude typed search text. "Keys" counts non-text keys and shortcuts.

| Task | Before | Target |
|---|---|---|
| Open a record by name from Chat | 3 clicks + 1 key (Knowledge, search field, Enter, record) | 1 click + 2 keys (palette, Enter, record) |
| Switch to dark theme | 3 clicks (Settings, theme list, option) | 0 clicks + 2 keys (palette, Enter) |
| Switch to comfortable density | 3 clicks | 0 clicks + 2 keys |
| Open a palette match by keyboard | 5 keys (palette, 3 Tab, Enter) | 2 keys (palette, Enter) |
| Reopen a recent destination | Repeat the original path (at least 2 clicks) | 0 clicks + 2 keys (palette, Enter on the first recent item) |
| Find the keyboard shortcuts on a workspace route | Not reachable | 1 key (`?`) |
| Return to a saved filtered view | Repeat the query (at least 3 clicks) | 0 clicks + 2 keys (palette, Enter) |

## Patterns adopted

Each pattern is described generically; no product is copied.

- One command palette reaches destinations, records, actions, recents and saved views. Enter runs the highlighted entry.
- One shortcut registry drives both the key handler and the shortcut sheet, so the sheet cannot drift.
- Reversible actions apply at once and offer Undo; confirmation stays for irreversible actions only.
- Saved views store only the URL state, so every view is a shareable deep link.
- Glass is chrome only, with an opaque-enough backing. Content is opaque, flat and still.
- Domains tune accent and density through an allowlisted token layer, never through component forks.
- Motion confirms a state change in 150 to 250 ms and never loops in a work area.

## Grounding

- Tokens: `src/index.css:142` declares the type, spacing, radius, elevation, motion and target roles for `OVERSTORY-DESIGN-R002.2`.
- Theme provider: `src/components/theme-provider.tsx:88` defines `ThemeProvider` for `OVERSTORY-DESIGN-R002.4`.
- Workspace frame: `src/components/workspace/WorkspaceFrame.tsx:112` defines `WorkspaceFrame` for `OVERSTORY-DESIGN-R002.3` and `OVERSTORY-DESIGN-R004.1.2`.
- Wallpaper: `src/components/workspace/WorkspaceWallpaper.tsx:118` defines `WorkspaceWallpaper` and `src/components/workspace/WorkspaceWallpaper.tsx:6` sets `WALLPAPER_BUDGET` for `OVERSTORY-DESIGN-R005.4` and `OVERSTORY-DESIGN-R010.1`.
- Wallpaper evidence: `src/components/workspace/wallpaperEvidence.ts:52` accepts or refuses records for `OVERSTORY-DESIGN-R005.3.2`.
- Knowledge-graph 3D scene: `src/components/knowledge-graph-3d/Graph3DCanvas.tsx:1` is the surface that `OVERSTORY-DESIGN-R012` governs.
- Interaction contract: `interaction-contract.md:1` holds the shared interaction rules.
- Existing rows: `OVERSTORY-DESIGN-R002`, `OVERSTORY-DESIGN-R003`, `OVERSTORY-DESIGN-R004`, `OVERSTORY-DESIGN-R005` and `OVERSTORY-DESIGN-R012`.
- Cross-repo rows: `CONN-CRAFT-SUITE-API-APPS-R010`, `CONN-CRAFT-SUITE-API-APPS-R017`, `CONN-CRAFT-SUITE-API-APPS-R020` and `OVERSTORY-CITYHOST-R008`.

## Assumptions

- A-1: The refusal states of the wallpaper gate are lowercase words, so they cannot be refusal codes. Status: decided D-1. Decision: rows state `Refuses: none.` and name the states in the Outcome.
- A-2: The 3D scene rows `OVERSTORY-DESIGN-R012.1` to `OVERSTORY-DESIGN-R012.10` describe files that do not exist. Status: decided D-2. Decision: those rows keep their specified behaviour and status stays computed.
- A-3: The spacing roles skip steps 5 and 7. Status: resolved-by-fact `src/index.css:156`. Decision: the data model lists the six declared steps.

## Gap sweep

- crud: n/a: the interface design system stores no records
- consumers: OVERSTORY-DESIGN-R002.3
- config: OVERSTORY-DESIGN-R005.5
- docs: OVERSTORY-DESIGN-R012.8
- observability: n/a: the rows draw interface elements and emit no trace event or metric
- security-privacy: OVERSTORY-DESIGN-R005.3.2
- performance: OVERSTORY-DESIGN-R010.1
- deploy: n/a: the tokens and components ship in the overstory bundle
- non-goals: OVERSTORY-DESIGN-R012

## Contradictions

- same-repo: C-1, C-2 and C-3 below
- cross-repo-index: none found; every cited row of another repository exists in the index
- constitution: none found; the design system only shows served data
- ecosystem-boundaries: C-3 below
- C-1: Row `OVERSTORY-DESIGN-R002.2` lists `--space-1` to `--space-8`, while `src/index.css:156` declares six steps. Resolution: resolved `src/index.css:156`.
- C-2: Several rows call files planned that now exist, for example `src/lib/theme-domain.ts` and `src/lib/undoable.ts`. Resolution: decided D-2.
- C-3: Rows `OVERSTORY-DESIGN-R012.1` to `OVERSTORY-DESIGN-R012.10` describe a scene engine that `docs/art-direction.md` places in the arbora-city package. Resolution: decided D-3.
- C-4: Row `OVERSTORY-DESIGN-R005.3.1` named the harness, knowledge and tools routes, while `resolveWallpaperScene` at `src/components/workspace/WorkspaceWallpaper.tsx:109` maps the Work, Explore and Operate proof routes. Resolution: resolved `src/components/workspace/WorkspaceWallpaper.tsx:109`, and the row now states the code mapping.
- C-5: Row `OVERSTORY-DESIGN-R003.1` listed saved views from `OVERSTORY-DESIGN-R006.2`, while R006.2 depends on R003.1. Resolution: decided D-4.

## Decisions

- D-1: A refusal code needs an underscore. Rows that show a state or a lowercase reason state `Refuses: none.`
- D-2: Status markers stay as written, because status is computed. Row text marks a file planned only when the file is absent, and the review removed the marker from files that exist.
- D-3: The 3D scene rows stay in this spec for the knowledge-graph surface. A later owner decision may move the city scene rows to arbora-city.

- D-4: The palette row `OVERSTORY-DESIGN-R003.1` depends on no saved-view row. Row R006.2 depends on R003.1 and adds saved views to the palette list, so the edge points from the saved-view row to the palette row. The author set `Depends: none` on eight rows (R001, R008, R002.1.1, R004.1.1, R004.2.1, R005.1, R003.1 and R014); the review found no row-ID reference or code call to a row they would need before R003.1 (reversed as above), so none is a hidden dependency.
- D-5: Row `OVERSTORY-DESIGN-R005.3.1` keeps the plain-scene default of R005.6 as a constraint, not a dependency. R005.6 depends on R005.4, which depends on R005.3.1, so the reverse edge would form a cycle.

## Alternatives

- Use one token file per component. Rejected: a second token file splits the roles, so `src/index.css` stays the one source.
- Animate the wallpaper by default. Rejected: the default is static and motion needs an explicit preference.

## Review

- Author: spec-readiness author agent OV-B
- Reviewer: independent review lane (spec-review), 2026-12-11
- R-1: `OVERSTORY-DESIGN-R002.2` listed `--space-1` to `--space-8`, but `src/index.css:156` declares six steps. Closed by: OVERSTORY-DESIGN-R002.2
- R-2: `OVERSTORY-DESIGN-R005.3.1` mapped routes the code does not map. Closed by: OVERSTORY-DESIGN-R005.3.1
- R-3: `OVERSTORY-DESIGN-R003.1` and `R006.2` formed a Depends cycle through saved views. Closed by: decided D-4
- R-4: Fifteen rows marked existing files planned or new, and about twenty file:line cites had drifted. Closed by: OVERSTORY-DESIGN-R006.2
- R-5: The `Depends: none` on eight rows was checked and holds, and R005.3.1 versus R005.6 stays a constraint. Closed by: decided D-5
- Hand-checked rows: OVERSTORY-DESIGN-R001, R002.2, R003.1, R004.1.1, R004.2.1, R005.1, R005.3.1, R005.3.2, R006.1, R006.2, R008, R009, R010.1, R012.4, R014 and R002.1.1.

- Independent review (independent review lane (spec-review), 2026-12-11): mechanically verified all 58 rows against the code at the branch tip — every cited `file:line`, `file::symbol` and bound-test path resolves and each computed delivery_state is plausible — and deep-checked 6 of them semantically (Trigger/Outcome/Refuses vs implementation; bound tests assert the outcome, not just imports).
- No untrue row found: the semantic deep-check and the mechanical pass over every row agree with the code; the readiness lane's closures stand.
