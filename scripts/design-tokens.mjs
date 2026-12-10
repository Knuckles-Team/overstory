#!/usr/bin/env node
/**
 * @file design-tokens.mjs
 * @description Canonical design-token generator for OVERSTORY-DESIGN-R015.
 *
 * The single source of truth is `packages/design-tokens/tokens.json`, a
 * DTCG 2025.10 token file. This script turns it into every consumed artifact:
 *
 *   - `packages/design-tokens/tokens.css`         light `:root` + dark `.dark`
 *   - `packages/design-tokens/tokens.ts`          typed TypeScript module
 *   - `packages/design-tokens/tokens.terminal.json`  color subset with
 *     nearest xterm-256 fallbacks for terminal front ends
 *   - the marked region of `src/index.css`        `:root` and `.dark` blocks
 *
 * Usage:
 *   node scripts/design-tokens.mjs generate [--tokens-file P] [--extend F]... [--out DIR]
 *   node scripts/design-tokens.mjs check
 *   node scripts/design-tokens.mjs subset <web|mobile|desktop|terminal>
 *
 * `generate` rewrites the artifacts and the `src/index.css` region. `check`
 * regenerates in memory and fails on any drift (pre-commit hook and CI).
 * `subset` prints one documented per-target slice as JSON. `--extend` merges
 * namespaced DTCG extension files (app domain tokens) and refuses collisions.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const PACKAGE_DIR = join(ROOT, 'packages', 'design-tokens')
const SOURCE_PATH = join(PACKAGE_DIR, 'tokens.json')
const INDEX_CSS_PATH = join(ROOT, 'src', 'index.css')
const BEGIN_MARKER = '/* design-tokens:begin */'
const END_MARKER = '/* design-tokens:end */'
const GROUP_ORDER = ['color', 'material', 'shadow', 'typography', 'spacing', 'radius', 'motion']
const SUPPORTED_TYPES = new Set(['color', 'dimension', 'shadow', 'cubicBezier'])
const TOKEN_NAME = /^[a-z][a-z0-9-]*$/
const REFERENCE = /^\{([a-z][a-z0-9-]*)\.([a-z][a-z0-9-]*)\}$/

/** Per-target token subsets, documented in packages/design-tokens/README.md. */
export const SUBSETS = {
  web: { groups: GROUP_ORDER },
  mobile: { groups: ['color', 'typography', 'spacing', 'radius'] },
  desktop: { groups: ['color', 'typography'] },
  terminal: { groups: ['color'] },
}

// Standard xterm-256 palette: 16 ANSI colors, the 6x6x6 cube, gray ramp.
const XTERM_ANSI = [
  [0, 0, 0], [128, 0, 0], [0, 128, 0], [128, 128, 0], [0, 0, 128], [128, 0, 128], [0, 128, 128], [192, 192, 192],
  [128, 128, 128], [255, 0, 0], [0, 255, 0], [255, 255, 0], [0, 0, 255], [255, 0, 255], [0, 255, 255], [255, 255, 255],
]
const CUBE_LEVELS = [0, 95, 135, 175, 215, 255]
const XTERM_PALETTE = [
  ...XTERM_ANSI,
  ...CUBE_LEVELS.flatMap((r) => CUBE_LEVELS.flatMap((g) => CUBE_LEVELS.map((b) => [r, g, b]))),
  ...Array.from({ length: 24 }, (_, index) => [8 + index * 10, 8 + index * 10, 8 + index * 10]),
]

