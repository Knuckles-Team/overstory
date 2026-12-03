// spec: OVERSTORY-DESIGN-R002.4
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { contrastRatio } from '@/components/knowledge-graph/theme-colors'
import { ThemeProvider, useTheme } from '@/components/theme-provider'
import { DOMAIN_THEMES, DOMAIN_TOKEN_ALLOWLIST, domainTheme } from '../theme-domain'

vi.mock('@/hooks/use-theme-colorizer', () => ({
  useThemeColorizer: () => ({ baseColor: '', accentMode: 'default', setBaseColor: vi.fn() }),
}))

const CSS = readFileSync(resolve(import.meta.dirname, '../../index.css'), 'utf-8')

function block(selector: string): Record<string, string> {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = new RegExp(`${escaped}\\s*\\{([^}]*)\\}`).exec(CSS)
  const tokens: Record<string, string> = {}
  for (const declaration of match?.[1].split(';') ?? []) {
    const [name, ...value] = declaration.split(':')
    if (name.trim().startsWith('--')) tokens[name.trim()] = value.join(':').trim()
  }
  return tokens
}

const BASE = { light: block(':root'), dark: block('.dark') }

function Probe() {
  const theme = useTheme()
  return (
    <button
      onClick={() => {
        theme.setDomain('legal')
      }}
    >
      {theme.domain}:{theme.density}
    </button>
  )
}

describe('domain themes', () => {
  it('domain_presets_tune_allowlisted_tokens_only', () => {
    expect(DOMAIN_THEMES.map((theme) => theme.id)).toEqual(['neutral', 'legal', 'medical', 'finance'])
    expect(domainTheme('unknown').id).toBe('neutral')
    for (const theme of DOMAIN_THEMES) {
      for (const mode of ['light', 'dark'] as const) {
        const tokens = theme[mode]
        for (const name of Object.keys(tokens)) expect(DOMAIN_TOKEN_ALLOWLIST).toContain(name)
        if (theme.id === 'neutral') {
          expect(tokens).toEqual({})
          expect(CSS).not.toContain("[data-domain='neutral']")
          continue
        }
        // The stylesheet carries exactly the preset values, and nothing else.
        const selector = mode === 'dark' ? `:root.dark[data-domain='${theme.id}']` : `:root[data-domain='${theme.id}']`
        expect(block(selector)).toEqual(tokens)
        const base = BASE[mode]
        for (const surface of ['--background', '--card']) {
          expect(
            contrastRatio(tokens['--ring']!, base[surface]),
            `${theme.id} ${mode} ring ${surface}`,
          ).toBeGreaterThanOrEqual(3)
        }
        for (const fill of ['--primary', '--button-primary', '--button-primary-hover', '--sidebar-primary'] as const)
          expect(
            contrastRatio(tokens['--primary-foreground']!, tokens[fill]!),
            `${theme.id} ${mode} ${fill}`,
          ).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it('writes the root attribute and derives density until the person chooses one', () => {
    localStorage.clear()
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    )
    expect(document.documentElement.dataset.domain).toBeUndefined()
    expect(screen.getByRole('button')).toHaveTextContent('neutral:compact')
    act(() => {
      fireEvent.click(screen.getByRole('button'))
    })
    expect(document.documentElement.dataset.domain).toBe('legal')
    expect(document.documentElement.dataset.density).toBe('comfortable')
    expect(localStorage.getItem('overstory.domain')).toBe('legal')
    expect(localStorage.getItem('overstory.density')).toBeNull()
  })
})
