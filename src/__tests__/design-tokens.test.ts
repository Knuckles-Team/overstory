/**
 * @file design-tokens.test.ts
 * @description Token audit for OVERSTORY-DESIGN-R002 (docs/design-system.md). Confirms the
 * color values documented there still match the live `src/index.css` source
 * and that every documented pairing clears its stated WCAG contrast target,
 * using the same OKLCH-to-sRGB and contrast math the knowledge-graph canvas
 * already relies on (`theme-colors.ts`) rather than a second implementation.
 */
import { readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

import { contrastRatio, cssColorToHex } from '@/components/knowledge-graph/theme-colors'

const CSS_PATH = resolve(import.meta.dirname, '../index.css')
const CSS_SOURCE = readFileSync(CSS_PATH, 'utf-8')
const DOC_SOURCE = readFileSync(resolve(import.meta.dirname, '../../docs/design-system.md'), 'utf-8').toLowerCase()

/** Pull the flat `--name: value;` declarations out of one top-level selector block. */
function readThemeBlock(css: string, selector: string): Record<string, string> {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = new RegExp(`${escaped}\\s*\\{([^}]*)\\}`).exec(css.replace(/\/\*[^]*?\*\//g, ''))
  const tokens: Record<string, string> = {}
  if (!match) return tokens
  for (const declaration of match[1].split(';')) {
    const trimmed = declaration.trim()
    const colonIndex = trimmed.indexOf(':')
    if (!trimmed.startsWith('--') || colonIndex === -1) continue
    tokens[trimmed.slice(0, colonIndex).trim()] = trimmed.slice(colonIndex + 1).trim()
  }
  return tokens
}

const LIGHT = readThemeBlock(CSS_SOURCE, ':root')
const DARK = readThemeBlock(CSS_SOURCE, '.dark')

// Mirrors the "Color tokens" table in docs/design-system.md. A change to
// either this table or index.css without updating the other fails here.
const DOCUMENTED_COLOR: Record<string, { light: string; dark: string }> = {
  '--background': { light: '#E9EDE5', dark: '#121C17' },
  '--foreground': { light: '#111111', dark: '#F1F5EB' },
  '--card': { light: '#F7F8F2', dark: '#1C2A22' },
  '--primary': { light: '#04BD88', dark: '#04BD88' },
  '--primary-foreground': { light: '#16251A', dark: '#16251A' },
  '--secondary': { light: '#E6EBE1', dark: '#16231C' },
  '--secondary-foreground': { light: '#111111', dark: '#D0DBCB' },
  '--muted-foreground': { light: '#111111', dark: '#AABAA5' },
  '--accent': { light: '#DDE9D8', dark: '#314A35' },
  '--accent-foreground': { light: '#111111', dark: '#E4EEDC' },
  '--destructive': { light: '#963F37', dark: '#F0B0A6' },
  '--destructive-foreground': { light: '#FFFFFF', dark: '#381914' },
  '--ring': { light: '#245F70', dark: '#9ACFE1' },
  '--input': { light: '#738170', dark: '#829680' },
}

describe('design-system token audit (OVERSTORY-DESIGN-R002)', () => {
  // spec: OVERSTORY-DESIGN-R002
  it.each(Object.entries(DOCUMENTED_COLOR))('%s matches docs/design-system.md in :root and .dark', (name, doc) => {
    expect(DOC_SOURCE).toContain(doc.light.toLowerCase())
    expect(DOC_SOURCE).toContain(doc.dark.toLowerCase())
    expect(LIGHT[name].toLowerCase()).toBe(doc.light.toLowerCase())
    expect(DARK[name].toLowerCase()).toBe(doc.dark.toLowerCase())
  })

  // spec: OVERSTORY-DESIGN-R013
  it('brand_primary_in_both_modes', () => {
    expect(LIGHT['--primary'].toLowerCase()).toBe('#04bd88')
    expect(DARK['--primary'].toLowerCase()).toBe('#04bd88')
    expect(LIGHT['--sidebar-primary'].toLowerCase()).toBe('#04bd88')
    expect(DARK['--sidebar-primary'].toLowerCase()).toBe('#04bd88')
    for (const theme of [LIGHT, DARK]) {
      expect(contrastRatio(theme['--primary-foreground'], theme['--primary'])).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('defines the shared radius and readable metadata floor', () => {
    expect(LIGHT['--radius']).toBe('0.75rem')
    expect(CSS_SOURCE).toContain('--text-tiny: 0.75rem;')
  })

  it('keeps the global focus-visible outline on the --ring token', () => {
    expect(CSS_SOURCE).toMatch(/:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--ring\)/)
  })

  // spec: OVERSTORY-DESIGN-R005
  it('disables nonessential animation and transition motion under prefers-reduced-motion (OVERSTORY-DESIGN-R005)', () => {
    const reduceBlock = /@media \(prefers-reduced-motion: reduce\)\s*\{([^]*?)\n\}/.exec(CSS_SOURCE)
    expect(reduceBlock).not.toBeNull()
    expect(reduceBlock?.[1]).toMatch(/animation-duration:\s*0\.01ms\s*!important/)
    expect(reduceBlock?.[1]).toMatch(/transition-duration:\s*0\.01ms\s*!important/)
  })
})

interface ContrastCase {
  name: string
  fg: string
  bg: string
  target: number
}

function contrastCases(theme: 'light' | 'dark'): ContrastCase[] {
  const t = (name: string) => DOCUMENTED_COLOR[name][theme]
  return [
    { name: 'foreground/background', fg: t('--foreground'), bg: t('--background'), target: 4.5 },
    { name: 'primary-foreground/primary', fg: t('--primary-foreground'), bg: t('--primary'), target: 4.5 },
    { name: 'secondary-foreground/secondary', fg: t('--secondary-foreground'), bg: t('--secondary'), target: 4.5 },
    { name: 'muted-foreground/background', fg: t('--muted-foreground'), bg: t('--background'), target: 4.5 },
    { name: 'accent-foreground/accent', fg: t('--accent-foreground'), bg: t('--accent'), target: 4.5 },
    { name: 'destructive/background', fg: t('--destructive'), bg: t('--background'), target: 4.5 },
    {
      name: 'destructive-foreground/destructive',
      fg: t('--destructive-foreground'),
      bg: t('--destructive'),
      target: 4.5,
    },
    { name: 'muted/card', fg: t('--muted-foreground'), bg: t('--card'), target: 4.5 },
    { name: 'muted/selection', fg: t('--muted-foreground'), bg: t('--accent'), target: 4.5 },
    { name: 'input/card', fg: t('--input'), bg: t('--card'), target: 3 },
    { name: 'ring/background (focus indicator)', fg: t('--ring'), bg: t('--background'), target: 3 },
  ]
}

describe.each(['light', 'dark'] as const)('%s theme contrast targets (OVERSTORY-DESIGN-R002)', (theme) => {
  // spec: OVERSTORY-DESIGN-R002
  it.each(contrastCases(theme))('$name clears $target:1', ({ fg, bg, target }) => {
    const ratio = contrastRatio(cssColorToHex(fg, '#000000'), cssColorToHex(bg, '#ffffff'))
    expect(ratio).toBeGreaterThanOrEqual(target)
  })
})

// spec: OVERSTORY-DESIGN-R002.1.1
it.each(['light', 'dark'] as const)('keeps %s glass text readable over the bounded authored field', (theme) => {
  const tokens = theme === 'dark' ? DARK : LIGHT
  // Content materials are opaque (OVERSTORY-DESIGN-R002.3); the translucent ones remain bounded here.
  for (const material of ['--glass-chrome', '--glass-secondary', '--glass-control']) {
    const values = tokens[material].match(/[\d.]+/g)!.map(Number)
    const color =
      '#' +
      values
        .slice(0, 3)
        .map((value) => value.toString(16).padStart(2, '0'))
        .join('')
    const alpha = values[3] / 100
    expect(alpha).toBeLessThan(1)
    expect(alpha).toBeGreaterThan(0.3)
    // The authored field contains no channel darker than this floor. White is
    // conservative for every luminous spot, including overlapping gradients.
    for (const backdrop of [tokens['--glass-field-floor'], '#ffffff']) {
      const composite = compositeHex(color, backdrop, alpha)
      for (const text of ['--foreground', '--glass-muted'])
        expect(contrastRatio(tokens[text], composite), `${theme} ${material} ${text}`).toBeGreaterThanOrEqual(4.5)
    }
  }
})

it('keeps glass materials separate from semantic tokens and container opacity', () => {
  const glass = readThemeBlock(CSS_SOURCE, '.glass')
  expect(glass['--shell-alpha']).toBe('32%')
  expect(glass['--card']).toBeUndefined()
  expect(glass['--background']).toBeUndefined()
  expect(CSS_SOURCE).not.toContain('.glass body')
  const frame = readFileSync(resolve(import.meta.dirname, '../components/workspace/WorkspaceFrame.css'), 'utf-8')
  const explore = readFileSync(resolve(import.meta.dirname, '../components/workspace/ExploreWorkspace.css'), 'utf-8')
  expect(frame).toContain('background: var(--glass-chrome)')
  expect(frame).toContain('background-blend-mode: lighten')
  expect(frame).toContain('arbora-canopy-wallpaper.webp')
  expect(explore).toContain('background: var(--glass-primary)')
  for (const source of [frame, explore]) {
    expect(source).toContain("[data-transparency='opaque']")
    expect(source).toContain('(prefers-reduced-transparency: reduce)')
    expect(source).toContain('(forced-colors: active)')
    expect(source).toContain('backdrop-filter: none')
    expect(source).not.toContain('opacity: 0.92')
  }
})

// spec: OVERSTORY-DESIGN-R002.1.1
it.each(['components/AuthModeBanner.tsx', 'components/ui/badge.tsx', 'components/views/SchedulingView.tsx'])(
  '%s pairs semantic action fills with their matching foreground',
  (path) => {
    const source = readFileSync(resolve(import.meta.dirname, '..', path), 'utf-8')
    expect(source).not.toMatch(/bg-(?:primary|destructive)(?![\w/-])[^"'`\n]*text-white/)
    expect(source).toMatch(/text-(?:primary|destructive)-foreground/)
  },
)

function compositeHex(foreground: string, background: string, alpha: number) {
  const channels = (hex: string) =>
    hex
      .slice(1)
      .match(/../g)!
      .map((channel) => parseInt(channel, 16))
  const back = channels(background)
  return (
    '#' +
    channels(foreground)
      .map((channel, index) =>
        Math.round(channel * alpha + back[index] * (1 - alpha))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}

// spec: OVERSTORY-DESIGN-R002.1.1
it.each(['light', 'dark'] as const)('keeps %s semantic fill text readable at rest, hover and disabled', (theme) => {
  const tokens = theme === 'dark' ? DARK : LIGHT
  for (const fill of ['primary', 'destructive']) {
    for (const backdrop of ['--background', '--card', '--surface-raised', '--accent']) {
      for (const alpha of [1, 0.9]) {
        const background = compositeHex(tokens[`--${fill}`], tokens[backdrop], alpha)
        expect(contrastRatio(tokens[`--${fill}-foreground`], background)).toBeGreaterThanOrEqual(4.5)
      }
    }
  }
  expect(contrastRatio(tokens['--muted-foreground'], tokens['--muted'])).toBeGreaterThanOrEqual(4.5)
})

// spec: OVERSTORY-DESIGN-R002.1.1
it('pins the approved palette, the accepted wallpaper and the chrome-only blur', () => {
  const approved = {
    '--foreground': '#111111',
    '--glass-muted': '#111111',
    '--glass-edge': 'rgb(255 255 255 / 76%)',
    '--glass-field-floor': '#45685b',
  }
  for (const [token, value] of Object.entries(approved)) expect(LIGHT[token]).toBe(value)
  const wallpaper = readFileSync(resolve(import.meta.dirname, '../assets/arbora-canopy-wallpaper.webp'))
  expect(createHash('sha256').update(wallpaper).digest('hex')).toBe(
    'df3bfb3775c406c2eacdd8e1fc5c4daf7e86af69b8fcf74d8e9a79153f56544a',
  )
  const frame = readFileSync(resolve(import.meta.dirname, '../components/workspace/WorkspaceFrame.css'), 'utf-8')
  const explore = readFileSync(resolve(import.meta.dirname, '../components/workspace/ExploreWorkspace.css'), 'utf-8')
  expect(frame).toContain('backdrop-filter: blur(var(--glass-blur)) saturate(125%)')
  expect(frame).toContain('backdrop-filter: blur(var(--glass-blur)) saturate(120%)')
  expect(explore).not.toContain('backdrop-filter: blur(')
})

// spec: OVERSTORY-DESIGN-R002.1.1
it('uses quiet selection and aligned control type without losing keyboard focus', () => {
  const frame = readFileSync(resolve(import.meta.dirname, '../components/workspace/WorkspaceFrame.css'), 'utf-8')
  const explore = readFileSync(resolve(import.meta.dirname, '../components/workspace/ExploreWorkspace.css'), 'utf-8')
  for (const css of [frame, explore]) {
    expect(css).not.toMatch(/inset\s+(?:3px 0|0 -2px 0)\s+var\(--primary\)/)
    expect(css).toContain('font-size: var(--workspace-control-size)')
    expect(css).toContain('line-height: var(--workspace-control-leading)')
  }
  expect(frame).toContain('background: var(--button-neutral-active)')
  expect(frame).toContain('background: var(--button-neutral-hover)')
  expect(frame).toContain('--workspace-control-size: 0.875rem')
  expect(frame).toContain('--workspace-control-leading: 1.25rem')
  expect(frame).toContain('outline: 2px solid var(--workspace-ring)')
  expect(frame).toContain('outline-offset: 3px')
  expect(frame).toContain('forced-colors: active')
  expect(explore).toContain('background: var(--glass-control)')
  expect(explore).toContain('color: var(--primary-foreground)')
})

// spec: OVERSTORY-DESIGN-R002.1.1
it.each(['light', 'dark'] as const)('keeps %s shared button states translucent and readable', (theme) => {
  const tokens = theme === 'dark' ? DARK : LIGHT
  for (const name of [
    '--button-neutral',
    '--button-neutral-hover',
    '--button-neutral-active',
    '--button-primary',
    '--button-primary-hover',
  ]) {
    const values = tokens[name].match(/[\d.]+/g)!.map(Number)
    const color =
      '#' +
      values
        .slice(0, 3)
        .map((value) => value.toString(16).padStart(2, '0'))
        .join('')
    const alpha = values[3] / 100
    expect(alpha).toBeGreaterThan(0)
    expect(alpha).toBeLessThan(1)
    const foreground = name.startsWith('--button-primary')
      ? tokens['--primary-foreground']
      : tokens['--button-neutral-foreground']
    for (const backdrop of [tokens['--glass-field-floor'], '#ffffff'])
      expect(
        contrastRatio(foreground, compositeHex(color, backdrop, alpha)),
        `${theme} ${name}`,
      ).toBeGreaterThanOrEqual(4.5)
  }
  const primitive = readFileSync(resolve(import.meta.dirname, '../components/ui/button.tsx'), 'utf-8')
  expect(primitive).toContain('bg-[var(--button-neutral)]')
  expect(primitive).toContain('border-transparent')
  expect(primitive).toContain('aria-pressed:bg-[var(--button-neutral-active)]')
  expect(primitive).toContain('focus-visible:outline-2')
  expect(primitive).toContain('disabled:bg-muted')
  expect(primitive).toContain('bg-destructive text-destructive-foreground')
})

it('keeps inventoried ordinary workspace actions on the shared button primitive', () => {
  // OVERSTORY-DESIGN-R002.1.1: includes collapsed task and conversation actions.
  for (const name of [
    'WorkWorkspace',
    'WorkTaskControls',
    'WorkConversationControls',
    'WorkExecutionGraph',
    'OperateWorkspace',
    'OperateCatalogPanel',
    'OperateReadinessPanel',
    'WorkspaceCommands',
    'WorkspaceCommandDestinations',
    'WorkspaceCommandBranches',
  ]) {
    const source = readFileSync(resolve(import.meta.dirname, '../components/workspace', name + '.tsx'), 'utf-8')
    expect(source, name).toContain('workspaceButtonClass')
    expect(source, name).not.toContain("const button = 'min-h-11 rounded border")
    expect(source, name).not.toMatch(/<button\b[^>]*className="min-h-11 rounded border/)
  }
  const primitive = readFileSync(resolve(import.meta.dirname, '../components/ui/button.tsx'), 'utf-8')
  expect(primitive).toContain('ui-button inline-flex')
  expect(primitive).toContain("buttonVariants({ variant: 'destructive' })")
  expect(CSS_SOURCE).toContain('.ui-button:focus-visible')
  expect(CSS_SOURCE).toContain('.ui-button:disabled')
})

// spec: OVERSTORY-DESIGN-R005.4
it('keeps decorative stacking out of the default glass backdrop ancestry', () => {
  const wallpaper = readFileSync(
    resolve(import.meta.dirname, '../components/workspace/WorkspaceWallpaper.css'),
    'utf-8',
  )
  expect(wallpaper).not.toContain('isolation:')
  expect(wallpaper).toContain(".workspace-frame:has(.workspace-wallpaper[data-active='true'])")
  expect(wallpaper).toContain(".workspace-wallpaper[data-active='false']")
})

describe('token and primitive inventory (OVERSTORY-DESIGN-R002)', () => {
  const contract = readFileSync(
    resolve(import.meta.dirname, '../../specs/browser-design-system/interaction-contract.md'),
    'utf-8',
  )
  const rawDoc = readFileSync(resolve(import.meta.dirname, '../../docs/design-system.md'), 'utf-8')

  // spec: OVERSTORY-DESIGN-R002
  it('publishes contract light and dark values that match src/index.css', () => {
    const rows = contract.split('\n').filter((line) => /^\| .*`--[\w-]+`/.test(line))
    expect(rows.length).toBeGreaterThan(10)
    for (const row of rows) {
      const cells = row.split('|').map((cell) => cell.trim())
      const names = [...cells[1].matchAll(/`(--[\w-]+)`/g)].map((m) => m[1])
      const light = cells[2].replace(/`/g, '')
      const dark = cells[3].replace(/`/g, '')
      for (const name of names) {
        expect(LIGHT[name]?.toLowerCase(), `${name} light`).toBe(light.toLowerCase())
        expect(DARK[name]?.toLowerCase(), `${name} dark`).toBe(dark.toLowerCase())
      }
    }
  })

  // spec: OVERSTORY-DESIGN-R002
  it('lists every ui primitive in the documented inventory', () => {
    const dir = resolve(import.meta.dirname, '../components/ui')
    const files = readdirSync(dir)
      .filter((name) => name.endsWith('.tsx'))
      .map((name) => name.replace(/\.tsx$/, ''))
    const section = rawDoc.slice(rawDoc.indexOf('## Primitive inventory'), rawDoc.indexOf('## Reuse'))
    const documented = [...section.matchAll(/^\| `([\w-]+)` \|/gm)].map((m) => m[1])
    for (const file of files) expect(documented, `${file} is documented`).toContain(file)
    for (const name of documented) expect(files, `${name} exists`).toContain(name)
  })

  // spec: OVERSTORY-DESIGN-R002
  it('gives every documented pairing a light and dark value in both blocks', () => {
    for (const name of Object.keys(DOCUMENTED_COLOR)) {
      expect(LIGHT[name]).toBeTruthy()
      expect(DARK[name]).toBeTruthy()
    }
  })
})

/** Split `rgb(r g b / a%)` or `#rrggbb` into a hex colour and an alpha in [0, 1]. */
function material(value: string): { hex: string; alpha: number } {
  if (value.startsWith('#')) return { hex: value.toLowerCase(), alpha: 1 }
  const numbers = value.match(/[\d.]+/g)!.map(Number)
  const hex =
    '#' +
    numbers
      .slice(0, 3)
      .map((channel) => channel.toString(16).padStart(2, '0'))
      .join('')
  return { hex, alpha: numbers.length > 3 ? numbers[3] / 100 : 1 }
}

function mediaBlock(css: string, query: string): string {
  const start = css.indexOf(`@media ${query}`)
  expect(start, query).toBeGreaterThanOrEqual(0)
  let depth = 0
  for (let index = css.indexOf('{', start); index < css.length; index++) {
    if (css[index] === '{') depth++
    if (css[index] === '}' && --depth === 0) return css.slice(start, index + 1)
  }
  throw new Error(`unterminated ${query}`)
}

function cssFile(path: string) {
  return readFileSync(resolve(import.meta.dirname, '..', path), 'utf-8')
}

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = resolve(directory, entry.name)
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : sourceFiles(path)
    return entry.name.endsWith('.tsx') ? [path] : []
  })
}

// spec: OVERSTORY-DESIGN-R002.2
it('token_roles_cover_type_space_radius_elevation_motion_target', () => {
  const roles = [
    ...['meta', 'ui', 'body', 'title', 'heading', 'display'].flatMap((step) => [
      `--text-${step}`,
      `--text-${step}-leading`,
    ]),
    ...[1, 2, 3, 4, 6, 8].map((step) => `--space-${step}`),
    '--radius-control',
    '--radius-surface',
    '--radius-chrome',
    '--elevation-0',
    '--elevation-1',
    '--elevation-2',
    '--elevation-3',
    '--motion-ease',
    '--motion-ease-enter',
    '--motion-ease-exit',
    '--measure-reading',
  ]
  for (const role of roles) expect(LIGHT[role], role).toBeTruthy()
  expect(LIGHT['--radius-control']).toBe('0.5rem')
  expect(LIGHT['--radius-surface']).toBe('0.75rem')
  expect(LIGHT['--radius-chrome']).toBe('1rem')
  expect(LIGHT['--target-min']).toBe('1.5rem')
  expect(LIGHT['--target-comfortable']).toBe('2.75rem')
  for (const [token, expected] of Object.entries({
    '--motion-fast': 150,
    '--motion-context': 180,
    '--motion-panel': 220,
    '--motion-exit': 160,
  })) {
    const duration = Number.parseFloat(LIGHT[token])
    expect(duration, token).toBe(expected)
    expect(duration).toBeGreaterThanOrEqual(150)
    expect(duration).toBeLessThanOrEqual(250)
  }
  for (const [index, step] of [1, 2, 3, 4, 6, 8].entries())
    expect(Number.parseFloat(LIGHT[`--space-${step}`]) * 16, `space ${index}`).toBe(step * 4)
  // Headings use solid text; gradient-clipped text is decorative noise in work views.
  for (const file of sourceFiles(resolve(import.meta.dirname, '../components')))
    expect(readFileSync(file, 'utf-8'), file).not.toContain('bg-clip-text')
  // Workspace stylesheets take every rounded corner from a radius role.
  for (const sheet of ['WorkspaceFrame.css', 'ExploreWorkspace.css', 'OperateWorkspace.css'])
    expect(cssFile(`components/workspace/${sheet}`), sheet).not.toMatch(/border-radius:\s*(?:0\.875|1\.5|1\.25)rem/)
  // Content rests still: no entrance animation, lift or pulse in the global sheet.
  expect(CSS_SOURCE).not.toMatch(/@keyframes (?:widget-enter|status-pulse)/)
})

// spec: OVERSTORY-DESIGN-R002.3
it.each(['light', 'dark'] as const)('glass_is_chrome_only_with_a_legibility_backing (%s)', (theme) => {
  const tokens = theme === 'dark' ? DARK : LIGHT
  const floor = tokens['--glass-field-floor']
  const minimum = theme === 'dark' ? 0.85 : 0.8
  for (const name of ['--glass-chrome', '--glass-secondary']) {
    const { hex, alpha } = material(tokens[name])
    expect(alpha, `${theme} ${name} backing`).toBeGreaterThanOrEqual(minimum)
    for (const backdrop of [floor, '#ffffff']) {
      const surface = compositeHex(hex, backdrop, alpha)
      for (const text of ['--foreground', '--glass-muted'])
        expect(contrastRatio(tokens[text], surface), `${theme} ${name} ${text} ${backdrop}`).toBeGreaterThanOrEqual(
          4.5,
        )
      expect(contrastRatio(tokens['--ring'], surface), `${theme} ${name} ring ${backdrop}`).toBeGreaterThanOrEqual(3)
    }
  }
  for (const name of ['--glass-primary', '--glass-reading']) expect(material(tokens[name]).alpha, name).toBe(1)
  // Content containers never blur; blur is limited to chrome over an image backdrop.
  for (const sheet of [
    'components/workspace/ExploreWorkspace.css',
    'components/workspace/OperateWorkspace.css',
    'components/ChatPanel.css',
  ])
    expect(cssFile(sheet), sheet).not.toMatch(/backdrop-filter:\s*blur/)
  const frame = cssFile('components/workspace/WorkspaceFrame.css')
  for (const match of frame.matchAll(/([^{}]+)\{[^{}]*backdrop-filter:\s*blur/g))
    expect(match[1].trim()).toMatch(
      /^:root\[data-backdrop='image'\]:not\(\[data-transparency='opaque'\]\) \.workspace-(?:context-rail|map)$/,
    )
  // Blur also yields to the system preferences for less transparency and forced colors.
  expect(frame).toContain('@media (prefers-reduced-transparency: no-preference) and (forced-colors: none)')
  expect(frame).toContain(":root[data-backdrop='image'] .workspace-viewport:has(.workspace-frame)")
})

// spec: OVERSTORY-DESIGN-R002.5
it('more_contrast_mode_strengthens_lines_and_text', () => {
  const block = mediaBlock(CSS_SOURCE, '(prefers-contrast: more)')
  expect(block).toContain('--border: var(--input)')
  expect(block).toContain('--muted-foreground: var(--foreground)')
  expect(block).toContain('--glass-muted: var(--foreground)')
  expect(block).toContain('--glass-chrome: var(--card)')
  expect(block).toContain('--glass-secondary: var(--card)')
  const frame = mediaBlock(cssFile('components/workspace/WorkspaceFrame.css'), '(prefers-contrast: more)')
  expect(frame).toContain('backdrop-filter: none')
  expect(CSS_SOURCE).toContain('@media (forced-colors: active)')
})

// spec: OVERSTORY-DESIGN-R002.6
it('data_uses_tabular_numerals_and_reading_measure', () => {
  expect(CSS_SOURCE).toMatch(/table,\s*time,\s*kbd,\s*\[data-numeric\]\s*\{\s*font-variant-numeric: tabular-nums;/)
  expect(LIGHT['--measure-reading']).toBe('72ch')
  expect(CSS_SOURCE).toMatch(/\.workspace-panels p\s*\{\s*max-inline-size: var\(--measure-reading\);/)
  expect(LIGHT['--control-height']).toBe('2.25rem')
  expect(LIGHT['--record-height']).toBe('3.25rem')
  const comfortable = readThemeBlock(CSS_SOURCE, ":root[data-density='comfortable']")
  expect(comfortable['--control-height']).toBe('2.75rem')
  expect(comfortable['--record-height']).toBe('4rem')
  expect(mediaBlock(CSS_SOURCE, '(pointer: coarse)')).toContain('--control-height: 2.75rem')
})
