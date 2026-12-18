// spec: OVERSTORY-IDE-R001.3
/**
 * What the page tells the editor about its host: design tokens, reserved
 * shortcuts, the expected bundle version and the browser environment. The editor
 * holds no colour and no shortcut table of its own beyond these.
 */
import type { IdeAction, IdeHandle, KeymapProfile, PlatformInfo } from '@knuckles-team/arbora-ide/ide'
import { HOST_CONTRACT_MAJOR } from '@knuckles-team/arbora-ide/ide'
import { derivePaletteTokens } from '@/lib/theme-palette'
import { SHORTCUTS, type Shortcut } from '@/lib/shortcuts'

/** The bundle version this page was built against. Its major must equal `HOST_CONTRACT_MAJOR` of the package. */
export const EXPECTED_BUNDLE_VERSION = '0.1.0'

export type ThemeMode = 'light' | 'dark' | 'more-contrast'
export type IdeTheme = Extract<IdeAction, { type: 'theme' }>['theme']

/** The editor's name for each overstory mode: more contrast maps to the editor's high-contrast theme. */
export function ideThemeFor(mode: ThemeMode): IdeTheme {
  return mode === 'more-contrast' ? 'high-contrast' : mode
}

export interface ContractCheck {
  ok: boolean
  expected: string
  actual: number
}

/** Compare the major of the declared bundle version with the package contract major. A mismatch mounts nothing. */
export function checkHostContract(
  expected: string = EXPECTED_BUNDLE_VERSION,
  actualMajor: number = HOST_CONTRACT_MAJOR,
): ContractCheck {
  const major = Number.parseInt(expected.split('.')[0] ?? '', 10)
  return { ok: Number.isInteger(major) && major === actualMajor, expected, actual: actualMajor }
}

/** The words shown when the contract major differs, with both versions. */
export function contractUnsupportedText(check: ContractCheck): string {
  return `HOST_CONTRACT_UNSUPPORTED: this page expects host contract ${check.expected} but the editor package speaks major ${String(check.actual)}.`
}

const MODIFIER_WORDS = /ctrl|cmd|⌘|mod/i

/** One `SHORTCUTS` chord as the editor writes it: modifiers joined to a lower-case key by hyphens, `Mod` for Ctrl or Command. */
export function chordOf(shortcut: Shortcut): string {
  const key = shortcut.keys[shortcut.keys.length - 1] ?? ''
  const mod = shortcut.keys.slice(0, -1).some((part) => MODIFIER_WORDS.test(part))
  const named = key.length === 1 ? key.toLowerCase() : key
  return mod ? `Mod-${named}` : named
}

/**
 * The reserved list: every chord of the one shortcut table, then the chords the served
 * capabilities add. Single keys and go-to sequences are typed text in an editor, so only
 * chords are reserved. A missing capabilities answer still reserves every chord.
 */
export function reservedShortcuts(
  capabilities: { reserved_shortcuts?: readonly string[] } | null,
  shortcuts: readonly Shortcut[] = SHORTCUTS,
): string[] {
  const own = shortcuts.filter((s) => s.kind === 'chord').map(chordOf)
  return [...new Set([...own, ...(capabilities?.reserved_shortcuts ?? [])])]
}

export interface MountEmbedding {
  keymap: KeymapProfile
  platform: PlatformInfo
}

/** The `keymap` and `platform` options. The page sets no `allowedOrigins`: it mounts the editor in its own origin. */
export function mountEmbedding(
  capabilities: { reserved_shortcuts?: readonly string[]; keybinding_profiles?: readonly string[] } | null,
): MountEmbedding {
  const reserved = reservedShortcuts(capabilities)
  const profile = capabilities?.keybinding_profiles?.[0]
  return {
    keymap: { ...(profile ? { profile } : {}), reserved },
    platform: { kind: 'web', reservedShortcuts: reserved },
  }
}

/** The mode of the page: the `dark` class of the root, then the `prefers-contrast: more` block of `src/index.css`. */
export function themeModeOf(root: HTMLElement, matchMedia: (query: string) => { matches: boolean }): ThemeMode {
  if (matchMedia('(prefers-contrast: more)').matches) return 'more-contrast'
  return root.classList.contains('dark') ? 'dark' : 'light'
}

/** Reads one design token of the page, such as `--background`. */
export type TokenReader = (name: string) => string