function fail(message) {
  throw new Error(message)
}

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Validate one DTCG token object and return it unchanged. */
function validateToken(group, name, token) {
  if (!isPlainObject(token) || !('$value' in token)) fail(`token ${group}.${name} has no $value`)
  if (!TOKEN_NAME.test(name)) fail(`token name ${group}.${name} is not a valid CSS custom property name`)
  if (token.$type !== undefined && !SUPPORTED_TYPES.has(token.$type)) {
    fail(`token ${group}.${name} has unsupported type ${token.$type}`)
  }
  if (token.$type === undefined) fail(`token ${group}.${name} has no $type; declare it explicitly`)
  const value = token.$value
  if (typeof value === 'string' && value.startsWith('{')) {
    if (!REFERENCE.test(value)) fail(`token ${group}.${name} has a malformed reference ${value}`)
  } else if (token.$type === 'shadow') {
    if (!Array.isArray(value)) fail(`token ${group}.${name} shadow value must be an array`)
    for (const shadow of value) validateShadow(group, name, shadow)
  } else if (token.$type === 'cubicBezier') {
    if (!Array.isArray(value) || value.length !== 4 || value.some((n) => typeof n !== 'number')) {
      fail(`token ${group}.${name} cubicBezier value must be four numbers`)
    }
  } else if (typeof value !== 'string') {
    fail(`token ${group}.${name} value must be a string, reference, shadow array or bezier array`)
  }
  const dark = token.$extensions?.dark
  if (dark !== undefined) {
    const sameShape = Array.isArray(value) ? Array.isArray(dark) : typeof dark === 'string'
    if (!sameShape) fail(`token ${group}.${name} dark override must match the light value shape`)
  }
}

function validateShadow(group, name, shadow) {
  if (!isPlainObject(shadow)) fail(`token ${group}.${name} shadow entry must be an object`)
  for (const key of ['color', 'offsetX', 'offsetY', 'blur']) {
    if (typeof shadow[key] !== 'string') fail(`token ${group}.${name} shadow entry lacks ${key}`)
  }
}

/** Validate the whole token source: groups, tokens, references, names. */
export function validateModel(model) {
  if (!isPlainObject(model)) fail('token source must be a JSON object')
  const names = new Set()
  for (const [group, tokens] of Object.entries(model)) {
    if (!isPlainObject(tokens)) fail(`group ${group} must be an object of tokens`)
    for (const [name, token] of Object.entries(tokens)) {
      if (names.has(name)) fail(`token name ${name} is duplicated across groups; CSS names are global`)
      names.add(name)
      validateToken(group, name, token)
    }
  }
  for (const [group, tokens] of Object.entries(model)) {
    for (const [name, token] of Object.entries(tokens)) {
      for (const value of [token.$value, token.$extensions?.dark]) {
        if (typeof value === 'string' && value.startsWith('{')) {
          const [, refGroup, refName] = REFERENCE.exec(value)
          if (model[refGroup]?.[refName] === undefined) fail(`token ${group}.${name} references missing ${value}`)
        }
      }
    }
  }
}

/** Merge DTCG extension files into the core model, refusing name collisions. */
export function mergeExtensions(model, extensionPaths) {
  const merged = structuredClone(model)
  const names = new Set(Object.values(model).flatMap((tokens) => Object.keys(tokens)))
  for (const path of extensionPaths) {
    const extension = JSON.parse(readFileSync(path, 'utf-8'))
    if (!isPlainObject(extension)) fail(`extension ${path} must be a JSON object of groups`)
    for (const [group, tokens] of Object.entries(extension)) {
      if (merged[group] !== undefined) fail(`extension group ${group} collides with a core group`)
      if (!isPlainObject(tokens)) fail(`extension group ${group} must be an object of tokens`)
      for (const [name, token] of Object.entries(tokens)) {
        if (names.has(name)) fail(`extension token ${group}.${name} collides with an existing token name`)
        names.add(name)
        merged[group] ??= {}
        merged[group][name] = token
      }
    }
  }
  validateModel(merged)
  return merged
}

function orderedGroups(model) {
  const known = GROUP_ORDER.filter((group) => model[group] !== undefined)
  const extra = Object.keys(model).filter((group) => !GROUP_ORDER.includes(group))
  return [...known, ...extra]
}

function serializeValue(value) {
  if (typeof value === 'string' && value.startsWith('{')) {
    const [, , name] = REFERENCE.exec(value)
    return `var(--${name})`
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return 'none'
    if (isPlainObject(value[0])) {
      return value
        .map((shadow) => {
          let entry = shadow.inset ? 'inset ' : ''
          entry += `${shadow.offsetX} ${shadow.offsetY} ${shadow.blur}`
          if (shadow.spread !== undefined && shadow.spread !== '0') entry += ` ${shadow.spread}`
          return `${entry} ${shadow.color}`
        })
        .join(', ')
    }
    return `cubic-bezier(${value.join(', ')})`
  }
  return value
}

