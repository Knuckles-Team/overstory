/**
 * @file design-tokens-source.test.ts
 * @description Audit for OVERSTORY-DESIGN-R015: `packages/design-tokens/tokens.json` is the
 * single canonical design-token source; the CSS custom properties in `src/index.css`, the
 * package artifacts and the terminal colour fallbacks are generated from it, the drift check
 * fails on any divergence, the package manifest exports every artifact, the compiled module
 * is pack-time build output that the pack tree resolves at runtime, each consumer target
 * prints its documented subset, and app extension namespaces merge by refusal of collisions.
 * The generator script lives outside the TypeScript project, so the checks drive its CLI and
 * read the artifacts instead of importing it.
 */
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(import.meta.dirname, '../..')
const PACKAGE_DIR = join(ROOT, 'packages', 'design-tokens')
const GENERATOR = join(ROOT, 'scripts', 'design-tokens.mjs')
const SOURCE_PATH = join(PACKAGE_DIR, 'tokens.json')
const CSS_PATH = join(ROOT, 'src', 'index.css')
const BEGIN_MARKER = '/* design-tokens:begin */'
const END_MARKER = '/* design-tokens:end */'

const SUPPORTED_GROUPS = ['color', 'material', 'shadow', 'typography', 'spacing', 'radius', 'motion']
const SUPPORTED_TYPES = new Set(['color', 'dimension', 'shadow', 'cubicBezier'])
const TOKEN_NAME = /^[a-z][a-z0-9-]*$/
const REFERENCE = /^\{([a-z][a-z0-9-]*)\.([a-z][a-z0-9-]*)\}$/

interface ShadowLayer {
  color: string
  offsetX: string
  offsetY: string
  blur: string
  spread?: string
  inset?: boolean
}
interface Token {
  $type: string
  $value: unknown
  $extensions?: { dark?: unknown }
}
type Model = Record<string, Record<string, Token>>
interface TerminalEntry {
  light: string
  'light-xterm256': number
  dark?: string
  'dark-xterm256'?: number
}

function readModel(): Model {
  return JSON.parse(readFileSync(SOURCE_PATH, 'utf-8')) as Model
}

