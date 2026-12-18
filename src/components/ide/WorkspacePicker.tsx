// spec: OVERSTORY-IDE-R001.6
import { useEffect, useMemo, useState } from 'react'
import { z } from 'zod'
import { PickedWorkspaceSchema, type PickedWorkspace } from '@/lib/ide/workspace-record'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { callServed } from '@/lib/arbora-api/served'
import type { PageEvent } from '@/lib/ide/machines'
import { createSafeStorage } from '@/lib/safe-storage'

const PickedListSchema = z.looseObject({ workspaces: z.array(PickedWorkspaceSchema) })

const NOT_AVAILABLE = 'not available'
const STORAGE_PREFIX = 'overstory.ide.workspace.'

/**
 * Lists the caller's workspaces with `workspace.list` and opens one with `workspace.open`. The choice is kept per
 * principal in session storage and holds the workspace identifier only. Storage may be denied: memory answers and a
 * notice says the choice will not persist (OVERSTORY-DESIGN-R004.1.2).
 */
export function WorkspacePicker({
  principal,
  onOpened,
  onEvent,
}: {
  principal: string
  onOpened: (workspace: PickedWorkspace | null) => void
  /** The page machine's events: the list answered or was refused, a choice was made, a workspace opened or was refused. */
  onEvent: (event: PageEvent) => void
}) {
  const storage = useMemo(() => createSafeStorage(() => window.sessionStorage), [])
  const key = `${STORAGE_PREFIX}${principal}`
  const [workspaces, setWorkspaces] = useState<PickedWorkspace[] | null>(null)
  const [choice, setChoice] = useState<string | null>(() => storage.getItem(key))

  useEffect(() => {
    let current = true
    void callServed('workspace.list', {}, PickedListSchema).then((reply) => {
      if (!current) return
      if (reply.kind === 'ready') {
        setWorkspaces(reply.result.workspaces)
        onEvent({ type: 'Listed' })
      } else {
        setWorkspaces(null)
        onOpened(null)
        onEvent({ type: 'ListRefused', code: reply.code })
      }
    })
    return () => {
      current = false
    }
  }, [onOpened, onEvent])

  // A switch during a load keeps the newest choice: a reply for an older choice is dropped.
  useEffect(() => {
    if (!choice || workspaces === null) return
    let current = true
    onOpened(null)
    onEvent({ type: 'Chosen' })
    void callServed('workspace.open', { workspace_id: choice }, PickedWorkspaceSchema).then((reply) => {
      if (!current) return
      if (reply.kind === 'ready') {
        onOpened(reply.result)
        onEvent({ type: 'Opened' })
      } else {
        // A refused workspace never leaves a stale record on the page.
        onOpened(null)
        onEvent({ type: 'OpenRefused', code: reply.code })
      }
    })
    return () => {
      current = false
    }
  }, [choice, workspaces, onOpened, onEvent])

  function choose(id: string) {
    storage.setItem(key, id)
    setChoice(id)
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="text-sm text-muted-foreground" htmlFor="ide-workspace">
        Workspace
      </label>
      <Select
        value={choice ?? undefined}
        onValueChange={choose}
        disabled={workspaces === null || workspaces.length === 0}
      >
        <SelectTrigger id="ide-workspace" className="w-72" aria-label="Workspace">
          <SelectValue placeholder={workspaces === null ? 'Workspaces unavailable' : 'Choose a workspace'} />
        </SelectTrigger>
        <SelectContent>
          {(workspaces ?? []).map((w) => (
            <SelectItem key={w.id} value={w.id}>
              {w.repository ?? w.id} ({w.branch ?? NOT_AVAILABLE})
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {!storage.persistent && (
        <p role="status" className="text-xs text-muted-foreground">
          Browser storage is blocked here, so your workspace choice won&apos;t persist after you reload.
        </p>
      )}
    </div>
  )
}