function declarations(model, groups, theme) {
  const lines = []
  for (const group of groups) {
    for (const [name, token] of Object.entries(model[group])) {
      const value = theme === 'dark' ? token.$extensions?.dark : token.$value
      if (value === undefined) continue
      lines.push(`  --${name}: ${serializeValue(value)};`)
    }
  }
  return lines
}

function themeBlock(model, selector, groups, theme) {
  const lines = declarations(model, groups, theme)
  if (lines.length === 0) return `${selector} {\n}\n`
  return `${selector} {\n${lines.join('\n')}\n}\n`
}

/** Full standalone CSS: light `:root` plus the dark override block. */
export function buildCss(model) {
  const groups = orderedGroups(model)
  const header = [
    '/* Generated from packages/design-tokens/tokens.json (DTCG 2025.10). Do not edit by hand. */',
    '/* Regenerate with `pnpm tokens:generate`; drift fails `pnpm tokens:check`. */',
    '',
  ].join('\n')
  return `${header}\n${themeBlock(model, ':root', groups, 'light')}\n${themeBlock(model, '.dark', groups, 'dark')}`
}

/** The generated region inside src/index.css, markers included. */
export function buildIndexRegion(model) {
  const groups = orderedGroups(model)
  const header = [
    BEGIN_MARKER,
    '/* Generated from packages/design-tokens/tokens.json (DTCG 2025.10).',
    '   Regenerate: pnpm tokens:generate. Verify: pnpm tokens:check (pre-commit and CI).',
    '   Hand edits inside the markers are overwritten; edit the token source instead. */',
  ].join('\n')
  const root = declarations(model, groups, 'light')
  const dark = declarations(model, groups, 'dark')
  return [
    header,
    ':root {',
    ...root,
    '}',
    '',
    '.dark {',
    ...dark,
    '}',
    END_MARKER,
  ].join('\n')
}

function tsString(value) {
  return `'${value}'`
}

function tsKey(name) {
  return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name) ? name : `'${name}'`
}

function tsTokenEntry(indent, name, token) {
  const light = tsString(serializeValue(token.$value))
  const dark = token.$extensions?.dark !== undefined ? tsString(serializeValue(token.$extensions.dark)) : undefined
  const single = `${indent}${tsKey(name)}: { light: ${light}${dark === undefined ? '' : `, dark: ${dark}`} },`
  if (single.length <= 119) return single
  const parts = [`${indent}${tsKey(name)}: {`, `${indent}  light: ${light},`]
  if (dark !== undefined) parts.push(`${indent}  dark: ${dark},`)
  parts.push(`${indent}},`)
  return parts.join('\n')
}

/** Typed TypeScript module mirroring the token source. */
export function buildTokensTs(model) {
  const groups = orderedGroups(model)
  const lines = [
    '/**',
    ' * @file tokens.ts',
    ' * @description Typed view of the canonical Arbora design tokens.',
    ' * Generated from packages/design-tokens/tokens.json (DTCG 2025.10).',
    ' * Do not edit by hand; run `pnpm tokens:generate` in the overstory repository.',
    ' */',
    '',
    '/** One design token: its light value and optional dark-theme override. */',
    'export interface DesignToken {',
    '  readonly light: string',
    '  readonly dark?: string',
    '}',
    '',
    '/** Canonical token map: group, then token name, then theme values. */',
    'export const designTokens = {',
  ]
  for (const group of groups) {
    lines.push(`  ${tsKey(group)}: {`)
    for (const [name, token] of Object.entries(model[group])) lines.push(tsTokenEntry('    ', name, token))
    lines.push('  },')
  }
  lines.push(
    '} as const',
    '',
    'export type DesignTokenGroup = keyof typeof designTokens',
    '',
    '/** CSS custom properties for one theme, keyed by full custom property name. */',
    "export function cssCustomProperties(theme: 'light' | 'dark'): Record<string, string> {",
    '  const properties: Record<string, string> = {}',
    '  for (const group of Object.values(designTokens)) {',
    '    const tokens: Record<string, DesignToken> = group',
    '    for (const [name, token] of Object.entries(tokens)) {',
    "      const value = theme === 'dark' ? token.dark : token.light",
    '      if (value !== undefined) properties[`--${name}`] = value',
    '    }',
    '  }',
    '  return properties',
    '}',
  )
  return `${lines.join('\n')}\n`
}

