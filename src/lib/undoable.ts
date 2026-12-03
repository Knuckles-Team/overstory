// spec: OVERSTORY-DESIGN-R006.1
import { toast } from 'sonner'

export const UNDO_WINDOW_MS = 8000

export interface UndoableAction {
  /** Plain-language result, for example "Saved view removed". */
  message: string
  /** Apply the change locally at once. */
  apply: () => void
  /** Restore the prior local state. */
  revert: () => void
  /** Persist the change when the Undo window closes. Optional for local-only changes. */
  commit?: () => Promise<void> | void
  /** Specific recovery text when the commit fails; the change is reverted. */
  failure?: string
}

export interface UndoHandle {
  undo: () => void
  /** Commit now, for example when the page is closing. */
  flush: () => Promise<void>
}

/**
 * Apply a reversible change immediately and offer Undo instead of asking first.
 * Irreversible actions must keep an explicit confirmation that names the consequence.
 */
export function undoable(action: UndoableAction): UndoHandle {
  let settled = false
  action.apply()
  const id = toast(action.message, {
    duration: UNDO_WINDOW_MS,
    action: {
      label: 'Undo',
      onClick: () => {
        undo()
      },
    },
  })
  const timer = setTimeout(() => {
    flush().catch(() => undefined)
  }, UNDO_WINDOW_MS)
  const onExit = () => {
    flush().catch(() => undefined)
  }
  window.addEventListener('pagehide', onExit)

  function finish() {
    settled = true
    clearTimeout(timer)
    window.removeEventListener('pagehide', onExit)
  }
  function undo() {
    if (settled) return
    finish()
    action.revert()
    toast.dismiss(id)
  }
  async function flush() {
    if (settled) return
    finish()
    try {
      await action.commit?.()
    } catch {
      action.revert()
      toast.error(action.failure ?? `${action.message} could not be saved. Your previous state is restored.`)
    }
  }
  return { undo, flush }
}
