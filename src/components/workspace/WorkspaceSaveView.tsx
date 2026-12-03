// spec: OVERSTORY-DESIGN-R006.2
import { Bookmark } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { workspaceButtonClass } from '@/components/ui/button'
import { saveView } from '@/lib/saved-views'
import { useWorkspaceLocation } from '@/lib/workspace-navigation'
import { useWorkspaceCommandNavigation } from './WorkspaceCommands'

/** Save the current workspace URL as a named view, typed inline with no dialog. */
export function WorkspaceSaveView({ suggestedName }: { suggestedName: string }) {
  const { owner } = useWorkspaceCommandNavigation()
  const location = useWorkspaceLocation()
  const [name, setName] = useState<string | null>(null)
  const [status, setStatus] = useState('')
  const field = useRef<HTMLInputElement>(null)
  const editing = name !== null
  useEffect(() => {
    if (editing) field.current?.select()
  }, [editing])
  if (!owner) return null
  if (name === null)
    return (
      <div className="flex items-center gap-2">
        <button
          type="button"
          className={workspaceButtonClass}
          onClick={() => {
            setStatus('')
            setName(suggestedName.slice(0, 80))
          }}
        >
          <Bookmark size={16} aria-hidden="true" />
          Save view
        </button>
        <span role="status" className="text-xs text-muted-foreground">
          {status}
        </span>
      </div>
    )
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        const views = saveView(owner, name, location)
        const saved = views.some((view) => view.name === name.trim().slice(0, 80))
        setStatus(saved ? `Saved “${name.trim()}”. Open it from the command palette.` : 'This view cannot be saved.')
        setName(null)
      }}
    >
      <label className="min-w-0 flex-1 text-sm">
        View name
        <input
          ref={field}
          required
          maxLength={80}
          className="mt-1 min-h-11 w-full rounded-[var(--radius-control)] border bg-background px-3"
          value={name}
          onChange={(event) => {
            setName(event.target.value)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.stopPropagation()
              setName(null)
            }
          }}
        />
      </label>
      <button type="submit" className={workspaceButtonClass}>
        Save
      </button>
      <button
        type="button"
        className={workspaceButtonClass}
        onClick={() => {
          setName(null)
        }}
      >
        Cancel
      </button>
    </form>
  )
}