/** Pull the flat `--name: value;` declarations out of one top-level selector block. */
function readThemeBlock(css: string, selector: string): Record<string, string> {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = new RegExp(`${escaped}\\s*\\{([^}]*)\\}`).exec(css.replace(/\/\*[^]*?\*\//g, ''))
  const declarations: Record<string, string> = {}
  if (!match) return declarations
  for (const declaration of (match[1] ?? '').split(';')) {
    const trimmed = declaration.trim()
    const colonIndex = trimmed.indexOf(':')
    if (!trimmed.startsWith('--') || colonIndex === -1) continue
    declarations[trimmed.slice(0, colonIndex).trim()] = trimmed.slice(colonIndex + 1).trim()
  }
  return declarations
}

function runGenerator(args: string[], script = GENERATOR, cwd = ROOT) {
  return spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf-8' })
}

function markerRegion(source: string): string {
  const begin = source.indexOf(BEGIN_MARKER)
  const end = source.indexOf(END_MARKER)
  expect(begin).toBeGreaterThan(-1)
  expect(end).toBeGreaterThan(begin)
  return source.slice(begin, end + END_MARKER.length)
}

/** Every literal colour token in the source, keyed by token name. */
function literalColors(model: Model): Map<string, { light: string; dark?: string }> {
  const literal = new Map<string, { light: string; dark?: string }>()
  for (const tokens of Object.values(model)) {
    for (const [name, token] of Object.entries(tokens)) {
      if (token.$type !== 'color' || typeof token.$value !== 'string' || token.$value.startsWith('{')) continue
      const dark = typeof token.$extensions?.dark === 'string' ? token.$extensions.dark : undefined
      literal.set(name, dark === undefined ? { light: token.$value } : { light: token.$value, dark })
    }
  }
  return literal
}

// spec: OVERSTORY-DESIGN-R015
describe('canonical design-token source (OVERSTORY-DESIGN-R015)', () => {
  // spec: OVERSTORY-DESIGN-R015.1
  it('token_source_is_the_single_canonical_definition', () => {
    const model = readModel()
    expect(Object.keys(model).sort()).toEqual([...SUPPORTED_GROUPS].sort())

    const names = new Set<string>()
    for (const [group, tokens] of Object.entries(model)) {
      for (const [name, token] of Object.entries(tokens)) {
        expect(TOKEN_NAME.test(name), `${group}.${name}`).toBe(true)
        expect(names.has(name), `duplicate token ${name}`).toBe(false)
        names.add(name)
        expect(SUPPORTED_TYPES.has(token.$type), `${group}.${name} type`).toBe(true)
        expect(token).toHaveProperty('$value')
        const value = token.$value
        if (typeof value === 'string' && value.startsWith('{')) {
          const match = REFERENCE.exec(value)
          expect(match, `${group}.${name} reference ${value}`).not.toBeNull()
          expect(model[match?.[1] ?? '']?.[match?.[2] ?? '']).toBeDefined()
        } else if (token.$type === 'shadow') {
          expect(Array.isArray(value), `${group}.${name} shadow`).toBe(true)
          for (const layer of value as ShadowLayer[]) {
            expect(typeof layer.color).toBe('string')
            expect(typeof layer.offsetX).toBe('string')
            expect(typeof layer.offsetY).toBe('string')
            expect(typeof layer.blur).toBe('string')
          }
        } else if (token.$type === 'cubicBezier') {
          expect(Array.isArray(value), `${group}.${name} bezier`).toBe(true)
          expect((value as number[]).length).toBe(4)
        } else {
          expect(typeof value, `${group}.${name} value`).toBe('string')
        }
        const dark = token.$extensions?.dark
        if (dark !== undefined) {
          expect(Array.isArray(dark), `${group}.${name} dark shape`).toBe(Array.isArray(value))
        }
      }
    }

    const cssSource = readFileSync(CSS_PATH, 'utf-8')
    const root = readThemeBlock(cssSource, ':root')
    const dark = readThemeBlock(cssSource, '.dark')
    for (const name of names) {
      expect(Object.keys(root), `--${name} missing from :root`).toContain(`--${name}`)
    }
    expect(
      Object.keys(root)
        .map((key) => key.slice(2))
        .sort(),
    ).toEqual([...names].sort())
    const expectedDark = [...names].filter((name) => hasDark(model, name)).sort()
    expect(
      Object.keys(dark)
        .map((key) => key.slice(2))
        .sort(),
    ).toEqual(expectedDark)

    const packageCss = readThemeBlock(readFileSync(join(PACKAGE_DIR, 'tokens.css'), 'utf-8'), ':root')
    expect(root).toEqual(packageCss)
    const packageDark = readThemeBlock(readFileSync(join(PACKAGE_DIR, 'tokens.css'), 'utf-8'), '.dark')
    expect(dark).toEqual(packageDark)
  })

  // spec: OVERSTORY-DESIGN-R015.7
  it('token_source_carries_the_biome_families_and_the_feature_motion_scale', () => {
    const model = readModel()
    const literal = literalColors(model)
    const hues = ['glacier', 'lagoon', 'jungle', 'mango', 'dragon', 'passion', 'berry']
    const tones = ['solid', 'on', 'ink', 'vivid', 'soft', 'soft-ink']
    const luminance = (hex: string): number => {
      const channel = (index: number): number => {
        const value = Number.parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16) / 255
        return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
      }
      return 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2)
    }
    const ratio = (a: string, b: string): number => {
      const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x)
      return ((high ?? 0) + 0.05) / ((low ?? 0) + 0.05)
    }
    for (const hue of hues) {
      for (const tone of tones) expect(literal.get(`${hue}-${tone}`)?.dark, `${hue}-${tone} dark`).toBeDefined()
      for (const theme of ['light', 'dark'] as const) {
        const read = (name: string): string => literal.get(`${hue}-${name}`)?.[theme] ?? ''
        expect(ratio(read('on'), read('solid')), `${hue} on solid ${theme}`).toBeGreaterThanOrEqual(4.5)
        expect(ratio(read('soft-ink'), read('soft')), `${hue} soft ${theme}`).toBeGreaterThanOrEqual(4.5)
      }
    }
    for (let index = 1; index <= 7; index += 1) expect(literal.has(`series-${index}`)).toBe(true)
    for (const name of [
      'dur-instant',
      'dur-base',
      'dur-slow',
      'dur-draw',
      'dur-scene',
      'motion-feature',
      'motion-stagger',
    ]) {
      expect(model.motion?.[name], name).toBeDefined()
    }
    for (const name of ['ease-out', 'ease-in-out', 'ease-spring', 'ease-draw'])
      expect(model.motion?.[name]?.$type).toBe('cubicBezier')
  })

  // spec: OVERSTORY-DESIGN-R015.2
  it('generated_artifacts_match_the_source_and_drift_fails', () => {
    const clean = runGenerator(['check'])
    expect(clean.status).toBe(0)
    expect(clean.stdout).toContain('artifacts match the token source')

    const tmp = mkdtempSync(join(tmpdir(), 'overstory-design-tokens-'))
    try {
      mkdirSync(join(tmp, 'scripts'), { recursive: true })
      mkdirSync(join(tmp, 'packages', 'design-tokens'), { recursive: true })
      mkdirSync(join(tmp, 'src'), { recursive: true })
      const fixtureScript = join(tmp, 'scripts', 'design-tokens.mjs')
      copyFileSync(GENERATOR, fixtureScript)
      const fixturePackage = join(tmp, 'packages', 'design-tokens')
      copyFileSync(SOURCE_PATH, join(fixturePackage, 'tokens.json'))
      const generated = runGenerator(
        ['generate', '--tokens-file', SOURCE_PATH, '--out', fixturePackage],
        fixtureScript,
        tmp,
      )
      expect(generated.status, generated.stderr).toBe(0)
      const region = markerRegion(readFileSync(CSS_PATH, 'utf-8'))
      const fixtureIndex = join(tmp, 'src', 'index.css')
      writeFileSync(fixtureIndex, `/* fixture */\n${region}\n`)
      const fixtureCheck = () => runGenerator(['check'], fixtureScript, tmp)
      expect(fixtureCheck().status).toBe(0)

      const cssFile = join(fixturePackage, 'tokens.css')
      const originalCss = readFileSync(cssFile, 'utf-8')
      writeFileSync(cssFile, originalCss.replace('--background: #e9ede5;', '--background: #000000;'))
      const cssDrift = fixtureCheck()
      expect(cssDrift.status).toBe(1)
      expect(cssDrift.stderr).toContain('tokens.css')
      writeFileSync(cssFile, originalCss)

      const tsFile = join(fixturePackage, 'tokens.ts')
      const originalTs = readFileSync(tsFile, 'utf-8')
      writeFileSync(tsFile, `${originalTs}// tampered\n`)
      expect(fixtureCheck().status).toBe(1)
      writeFileSync(tsFile, originalTs)

      writeFileSync(
        fixtureIndex,
        `/* fixture */\n${region.replace('--background: #e9ede5;', '--background: #000000;')}\n`,
      )
      const indexDrift = fixtureCheck()
      expect(indexDrift.status).toBe(1)
      expect(indexDrift.stderr).toContain('index.css region')
      writeFileSync(fixtureIndex, `/* fixture */\n${region}\n`)
      expect(fixtureCheck().status).toBe(0)

      const outA = join(tmp, 'out-a')
      const outB = join(tmp, 'out-b')
      expect(runGenerator(['generate', '--tokens-file', SOURCE_PATH, '--out', outA], fixtureScript, tmp).status).toBe(
        0,
      )
      expect(runGenerator(['generate', '--tokens-file', SOURCE_PATH, '--out', outB], fixtureScript, tmp).status).toBe(
        0,
      )
      for (const file of ['tokens.css', 'tokens.ts', 'tokens.terminal.json']) {
        expect(readFileSync(join(outB, file), 'utf-8')).toEqual(readFileSync(join(outA, file), 'utf-8'))
      }

      const badSource = join(tmp, 'bad-source.json')
      writeFileSync(badSource, JSON.stringify({ color: { bad: { $value: '#04bd88' } } }))
      const badOut = join(tmp, 'bad-out')
      const rejected = runGenerator(['generate', '--tokens-file', badSource, '--out', badOut], fixtureScript, tmp)
      expect(rejected.status).toBe(1)
      expect(rejected.stderr).toContain('$type')
      expect(existsSync(badOut)).toBe(false)
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })

  // spec: OVERSTORY-DESIGN-R015.3
  it('package_manifest_exports_json_css_and_typed_module', () => {
    const manifest = JSON.parse(readFileSync(join(PACKAGE_DIR, 'package.json'), 'utf-8')) as {
      name: string
      version: string
      license: string
      type: string
      sideEffects: boolean
      scripts?: Record<string, string>
      exports: Record<string, string | { types: string; default: string }>
      files: string[]
    }
    expect(manifest.name).toBe('@knuckles-team/arbora-design-tokens')
    expect(manifest.version).toMatch(/^\d+\.\d+\.\d+$/)
    expect(manifest.license).toBe('MIT')
    expect(manifest.type).toBe('module')
    expect(manifest.sideEffects).toBe(false)

    // The typed module ships as compiled JS plus declarations: the `.` export
    // resolves to dist/, and the pack step compiles it. The compiled module is
    // build output: it is never committed and the pack step produces it.
    expect(manifest.exports['.']).toEqual({ types: './dist/tokens.d.ts', default: './dist/tokens.js' })
    expect(manifest.scripts?.['tokens:compile']).toContain('tsconfig.build.json')
    expect(manifest.scripts?.prepack).toContain('tokens:compile')
    const trackedDist = spawnSync('git', ['ls-files', 'packages/design-tokens/dist'], {
      cwd: ROOT,
      encoding: 'utf-8',
    })
    expect(trackedDist.status).toBe(0)
    expect(trackedDist.stdout.trim()).toBe('')
    const ignoredDist = spawnSync('git', ['check-ignore', 'packages/design-tokens/dist/tokens.js'], {
      cwd: ROOT,
      encoding: 'utf-8',
    })
    expect(ignoredDist.status).toBe(0)

    // Assemble the pack tree the way the pack step builds it: the manifest's
    // file list plus a fresh compile into a temporary dist, then every export
    // must resolve inside the assembled tree.
    const packRoot = mkdtempSync(join(tmpdir(), 'overstory-design-tokens-pack-'))
    try {
      // npm always ships the manifest itself; the pack tree carries it too.
      copyFileSync(join(PACKAGE_DIR, 'package.json'), join(packRoot, 'package.json'))
      for (const file of ['tokens.ts', 'tokens.css', 'tokens.json', 'tokens.terminal.json', 'README.md']) {
        copyFileSync(join(PACKAGE_DIR, file), join(packRoot, file))
      }
      const distDir = join(packRoot, 'dist')
      mkdirSync(distDir)
      const tsc = join(ROOT, 'node_modules', 'typescript', 'bin', 'tsc')
      const compiled = spawnSync(
        process.execPath,
        [tsc, '-p', join(PACKAGE_DIR, 'tsconfig.build.json'), '--outDir', distDir],
        { cwd: ROOT, encoding: 'utf-8' },
      )
      expect(compiled.status, compiled.stderr).toBe(0)
      for (const file of ['tokens.js', 'tokens.d.ts']) {
        expect(existsSync(join(distDir, file)), `dist/${file}`).toBe(true)
      }
      for (const target of Object.values(manifest.exports)) {
        const paths = typeof target === 'string' ? [target] : [target.types, target.default]
        for (const relative of paths) {
          expect(existsSync(join(packRoot, relative)), `export ${relative}`).toBe(true)
        }
      }
      for (const file of ['dist', 'tokens.ts', 'tokens.css', 'tokens.json', 'tokens.terminal.json', 'README.md']) {
        expect(manifest.files).toContain(file)
      }

      // The compiled module resolves at runtime and carries the source
      // values. A child process imports it so the probe reads the emitted
      // file itself, not a transformed copy of it.
      const probe = spawnSync(
        process.execPath,
        [
          '--input-type=module',
          '-e',
          [
            `const mod = await import(${JSON.stringify(pathToFileURL(join(distDir, 'tokens.js')).href)});`,
            'process.stdout.write(JSON.stringify({',
            '  designTokens: mod.designTokens,',
            "  light: mod.cssCustomProperties('light'),",
            "  dark: mod.cssCustomProperties('dark'),",
            '}));',
          ].join('\n'),
        ],
        { encoding: 'utf-8' },
      )
      expect(probe.status, probe.stderr).toBe(0)
      const emitted = JSON.parse(probe.stdout) as {
        designTokens: Record<string, Record<string, { light: string; dark?: string }>>
        light: Record<string, string>
        dark: Record<string, string>
      }
      const model = readModel()
      // The committed CSS artifact is the independent oracle: the compiled
      // module must reproduce every value the generated CSS declares, in both
      // themes, and the typed map must carry the same values per token.
      const packageCss = readFileSync(join(PACKAGE_DIR, 'tokens.css'), 'utf-8')
      const rootBlock = readThemeBlock(packageCss, ':root')
      const darkBlock = readThemeBlock(packageCss, '.dark')
      expect(emitted.light).toEqual(rootBlock)
      expect(emitted.dark).toEqual(darkBlock)
      expect(Object.keys(emitted.designTokens).sort()).toEqual(Object.keys(model).sort())
      for (const [group, tokens] of Object.entries(model)) {
        for (const [name, token] of Object.entries(tokens)) {
          const tokenEmitted = emitted.designTokens[group]?.[name]
          expect(tokenEmitted, `${group}.${name}`).toBeDefined()
          expect(tokenEmitted?.light).toBe(emitted.light[`--${name}`])
          const dark = token.$extensions?.dark
          if (dark === undefined) {
            // No dark override: the typed map carries no dark key and the
            // dark theme inherits the light value through the CSS cascade.
            expect(tokenEmitted && 'dark' in tokenEmitted).toBe(false)
            expect(emitted.dark[`--${name}`]).toBeUndefined()
          } else {
            expect(tokenEmitted?.dark).toBe(darkBlock[`--${name}`])
            expect(emitted.dark[`--${name}`]).toBe(darkBlock[`--${name}`])
          }
        }
      }
    } finally {
      rmSync(packRoot, { recursive: true, force: true })
    }

    const tokensTs = readFileSync(join(PACKAGE_DIR, 'tokens.ts'), 'utf-8')
    for (const surface of [
      'export interface DesignToken',
      'export const designTokens',
      'export type DesignTokenGroup',
      'export function cssCustomProperties',
    ]) {
      expect(tokensTs).toContain(surface)
    }
    for (const group of Object.keys(readModel())) {
      expect(tokensTs).toContain(`  ${group}: {`)
    }

    const readme = readFileSync(join(PACKAGE_DIR, 'README.md'), 'utf-8')
    for (const exportName of [
      '@knuckles-team/arbora-design-tokens',
      '@knuckles-team/arbora-design-tokens/css',
      '@knuckles-team/arbora-design-tokens/json',
      '@knuckles-team/arbora-design-tokens/terminal',
    ]) {
      expect(readme).toContain(exportName)
    }
    expect(readme).toContain('tokens:compile')
    expect(readme).toContain('prepack')
    for (const target of ['web (browser)', 'mobile', 'desktop', 'terminal']) {
      expect(readme).toContain(target)
    }
    for (const artifact of ['tokens.json', 'tokens.css', 'tokens.ts', 'tokens.terminal.json']) {
      expect(readme).toContain(artifact)
    }
  })

  // spec: OVERSTORY-DESIGN-R015.4
  it('documented_subsets_and_terminal_colour_fallbacks', () => {
    const model = readModel()
    const web = JSON.parse(runGenerator(['subset', 'web']).stdout) as {
      target: string
      groups: string[]
      tokens: Record<string, Record<string, { light: string; dark?: string }>>
    }
    expect(web.target).toBe('web')
    expect(web.groups).toEqual(SUPPORTED_GROUPS)
    for (const group of SUPPORTED_GROUPS) {
      expect(Object.keys(web.tokens[group] ?? {}).sort()).toEqual(Object.keys(model[group] ?? {}).sort())
    }

    const mobile = JSON.parse(runGenerator(['subset', 'mobile']).stdout) as { groups: string[] }
    expect(mobile.groups).toEqual(['color', 'typography', 'spacing', 'radius'])
    const desktop = JSON.parse(runGenerator(['subset', 'desktop']).stdout) as { groups: string[] }
    expect(desktop.groups).toEqual(['color', 'typography'])

    const unknown = runGenerator(['subset', 'nope'])
    expect(unknown.status).toBe(1)
    expect(unknown.stderr).toContain('unknown subset')

    const terminal = JSON.parse(runGenerator(['subset', 'terminal']).stdout) as {
      target: string
      groups: string[]
      tokens: Record<string, TerminalEntry>
    }
    expect(terminal.target).toBe('terminal')
    expect(terminal.groups).toEqual(['color'])
    const literal = literalColors(model)
    expect(Object.keys(terminal.tokens).sort()).toEqual([...literal.keys()].sort())
    for (const [name, entry] of Object.entries(terminal.tokens)) {
      const source = literal.get(name)
      expect(source, `${name} missing from source`).toBeDefined()
      expect(entry.light).toBe(source?.light)
      expect(entry.dark).toBe(source?.dark)
      const indices =
        entry['dark-xterm256'] === undefined
          ? [entry['light-xterm256']]
          : [entry['light-xterm256'], entry['dark-xterm256']]
      for (const index of indices) {
        expect(Number.isInteger(index)).toBe(true)
        expect(index).toBeGreaterThanOrEqual(0)
        expect(index).toBeLessThanOrEqual(255)
      }
    }
    const terminalFile = JSON.parse(readFileSync(join(PACKAGE_DIR, 'tokens.terminal.json'), 'utf-8')) as Record<
      string,
      TerminalEntry
    >
    expect(terminal.tokens).toEqual(terminalFile)
  })

  // spec: OVERSTORY-DESIGN-R015.5
  it('extension_namespaces_merge_and_refuse_collisions', () => {
    const tmp = mkdtempSync(join(tmpdir(), 'overstory-token-extensions-'))
    try {
      const extension = join(tmp, 'app-tokens.json')
      writeFileSync(
        extension,
        JSON.stringify({ app: { badge: { $type: 'color', $value: '#123456', $extensions: { dark: '#654321' } } } }),
      )
      const merged = runGenerator([
        'generate',
        '--tokens-file',
        SOURCE_PATH,
        '--extend',
        extension,
        '--out',
        join(tmp, 'merged'),
      ])
      expect(merged.status, merged.stderr).toBe(0)
      const mergedCss = readFileSync(join(tmp, 'merged', 'tokens.css'), 'utf-8')
      expect(mergedCss).toContain('--badge: #123456;')
      expect(mergedCss.slice(mergedCss.indexOf('.dark {'))).toContain('--badge: #654321;')
      const mergedTs = readFileSync(join(tmp, 'merged', 'tokens.ts'), 'utf-8')
      expect(mergedTs).toContain('badge')
      const mergedTerminal = JSON.parse(readFileSync(join(tmp, 'merged', 'tokens.terminal.json'), 'utf-8')) as Record<
        string,
        TerminalEntry
      >
      expect(mergedTerminal.badge?.['light-xterm256']).toBeGreaterThanOrEqual(0)

      const groupClash = join(tmp, 'clash-group.json')
      writeFileSync(groupClash, JSON.stringify({ color: { clash: { $type: 'color', $value: '#000000' } } }))
      const clashGroup = runGenerator([
        'generate',
        '--tokens-file',
        SOURCE_PATH,
        '--extend',
        groupClash,
        '--out',
        join(tmp, 'o2'),
      ])
      expect(clashGroup.status).toBe(1)
      expect(clashGroup.stderr).toContain('collides')
      expect(existsSync(join(tmp, 'o2'))).toBe(false)

      const nameClash = join(tmp, 'clash-name.json')
      writeFileSync(nameClash, JSON.stringify({ app: { background: { $type: 'color', $value: '#000000' } } }))
      const clashName = runGenerator([
        'generate',
        '--tokens-file',
        SOURCE_PATH,
        '--extend',
        nameClash,
        '--out',
        join(tmp, 'o3'),
      ])
      expect(clashName.status).toBe(1)
      expect(clashName.stderr).toContain('collides')

      const extendCheck = runGenerator(['check', '--extend', extension])
      expect(extendCheck.status).toBe(1)
      expect(extendCheck.stderr).toContain('drop --extend')
      expect(runGenerator(['check']).status).toBe(0)
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })
})

function hasDark(model: Model, name: string): boolean {
  return Object.values(model).some((tokens) => tokens[name]?.$extensions?.dark !== undefined)
}