/** Parse a CSS color into sRGB channels; alpha is dropped for terminal use. */
export function parseColor(value) {
  if (value.startsWith('#')) {
    const hex = value.slice(1)
    const full = hex.length === 3 ? [...hex].map((channel) => channel + channel).join('') : hex
    if (!/^[0-9a-f]{6}$/i.test(full)) fail(`unrecognized color ${value}`)
    return [0, 2, 4].map((offset) => parseInt(full.slice(offset, offset + 2), 16))
  }
  if (value.startsWith('rgb(')) {
    const numbers = value.match(/[\d.]+/g)?.map(Number) ?? []
    if (numbers.length < 3) fail(`unrecognized color ${value}`)
    return numbers.slice(0, 3)
  }
  fail(`unrecognized color ${value}`)
}

/** Nearest xterm-256 palette index; ties resolve to the lower index. */
export function nearestXterm256(value) {
  const [r, g, b] = parseColor(value)
  let best = 0
  let bestDistance = Infinity
  for (const [index, [pr, pg, pb]] of XTERM_PALETTE.entries()) {
    const distance = (r - pr) ** 2 + (g - pg) ** 2 + (b - pb) ** 2
    if (distance < bestDistance) {
      best = index
      bestDistance = distance
    }
  }
  return best
}

function isLiteralColor(token) {
  return token.$type === 'color' && typeof token.$value === 'string' && !token.$value.startsWith('{')
}

/** Terminal color subset: every literal color with its nearest xterm-256 entry. */
export function buildTerminalJson(model) {
  const entries = {}
  for (const group of orderedGroups(model)) {
    for (const [name, token] of Object.entries(model[group])) {
      if (!isLiteralColor(token)) continue
      const entry = { light: token.$value, 'light-xterm256': nearestXterm256(token.$value) }
      if (token.$extensions?.dark !== undefined) {
        entry.dark = token.$extensions.dark
        entry['dark-xterm256'] = nearestXterm256(entry.dark)
      }
      entries[name] = entry
    }
  }
  return `${JSON.stringify(entries, null, 2)}\n`
}

/** Per-target subset view printed by `subset <target>`. */
export function buildSubset(model, target) {
  const subset = SUBSETS[target]
  if (subset === undefined) fail(`unknown subset ${target}; expected one of ${Object.keys(SUBSETS).join(', ')}`)
  if (target === 'terminal') {
    return `${JSON.stringify({ target, groups: subset.groups, tokens: JSON.parse(buildTerminalJson(model)) }, null, 2)}\n`
  }
  const tokens = {}
  for (const group of subset.groups) {
    tokens[group] = {}
    for (const [name, token] of Object.entries(model[group] ?? {})) {
      const entry = { light: serializeValue(token.$value) }
      if (token.$extensions?.dark !== undefined) entry.dark = serializeValue(token.$extensions.dark)
      tokens[group][name] = entry
    }
  }
  return `${JSON.stringify({ target, groups: subset.groups, tokens }, null, 2)}\n`
}

function artifactPaths(outDir) {
  const dir = outDir ?? PACKAGE_DIR
  return {
    css: join(dir, 'tokens.css'),
    ts: join(dir, 'tokens.ts'),
    terminal: join(dir, 'tokens.terminal.json'),
  }
}

function readText(path) {
  return existsSync(path) ? readFileSync(path, 'utf-8') : undefined
}

function generatedArtifacts(model) {
  return {
    css: buildCss(model),
    ts: buildTokensTs(model),
    terminal: buildTerminalJson(model),
  }
}

