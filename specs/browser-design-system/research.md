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
