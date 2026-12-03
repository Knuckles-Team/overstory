// spec: OVERSTORY-DESIGN-R003.1, OVERSTORY-DESIGN-R006.1, OVERSTORY-DESIGN-R006.2
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from '@/components/theme-provider'
import { saveView } from '@/lib/saved-views'
import { SHOW_SHORTCUTS_EVENT } from '@/lib/shortcuts'
import { WorkspaceCommandPalette, WorkspaceCommandsProvider } from '../WorkspaceCommands'

vi.mock('@/lib/webmcp/provider', () => ({ useWebMcpToolSet: () => undefined }))
vi.mock('@/hooks/use-theme-colorizer', () => ({
  useThemeColorizer: () => ({ baseColor: '', accentMode: 'default', setBaseColor: vi.fn() }),
}))
const toastMock = vi.hoisted(() => {
  const fn = vi.fn(() => 'toast-id') as ReturnType<typeof vi.fn> & {
    dismiss: ReturnType<typeof vi.fn>
    error: ReturnType<typeof vi.fn>
  }
  fn.dismiss = vi.fn()
  fn.error = vi.fn()
  return fn
})
vi.mock('sonner', () => ({ toast: toastMock }))

function Surface() {
  return (
    <ThemeProvider>
      <WorkspaceCommandsProvider owner="tenant-a" role="user">
        <WorkspaceCommandPalette />
      </WorkspaceCommandsProvider>
    </ThemeProvider>
  )
}
function openPalette() {
  fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
  return screen.getByRole('textbox', { name: 'Search destinations' })
}
function highlighted() {
  return screen.getByRole('dialog').querySelector('[data-highlighted="true"]')
}

beforeEach(() => {
  localStorage.clear()
  window.history.replaceState({}, '', '/workspace/work')
})
afterEach(() => {
  vi.useRealTimers()
  window.history.replaceState({}, '', '/')
})

describe('workspace command palette', () => {
  it('palette_runs_actions_recents_and_enter', () => {
    render(<Surface />)
    // Typed match: Ctrl+K, type, Enter opens the first match.
    let input = openPalette()
    fireEvent.change(input, { target: { value: 'knowledge' } })
    expect(highlighted()).toHaveTextContent('Knowledge')
    expect(input).toHaveAttribute('aria-activedescendant', highlighted()?.id)
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(window.location.pathname).toBe('/workspace/explore')
    expect(screen.queryByRole('dialog')).toBeNull()

    // Recent destinations come first with an empty query.
    input = openPalette()
    const recent = within(screen.getByRole('region', { name: 'Recent' })).getByRole('link', {
      name: 'Recent: Knowledge',
    })
    expect(highlighted()).toBe(recent)
    // Arrow keys move the highlight and wrap.
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    expect(highlighted()).not.toBe(recent)
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(highlighted()).toBe(recent)
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(highlighted()?.textContent).toBe('Show keyboard shortcuts')
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })

    // Actions: theme and density in two keys after typing.
    input = openPalette()
    fireEvent.change(input, { target: { value: 'dark' } })
    expect(highlighted()).toHaveTextContent('Theme: Dark')
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(document.documentElement).toHaveClass('dark')
    input = openPalette()
    fireEvent.change(input, { target: { value: 'comfortable' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(document.documentElement.dataset.density).toBe('comfortable')

    // Shortcut sheet and knowledge search are actions too.
    const sheet = vi.fn()
    window.addEventListener(SHOW_SHORTCUTS_EVENT, sheet)
    input = openPalette()
    fireEvent.change(input, { target: { value: 'shortcuts' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(sheet).toHaveBeenCalledTimes(1)
    window.removeEventListener(SHOW_SHORTCUTS_EVENT, sheet)
    input = openPalette()
    fireEvent.change(input, { target: { value: 'matter 42' } })
    fireEvent.click(screen.getByRole('button', { name: 'Search knowledge for “matter 42”' }))
    expect(window.location.pathname + window.location.search).toBe('/workspace/explore?q=matter+42')
  })

  it('lists saved views and removes one with Undo instead of a confirmation', async () => {
    vi.useFakeTimers()
    saveView('tenant-a', 'Open contracts', '/workspace/explore?q=contract')
    const confirm = vi.spyOn(window, 'confirm')
    render(<Surface />)
    let input = openPalette()
    const group = screen.getByRole('region', { name: 'Saved views' })
    expect(within(group).getByRole('link', { name: 'Saved view: Open contracts' })).toHaveAttribute(
      'href',
      '/workspace/explore?q=contract',
    )
    fireEvent.click(within(group).getByRole('button', { name: 'Remove saved view Open contracts' }))
    expect(confirm).not.toHaveBeenCalled()
    expect(screen.queryByRole('region', { name: 'Saved views' })).toBeNull()
    const options = (toastMock.mock.calls.at(-1) as unknown[])[1] as { action: { onClick: () => void } }
    act(() => {
      options.action.onClick()
    })
    expect(screen.getByRole('region', { name: 'Saved views' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Remove saved view Open contracts' }))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(8000)
    })
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    input = openPalette()
    expect(input).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Saved views' })).toBeNull()
  })
})
