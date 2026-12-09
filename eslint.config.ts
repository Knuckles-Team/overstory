import pluginJs from '@eslint/js'
import eslintConfigPrettier from 'eslint-config-prettier/flat'
import eslintPluginPrettierRecommended from 'eslint-plugin-prettier/recommended'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import globals from 'globals'
import neostandard from 'neostandard'
import tseslint from 'typescript-eslint'
import react from 'eslint-plugin-react'
import { defineConfig } from 'eslint/config'
// The repo's own effect-cleanup rule. It lives in a type-checked source module
// so the rule itself is linted and type-checked like any other src file, and
// its unit test binds it to a spec row.
import { effectCleanupRule } from './src/lib/eslint/effect-cleanup.ts'

export default defineConfig(
  pluginJs.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  neostandard({ noJsx: true, noStyle: true }),
  // Accessibility lint: a class of defect no complexity or type tool can see
  // (missing alt text, unlabeled controls, non-interactive elements wired to
  // click handlers, etc.). `flatConfigs.recommended` ships its rules at
  // `error`. The initial sweep of this repo found 94 findings (76
  // label-has-associated-control, 6 no-static-element-interactions, 6
  // click-events-have-key-events, 3 no-autofocus, 1 no-redundant-roles) --
  // real defects, but too many to fix as a side effect of a gate-adoption
  // lane and too many to land at `error` without bricking every commit that
  // touches an unrelated line in one of the affected files (the same
  // "absolute gate on existing debt blocks everything" trap this repo's own
  // `lint` hook comment names for the pre-existing eslint errors). Every rule
  // in the recommended set stays ENABLED -- none disabled, no baseline file --
  // just downgraded uniformly from `error` to `warn` so the count is visible
  // on every run and a NEW instance still shows up, without blocking commits
  // on the existing 94 today.
  jsxA11y.flatConfigs.recommended,
  {
    // Downgrade every ENABLED recommended rule from `error` to `warn`,
    // preserving its options and leaving rules the preset itself turned
    // `off` (anchor-ambiguous-text, control-has-associated-label,
    // label-has-for) alone -- a naive `[rule, 'warn']` over every key would
    // have turned those back ON, which is not what "downgrade" means.
    rules: Object.fromEntries(
      Object.entries(jsxA11y.flatConfigs.recommended.rules ?? {})
        .filter(([, config]) => (Array.isArray(config) ? config[0] : config) !== 'off')
        .map(([rule, config]) => [rule, Array.isArray(config) ? ['warn', ...config.slice(1)] : 'warn']),
    ),
  },
  eslintPluginPrettierRecommended,
  eslintConfigPrettier,
  { files: ['src/**/*.{js,mjs,cjs,ts,tsx}', '*.{js,mjs,cjs,ts,tsx}'] },
  {
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    ignores: [
      // Sibling source checkouts are other repositories; they lint themselves.
      '.uv-workspace-siblings/**',
      '**/dist/**',
      '**/build/**',
      'server/**',
      'node_modules/**',
      '**/.venv/**',
      'scratch/**',
      'agent/**',
      // openapi-typescript's output (`pnpm run arbora:client:gen`); machine
      // generated from the pinned Arbora registry, never hand-edited.
      'src/lib/arbora-api/generated/schema.ts',
      // Playwright e2e specs + config live outside the app's TS build project
      // (their own tooling/tsconfig), so the typed lint can't resolve them.
      'e2e/**',
      'playwright.config.ts',
      // dependency-cruiser's config (WD4-TOOL-02) is CommonJS build tooling,
      // not app source, so it is outside `tsconfig.json`'s `include` and the
      // typed lint cannot resolve it either -- same class as the two above.
      // ★ This error appeared ONLY on the merged tree: WD4-TOOL-02 added the
      // file and WD4-WEB-00 wired eslint to lint everything, and neither lane
      // could see the interaction from its own branch. Both were green
      // individually; the combination was not.
      '.dependency-cruiser.cjs',
      // scripts/ (pre-commit hook entries, GOC-28's no-fabrication gate) is
      // plain Node ESM run directly via `node scripts/*.mjs`, not part of
      // `tsconfig.json`'s `include` -- same "outside the TS build project"
      // reason as e2e/ above, not a suppression of anything real (scripts/
      // previously held only .py files, which eslint never covered anyway).
      'scripts/**',
      'commitlint.config.js',
      'vitest.config.ts',
      'vite.config.ts',
    ],
  },
  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          caughtErrors: 'all',
          caughtErrorsIgnorePattern: '^_',
          destructuredArrayIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          ignoreRestSiblings: true,
        },
      ],
      // Core ESLint's own no-unused-vars (neostandard's base, left ON
      // alongside the typed rule above) checks `vars: 'all'` -- including a
      // `for await (const _x of ...)` loop binding, which is a variable
      // declaration, not a function argument (`args: 'none'` already skips
      // those). It had no `varsIgnorePattern`, so it never recognized this
      // repo's established `_`-prefix "intentionally unused" convention
      // (already used for function parameters, e.g. mockTransport.ts's
      // `_level`) for loop variables specifically. Mirrors neostandard's
      // other defaults; only `varsIgnorePattern` is added.
      'no-unused-vars': [
        'error',
        {
          vars: 'all',
          args: 'none',
          caughtErrors: 'none',
          ignoreRestSiblings: true,
          varsIgnorePattern: '^_',
        },
      ],
      '@typescript-eslint/restrict-template-expressions': [
        'error',
        {
          allow: [{ name: ['Error', 'URL', 'URLSearchParams'], from: 'lib' }],
          allowAny: true,
          allowBoolean: true,
          allowNullish: true,
          allowNumber: true,
          allowRegExp: true,
        },
      ],
      '@typescript-eslint/no-non-null-assertion': 'off',
      'no-void': ['error', { allowAsStatement: true }],
    },
  },
  // --- Shared lint contract: the frontend rule families ---------------------
  // Composes the fleet's shared TypeScript lint preset contract (the
  // `reference/ts-lint-preset.md` standard the pipelines repo publishes). Each
  // rule below is proved to fail on a known-bad input before its pass is
  // trusted, and a lint run states the files it scanned; a run over an empty
  // universe fails. Severity follows the contract's ledger rule: a clause with
  // zero existing debt lands at `error`; a clause carrying measured debt starts
  // at `warn` with a counted burn-down ledger (an owner and a review-by date)
  // that flips it to `error` -- never a self-updating baseline or an exemption
  // list. The accessibility downgrade above is the same ledger shape.
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: {
      react,
      overstory: { rules: { 'effect-cleanup': effectCleanupRule } },
    },
    rules: {
      // HTML rendering safety: the raw-HTML injection point is refused, and
      // rendered markup passes an approved sanitizer. The initial sweep found
      // zero `dangerouslySetInnerHTML` in src, so this lands at `error` with no
      // existing debt for it to block.
      'react/no-danger': 'error',
      // Effect cleanup: an effect that registers a listener, subscription or
      // timer must return a cleanup. The repo's own behaviour-keyed rule; a
      // runtime mount/unmount leak test is its documented companion (static
      // analysis cannot see through a custom hook or a by-reference callback).
      // Measured at `error`: the whole-repo sweep found zero effects that
      // register without returning a cleanup, so there is no debt for this
      // clause to carry and it lands at error per the contract's ledger rule.
      'overstory/effect-cleanup': 'error',
      // Named exports: a default export is refused in its declaration form. The
      // repo carries a measured count of default exports today, so this starts
      // at `warn`; a burn-down ledger flips it to `error`. Declaration files
      // keep their legitimate `export default` (the override block below).
      'no-restricted-syntax': [
        'warn',
        {
          selector: 'ExportDefaultDeclaration',
          message: 'Modules export named symbols; a default export is refused. Export the symbol by name.',
        },
      ],
    },
  },
  {
    // Declaration files legitimately use `export default` for module
    // augmentation, so the named-exports clause does not bind them. This later
    // block overrides the rule for `.d.ts` only; the other two families are
    // no-ops on declaration files (no JSX, no effects).
    files: ['src/**/*.d.ts'],
    rules: { 'no-restricted-syntax': 'off' },
  },
  {
    languageOptions: {
      parserOptions: {
        projectService: {
          // The route-metadata seam is plain Node ESM shared by the app and
          // scripts/site-route-registry.mjs, so it sits outside tsconfig's
          // TypeScript-only project. The default project still lints it with
          // full type information instead of failing to parse it.
          allowDefaultProject: ['src/lib/route-metadata-seam.mjs'],
        },
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    // Test & e2e code legitimately uses mocks, fixtures, and assertions that the
    // strict type-checked preset flags as "technically valid but unnecessary".
    // typescript-eslint recommends relaxing these for test files rather than
    // contorting mock setup — production code keeps the full strict baseline.
    files: [
      '**/__tests__/**',
      '**/*.test.{ts,tsx}',
      '**/*.spec.{ts,tsx}',
      'src/**/setup.ts',
      'e2e/**',
      'playwright.config.ts',
    ],
    rules: {
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unnecessary-type-assertion': 'off',
      '@typescript-eslint/non-nullable-type-assertion-style': 'off',
      '@typescript-eslint/no-base-to-string': 'off',
      '@typescript-eslint/no-unnecessary-condition': 'off',
      '@typescript-eslint/unbound-method': 'off',
      '@typescript-eslint/no-extraneous-class': 'off',
      '@typescript-eslint/require-await': 'off',
    },
  },
)
