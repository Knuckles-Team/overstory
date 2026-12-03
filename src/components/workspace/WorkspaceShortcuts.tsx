// spec: OVERSTORY-DESIGN-R003.2
import { useEffect, useRef, useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { SHORTCUTS, SHOW_SHORTCUTS_EVENT, goToHref, isTextEntry } from '@/lib/shortcuts'

const SEQUENCE_WINDOW_MS = 1500

/** Global workspace keys plus the sheet that lists the same registry. */
export function WorkspaceShortcuts({ onNavigate }: { onNavigate: (href: string) => void }) {
  const [open, setOpen] = useState(false)
  const pending = useRef<number | null>(null)
  const navigate = useRef(onNavigate)
  navigate.current = onNavigate
  useEffect(() => {
    function show() {
      setOpen(true)
    }
    function onKey(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return
      if (isTextEntry(event.target)) return
      if (pending.current !== null && Date.now() - pending.current <= SEQUENCE_WINDOW_MS) {
        pending.current = null
        const href = goToHref(event.key)
        if (href) {
          event.preventDefault()
          try {
            navigate.current(href)
          } catch {
            // An unavailable destination stays where the person is.
          }
          return
        }
      }
      pending.current = null
      if (event.key === '?') {
        event.preventDefault()
        setOpen(true)
      } else if (event.key.toLowerCase() === 'g' && !event.shiftKey) {
        pending.current = Date.now()
      }
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener(SHOW_SHORTCUTS_EVENT, show)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener(SHOW_SHORTCUTS_EVENT, show)
    }
  }, [])
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-md">
        <DialogTitle>Keyboard shortcuts</DialogTitle>
        <DialogDescription>
          Shortcuts work anywhere in the workspace except while you type in a field.
        </DialogDescription>
        <dl className="workspace-shortcut-sheet">
          {SHORTCUTS.map((shortcut) => (
            <div key={shortcut.id} className="flex items-center justify-between gap-4 py-1.5">
              <dt className="flex items-center gap-1">
                {shortcut.keys.map((key, index) => (
                  <span key={key} className="flex items-center gap-1">
                    {index > 0 && (
                      <span className="text-muted-foreground">{shortcut.kind === 'sequence' ? 'then' : '+'}</span>
                    )}
                    <kbd className="rounded border bg-muted px-2 py-0.5 text-xs">{key}</kbd>
                  </span>
                ))}
              </dt>
              <dd className="text-sm">{shortcut.description}</dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  )
}
