import { describe, expect, it, vi } from 'vitest'
import { SHORTCUTS } from '@/lib/shortcuts'
import {
  bindHostEnvironment,
  checkHostContract,
  contractUnsupportedText,
  EXPECTED_BUNDLE_VERSION,
  ideTokens,
  mountEmbedding,
  reservedShortcuts,
  type HostEnvironment,
} from '../host-embedding'
import { HOST_CONTRACT_MAJOR } from '@knuckles-team/arbora-ide/ide'

const BASE = '0.47 0.055 155'

function environment(initial: { dark?: boolean; contrast?: boolean } = {}) {
  const root = document.createElement('html')
  if (initial.dark) root.classList.add('dark')
  let contrast = initial.contrast ?? false
  let onChange: () => void = () => undefined
  const target = new EventTarget()
  const media: { matches: boolean } = {
    get matches() {
      return contrast
    },
  }
  const env: HostEnvironment = {
    root,
    matchMedia: () => media,
    read: (name) => `value-of(${name})`,
    baseColor: () => BASE,
    online: () => online,
    target: target as unknown as Window,
    observe: (_root, change) => {
      onChange = change
      return () => undefined
    },
  }
  let online = true
  return {
    env,
    target,
    setDark: (dark: boolean) => {
      root.classList.toggle('dark', dark)
      onChange()
    },
    setContrast: (value: boolean) => {
      contrast = value
      onChange()
    },
    setOnline: (value: boolean) => {
      online = value
      target.dispatchEvent(new Event(value ? 'online' : 'offline'))
    },
  }
}

describe('the host embedding', () => {
  // spec: OVERSTORY-IDE-R001.3
  it('reserved_shortcuts_and_tokens_reach_the_editor', async () => {
    // Every SHORTCUTS chord is in the declared reserved list; a missing capabilities answer still reserves them.
    const chords = SHORTCUTS.filter((s) => s.kind === 'chord')
    expect(chords.length).toBeGreaterThan(0)
    expect(reservedShortcuts(null)).toEqual(expect.arrayContaining(['Mod-k']))
    const { keymap, platform } = mountEmbedding({
      reserved_shortcuts: ['Mod-s'],
      keybinding_profiles: ['vim', 'default'],
    })
    expect(keymap.reserved).toEqual(['Mod-k', 'Mod-s'])
    expect(keymap.profile).toBe('vim')
    expect(platform).toEqual({ kind: 'web', reservedShortcuts: ['Mod-k', 'Mod-s'] })
    expect(platform.allowedOrigins).toBeUndefined()
    expect(mountEmbedding(null).keymap.profile).toBeUndefined()

    // Light, dark and more-contrast modes change the passed tokens.
    const read = (name: string) => `v(${name})`
    const light = ideTokens('light', read, BASE)
    const dark = ideTokens('dark', read, BASE)
    const contrast = ideTokens('more-contrast', read, BASE)
    expect(light['--ide-accent']).not.toBe(dark['--ide-accent'])
    expect(light['--ide-border']).toBe('v(--border)')
    expect(contrast['--ide-border']).toBe('v(--input)')
    expect(contrast['--ide-gutter-fg']).toBe('v(--foreground)')
    expect(ideTokens('light', () => '', BASE)['--ide-editor-bg']).toBe('var(--background)')

    // A theme change dispatches one theme action; an offline event dispatches connection.update.
    const container = document.createElement('div')
    const dispatch = vi.fn()
    const page = environment()
    const dispose = bindHostEnvironment(container, { dispatch }, page.env)
    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(dispatch).toHaveBeenLastCalledWith({ type: 'theme', theme: 'light' })
    expect(container.dataset.theme).toBe('light')
    expect(container.style.getPropertyValue('--ide-editor-bg')).toBe('value-of(--background)')
    page.setDark(true)
    expect(dispatch).toHaveBeenLastCalledWith({ type: 'theme', theme: 'dark' })
    page.setDark(true)
    expect(dispatch).toHaveBeenCalledTimes(2)
    page.setContrast(true)
    expect(dispatch).toHaveBeenLastCalledWith({ type: 'theme', theme: 'high-contrast' })
    expect(container.dataset.theme).toBe('high-contrast')
    page.setOnline(false)
    expect(dispatch).toHaveBeenLastCalledWith({ type: 'connection.update', online: false })
    page.setOnline(true)
    expect(dispatch).toHaveBeenLastCalledWith({ type: 'connection.update', online: true })
    // The editor builds its own root later; the tokens reach it as soon as it exists.
    const root = document.createElement('div')
    root.className = 'ide'
    container.append(root)
    await Promise.resolve()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(root.style.getPropertyValue('--ide-editor-bg')).toBe('value-of(--background)')
    expect(root.dataset.theme).toBe('high-contrast')
    dispose()
    const calls = dispatch.mock.calls.length
    page.setOnline(false)
    expect(dispatch).toHaveBeenCalledTimes(calls)

    // A bundle major that differs from HOST_CONTRACT_MAJOR is refused with both versions.
    expect(checkHostContract(EXPECTED_BUNDLE_VERSION).ok).toBe(true)
    const wrong = checkHostContract(`${String(HOST_CONTRACT_MAJOR + 1)}.0.0`)
    expect(wrong.ok).toBe(false)
    expect(contractUnsupportedText(wrong)).toContain('HOST_CONTRACT_UNSUPPORTED')
    expect(contractUnsupportedText(wrong)).toContain(`${String(HOST_CONTRACT_MAJOR + 1)}.0.0`)
    expect(contractUnsupportedText(wrong)).toContain(String(HOST_CONTRACT_MAJOR))
    expect(checkHostContract('x').ok).toBe(false)
  })
})
