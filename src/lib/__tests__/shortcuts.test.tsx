// spec: OVERSTORY-DESIGN-R003.2
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { WorkspaceShortcuts } from '@/components/workspace/WorkspaceShortcuts'
import { SHORTCUTS, goToHref, isTextEntry, showShortcutSheet } from '../shortcuts'

describe('workspace shortcuts', () => {
  it('sheet_lists_every_registered_shortcut', () => {
    const onNavigate = vi.fn()
    render(
      <>
        <input aria-label="Draft" />
        <WorkspaceShortcuts onNavigate={onNavigate} />
      </>,
    )
    // Typing in a field never triggers single-key shortcuts.
    const draft = screen.getByLabelText('Draft')
    fireEvent.keyDown(draft, { key: '?' })
    fireEvent.keyDown(draft, { key: 'g' })
    fireEvent.keyDown(draft, { key: 'k' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(onNavigate).not.toHaveBeenCalled()

    fireEvent.keyDown(window, { key: 'g' })
    fireEvent.keyDown(window, { key: 'k' })
    expect(onNavigate).toHaveBeenCalledWith('/workspace/explore')
    fireEvent.keyDown(window, { key: 'g' })
    fireEvent.keyDown(window, { key: 't' })
    expect(onNavigate).toHaveBeenLastCalledWith('/workspace/operate')
    fireEvent.keyDown(window, { key: 'k' })
    expect(onNavigate).toHaveBeenCalledTimes(2)

    fireEvent.keyDown(window, { key: '?' })
    const sheet = screen.getByRole('dialog', { name: 'Keyboard shortcuts' })
    const rows = within(sheet)
      .getAllByRole('definition')
      .map((row) => row.textContent)
    expect(rows).toEqual(SHORTCUTS.map((shortcut) => shortcut.description))
  })

  it('opens from the shared event and recognises text entry targets', () => {
    render(<WorkspaceShortcuts onNavigate={vi.fn()} />)
    act(() => {
      showShortcutSheet()
    })
    expect(screen.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeInTheDocument()
    expect(isTextEntry(document.createElement('textarea'))).toBe(true)
    const checkbox = document.createElement('input')
    checkbox.type = 'checkbox'
    expect(isTextEntry(checkbox)).toBe(false)
    expect(isTextEntry(null)).toBe(false)
    expect(goToHref('C')).toBe('/workspace/work')
    expect(goToHref('x')).toBeNull()
  })
})
