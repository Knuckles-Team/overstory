// spec: OVERSTORY-DESIGN-R006.1
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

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

import { UNDO_WINDOW_MS, undoable } from '../undoable'

beforeEach(() => {
  vi.useFakeTimers()
  toastMock.mockClear()
  toastMock.dismiss.mockClear()
  toastMock.error.mockClear()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('undoable', () => {
  it('undo_restores_and_timeout_commits', async () => {
    let state = 'kept'
    const commit = vi.fn()
    const first = undoable({
      message: 'Saved view removed',
      apply: () => (state = 'removed'),
      revert: () => (state = 'kept'),
      commit,
    })
    expect(state).toBe('removed')
    const options = (toastMock.mock.calls[0] as unknown[])[1] as { action: { label: string; onClick: () => void } }
    expect(options.action.label).toBe('Undo')
    options.action.onClick()
    expect(state).toBe('kept')
    expect(toastMock.dismiss).toHaveBeenCalledWith('toast-id')
    await vi.advanceTimersByTimeAsync(UNDO_WINDOW_MS)
    expect(commit).not.toHaveBeenCalled()
    first.undo()
    expect(state).toBe('kept')

    undoable({
      message: 'Saved view removed',
      apply: () => (state = 'removed'),
      revert: () => (state = 'kept'),
      commit,
    })
    await vi.advanceTimersByTimeAsync(UNDO_WINDOW_MS)
    expect(commit).toHaveBeenCalledTimes(1)
    expect(state).toBe('removed')
  })

  it('commits once on page exit and reports a failed commit with recovery text', async () => {
    let state = 'enabled'
    const handle = undoable({
      message: 'Server disabled',
      apply: () => (state = 'disabled'),
      revert: () => (state = 'enabled'),
      commit: () => Promise.reject(new Error('offline')),
      failure: 'The server could not be disabled. It is still enabled; try again when you are online.',
    })
    window.dispatchEvent(new Event('pagehide'))
    await vi.advanceTimersByTimeAsync(0)
    expect(state).toBe('enabled')
    expect(toastMock.error).toHaveBeenCalledWith(
      'The server could not be disabled. It is still enabled; try again when you are online.',
    )
    await handle.flush()
    await vi.advanceTimersByTimeAsync(UNDO_WINDOW_MS)
    expect(toastMock.error).toHaveBeenCalledTimes(1)
  })
})