/** The overstory token behind each editor token. The more-contrast block of `src/index.css` re-points two of them. */
function tokenSources(mode: ThemeMode): Record<string, string> {
  const strong = mode === 'more-contrast'
  return {
    '--ide-editor-bg': '--background',
    '--ide-editor-fg': '--foreground',
    '--ide-panel-bg': '--card',
    '--ide-panel-fg': '--card-foreground',
    '--ide-side-bg': '--muted',
    '--ide-status-bg': '--muted',
    '--ide-status-fg': '--foreground',
    '--ide-gutter-bg': '--muted',
    '--ide-gutter-fg': strong ? '--foreground' : '--muted-foreground',
    '--ide-active-line': '--accent',
    '--ide-border': strong ? '--input' : '--border',
    '--ide-danger': '--destructive',
  }
}

/**
 * The `--ide-*` tokens for one mode. Neutral surfaces come from the page tokens, and the accent pair comes from the
 * persisted palette of `src/lib/theme-palette.ts`, so the editor follows the accent the person chose.
 */
export function ideTokens(mode: ThemeMode, read: TokenReader, baseColor: string): Record<string, string> {
  const palette = derivePaletteTokens(baseColor, mode === 'dark')
  const tokens: Record<string, string> = {}
  for (const [ide, source] of Object.entries(tokenSources(mode))) {
    const value = read(source).trim()
    tokens[ide] = value || `var(${source})`
  }
  tokens['--ide-accent'] = palette.primary
  tokens['--ide-caret'] = palette.primary
  tokens['--ide-focus'] = palette.focus
  tokens['--ide-selection'] = palette.neutral
  return tokens
}

export interface HostEnvironment {
  root: HTMLElement
  matchMedia: (query: string) => {
    matches: boolean
    addEventListener?: (type: 'change', fn: () => void) => void
    removeEventListener?: (type: 'change', fn: () => void) => void
  }
  read: TokenReader
  baseColor: () => string
  online: () => boolean
  target: Pick<Window, 'addEventListener' | 'removeEventListener'>
  observe: (root: HTMLElement, onChange: () => void) => () => void
}

/** The live environment of the browser page. */
export function browserEnvironment(): HostEnvironment {
  const root = document.documentElement
  return {
    root,
    matchMedia: (query) => window.matchMedia(query),
    read: (name) => getComputedStyle(root).getPropertyValue(name),
    baseColor: () => {
      try {
        return localStorage.getItem('pydantic-brand-color') ?? '0.47 0.055 155'
      } catch {
        return '0.47 0.055 155'
      }
    },
    online: () => navigator.onLine,
    target: window,
    observe: (node, onChange) => {
      const observer = new MutationObserver(onChange)
      observer.observe(node, { attributes: true, attributeFilter: ['class', 'style', 'data-palette'] })
      return () => {
        observer.disconnect()
      }
    },
  }
}

/** The editor builds its own `.ide` root inside the container; its token rules sit on that element, so overrides go there. */
function editorRoot(container: HTMLElement): HTMLElement | null {
  return container.querySelector<HTMLElement>(':scope > .ide')
}

/**
 * Apply the tokens and `data-theme` to the editor and keep them current. A change of mode sends one `theme` action,
 * and going online or offline sends `connection.update`. Returns the cleanup.
 */
export function bindHostEnvironment(
  container: HTMLElement,
  handle: Pick<IdeHandle, 'dispatch'>,
  env: HostEnvironment = browserEnvironment(),
): () => void {
  let mode: ThemeMode | null = null
  const apply = () => {
    const next = themeModeOf(env.root, env.matchMedia)
    const tokens = ideTokens(next, env.read, env.baseColor())
    for (const target of [container, editorRoot(container)]) {
      if (!target) continue
      for (const [name, value] of Object.entries(tokens)) target.style.setProperty(name, value)
      target.dataset.theme = ideThemeFor(next)
    }
    if (next === mode) return
    mode = next
    handle.dispatch({ type: 'theme', theme: ideThemeFor(next) })
  }
  const onNetwork = () => {
    handle.dispatch({ type: 'connection.update', online: env.online() })
  }
  apply()
  const stopObserving = env.observe(env.root, apply)
  // The editor root appears when the workspace has opened: give it the tokens at once.
  const rootWatcher = new MutationObserver(() => {
    const root = editorRoot(container)
    if (root && root.dataset.ideTokens !== 'host') {
      root.dataset.ideTokens = 'host'
      apply()
    }
  })
  rootWatcher.observe(container, { childList: true })
  const contrast = env.matchMedia('(prefers-contrast: more)')
  contrast.addEventListener?.('change', apply)
  env.target.addEventListener('online', onNetwork)
  env.target.addEventListener('offline', onNetwork)
  return () => {
    rootWatcher.disconnect()
    stopObserving()
    contrast.removeEventListener?.('change', apply)
    env.target.removeEventListener('online', onNetwork)
    env.target.removeEventListener('offline', onNetwork)
  }
}
