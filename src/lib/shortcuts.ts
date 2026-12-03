// spec: OVERSTORY-DESIGN-R003.2
/**
 * The one keyboard shortcut registry. The key handler and the shortcut sheet both
 * read it, so the sheet always lists exactly what the keyboard does.
 */
export interface Shortcut {
  id: string
  /** Keys as shown to people, pressed together (chord) or in order (sequence). */
  keys: readonly string[]
  kind: 'chord' | 'sequence' | 'single'
  description: string
  /** Destination for go-to sequences. */
  href?: string
}

export const SHORTCUTS: readonly Shortcut[] = [
  { id: 'palette', keys: ['Ctrl or ⌘', 'K'], kind: 'chord', description: 'Open the command palette' },
  { id: 'shortcuts', keys: ['?'], kind: 'single', description: 'Show keyboard shortcuts' },
  { id: 'go-chat', keys: ['G', 'C'], kind: 'sequence', description: 'Go to Chat & tasks', href: '/workspace/work' },
  {
    id: 'go-knowledge',
    keys: ['G', 'K'],
    kind: 'sequence',
    description: 'Go to Knowledge',
    href: '/workspace/explore',
  },
  {
    id: 'go-tools',
    keys: ['G', 'T'],
    kind: 'sequence',
    description: 'Go to Tools & connections',
    href: '/workspace/operate',
  },
  { id: 'close', keys: ['Esc'], kind: 'single', description: 'Close the open dialog or menu' },
]

/** Event name that asks the workspace to show the shortcut sheet. */
export const SHOW_SHORTCUTS_EVENT = 'overstory:show-shortcuts'

export function showShortcutSheet() {
  window.dispatchEvent(new Event(SHOW_SHORTCUTS_EVENT))
}

/** Single-key shortcuts never fire while a person is typing. */
export function isTextEntry(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true
  if (target instanceof HTMLInputElement)
    return !['button', 'checkbox', 'radio', 'range', 'submit', 'reset', 'color', 'file'].includes(target.type)
  return target.getAttribute('role') === 'textbox' || target.getAttribute('role') === 'combobox'
}

/** Resolve the second key of a go-to sequence, or null when it is not one. */
export function goToHref(second: string): string | null {
  const match = SHORTCUTS.find(
    (shortcut) => shortcut.kind === 'sequence' && shortcut.keys[1].toLowerCase() === second.toLowerCase(),
  )
  return match?.href ?? null
}