function indexRegionFromSource(source) {
  const begin = source.indexOf(BEGIN_MARKER)
  const end = source.indexOf(END_MARKER)
  if (begin === -1 || end === -1 || end < begin) fail(`src/index.css lacks the ${BEGIN_MARKER} markers`)
  return source.slice(begin, end + END_MARKER.length)
}

function writeArtifact(path, content) {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, content)
}

function runGenerate(model, options) {
  const artifacts = generatedArtifacts(model)
  const paths = artifactPaths(options.out)
  writeArtifact(paths.css, artifacts.css)
  writeArtifact(paths.ts, artifacts.ts)
  writeArtifact(paths.terminal, artifacts.terminal)
  if (options.out === undefined) {
    const source = readFileSync(INDEX_CSS_PATH, 'utf-8')
    const region = buildIndexRegion(model)
    const current = indexRegionFromSource(source)
    const next = source.replace(current, region)
    writeFileSync(INDEX_CSS_PATH, next)
  }
  console.log(`design tokens: wrote ${paths.css}`)
  console.log(`design tokens: wrote ${paths.ts}`)
  console.log(`design tokens: wrote ${paths.terminal}`)
  if (options.out === undefined) console.log(`design tokens: rewrote the src/index.css token region`)
}

function runCheck(model) {
  const artifacts = generatedArtifacts(model)
  const paths = artifactPaths(undefined)
  const drifted = []
  const indexSource = readText(INDEX_CSS_PATH)
  let currentRegion
  try {
    currentRegion = indexSource === undefined ? undefined : indexRegionFromSource(indexSource)
  } catch {
    currentRegion = undefined
  }
  for (const [label, path, content, current] of [
    ['css', paths.css, artifacts.css, readText(paths.css)],
    ['ts', paths.ts, artifacts.ts, readText(paths.ts)],
    ['terminal', paths.terminal, artifacts.terminal, readText(paths.terminal)],
    ['index.css region', INDEX_CSS_PATH, buildIndexRegion(model), currentRegion],
  ]) {
    if (current !== content) drifted.push(`${label}: ${path}`)
  }
  if (drifted.length > 0) {
    for (const item of drifted) console.error(`design tokens: drift detected in ${item}`)
    console.error('design tokens: run `pnpm tokens:generate` and commit the result')
    return 1
  }
  console.log('design tokens: artifacts match the token source')
  return 0
}

function parseArgs(argv) {
  const options = { tokensFile: SOURCE_PATH, extend: [], out: undefined }
  const positional = []
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index]
    if (arg === '--tokens-file') options.tokensFile = argv[++index] ?? fail('--tokens-file needs a path')
    else if (arg === '--extend') options.extend.push(argv[++index] ?? fail('--extend needs a path'))
    else if (arg === '--out') options.out = argv[++index] ?? fail('--out needs a directory')
    else positional.push(arg)
  }
  if (options.tokensFile === undefined) fail('--tokens-file needs a path')
  return { command: positional[0], rest: positional.slice(1), options }
}

function main(argv) {
  const { command, rest, options } = parseArgs(argv)
  if (command !== 'generate' && command !== 'check' && command !== 'subset') {
    fail('usage: design-tokens.mjs <generate|check|subset <target>> [--tokens-file P] [--extend F]... [--out DIR]')
  }
  const source = JSON.parse(readFileSync(options.tokensFile, 'utf-8'))
  const model = options.extend.length > 0 ? mergeExtensions(source, options.extend) : source
  validateModel(model)
  if (command === 'generate') {
    runGenerate(model, options)
    return 0
  }
  if (command === 'check') {
    if (options.extend.length > 0) fail('check compares core artifacts; drop --extend')
    return runCheck(model)
  }
  return process.stdout.write(buildSubset(model, rest[0] ?? fail('subset needs a target'))), 0
}

try {
  process.exitCode = main(process.argv.slice(2))
} catch (error) {
  console.error(`design tokens: ${error instanceof Error ? error.message : String(error)}`)
  process.exitCode = 1
}
