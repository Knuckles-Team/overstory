# @knuckles-team/arbora-design-tokens

One canonical source of design tokens for every Arbora front end. The token
file is the single place a value is edited; the CSS custom properties, the
typed module and the terminal colour map are generated from it, and a drift
check fails the build, the pre-commit hooks and CI whenever a generated
artifact diverges from the source.

## Layout

| File                   | Role                                                                                                                        |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `tokens.json`          | Canonical source (DTCG 2025.10 format): `$type` and `$value` per token, dark-theme overrides under `$extensions.dark`       |
| `tokens.css`           | Generated standalone CSS: the light `:root` block plus the `.dark` overrides                                                |
| `tokens.ts`            | Generated typed module source: `designTokens`, `DesignToken` and `cssCustomProperties`                                     |
| `dist/`                | Compiled module produced at pack time: `tokens.js` and `tokens.d.ts`, emitted from `tokens.ts` by the package's own `prepack` step (`tokens:compile`). Build output: gitignored, never committed |
| `tokens.terminal.json` | Generated colour subset: every literal colour with its nearest entry in the standard 256-colour terminal palette, per theme |

Regeneration and verification happen in the overstory repository:

```bash
pnpm tokens:generate # rewrite every generated artifact from tokens.json
pnpm tokens:check    # fail when any artifact drifts from the source
pnpm tokens:compile  # emit dist/tokens.js + dist/tokens.d.ts from tokens.ts
```

## Exports

| Import                                       | Contents                                                                                                                          |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `@knuckles-team/arbora-design-tokens`          | The typed module: compiled `dist/tokens.js` with its `dist/tokens.d.ts` declarations. The generated TypeScript source `tokens.ts` ships alongside it. |
| `@knuckles-team/arbora-design-tokens/css`      | Standalone CSS custom properties for the light and dark themes.                                                                   |
| `@knuckles-team/arbora-design-tokens/json`     | The canonical token JSON, for any toolchain.                                                                                      |
| `@knuckles-team/arbora-design-tokens/terminal` | The colour subset with per-theme 256-colour fallbacks.                                                                            |

## Biome palette and feature motion

Besides the core theme, the source carries seven accent hue families (`glacier`, `lagoon`,
`jungle`, `mango`, `dragon`, `passion`, `berry`). Each has six tones: `-solid` (a fill), `-on`
(text on that fill), `-ink` (coloured text on a surface), `-vivid` (decoration only), `-soft`
(a tinted background) and `-soft-ink` (text on it); the `-on` and `-soft-ink` pairs meet 4.5:1
in both themes. `surf-0` to `surf-4`, `line`, `line-strong` and `ink-1` to `ink-3` are the
surface and ink ramps, and `series-1` to `series-7` are the data-visualisation colours. The
motion group adds the feature scale: `dur-instant`, `dur-base`, `dur-slow`, `dur-draw`,
`dur-scene`, `motion-feature`, `motion-stagger` (50 ms) and the `ease-out`, `ease-in-out`,
`ease-spring` and `ease-draw` curves. All of it is additive: no existing token changed.

## Consumer targets

Each front-end target consumes a documented subset of the token groups:

| Target        | Groups                                                       | Notes                                                                                |
| ------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| web (browser) | color, material, shadow, typography, spacing, radius, motion | Everything; the browser stylesheet's marker region is generated from the same source |
| mobile        | color, typography, spacing, radius                           | Colour, type, space and radius travel together.                                      |
| desktop       | color, typography                                            | Colour and type only.                                                                |
| terminal      | color                                                        | Every colour carries its nearest standard 256-colour palette index per theme.        |

The generator prints one target's slice as JSON:
`node scripts/design-tokens.mjs subset <target>`.

## Extension namespaces

App-domain tokens live in their own DTCG-format files and merge over the core
source with `--extend`. Extension groups pass through to the generated output
under their own names, and any group or token name that collides with the core
is rejected before anything is written. The drift check compares the core
artifacts only, so extension files stay consumer-side and the core package
remains the shared baseline.

## Publishing

The package publishes under the organization npm scope through the pipelines
`npm_pipeline.yml` reusable workflow. A pushed `design-tokens-v<version>` tag
(e.g. `design-tokens-v0.1.0`) publishes the tagged version from a
GitHub-hosted job with provenance; no other ref publishes. The compiled module
is not committed: the package's own `prepack` step runs `tokens:compile` at
pack time, so every packed or published tarball carries freshly compiled
`dist/tokens.js` and `dist/tokens.d.ts`. Install the locked dependencies of
the package directory first when packing by hand:

```bash
cd packages/design-tokens
pnpm install --frozen-lockfile
npm pack --json
```
