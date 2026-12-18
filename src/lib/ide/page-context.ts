// spec: OVERSTORY-IDE-R001.5
/**
 * The pure mapping from the editor `context` event to the page-context
 * contribution the assistant reads. The page never polls: one event is one
 * contribution.
 */
import type { WorkspaceContext } from '@knuckles-team/arbora-ide/source'
import type { PageContextAction, PageContextContribution } from '@/lib/page-context'

export const IDE_ALLOWED_ACTIONS: PageContextAction[] = [
  { id: 'read-open-file', label: 'Read the file currently open in the IDE', kind: 'read' },
  { id: 'read-selection', label: 'Read the current editor selection', kind: 'read' },
  {
    id: 'ide.propose-change',
    label: 'Propose a change for review in the IDE',
    kind: 'write',
    requiresConfirmation: true,
  },
]

export interface IdeContextState {
  context: WorkspaceContext | null
  /** A short note when the door withheld the context or found it too large. */
  note: string | null
}

export const EMPTY_IDE_CONTEXT: IdeContextState = { context: null, note: null }

const NOTES: Record<string, string> = {
  CONTEXT_WITHHELD: 'The assistant cannot see part of the editor: policy withholds it.',
  CONTEXT_TOO_LARGE: 'The assistant cannot see the editor: the context is over its size limit.',
}

export type IdeContextEvent = { type: 'context'; context: WorkspaceContext } | { type: 'refused'; code: string }

/** A new context event replaces the state. A withheld or oversized answer clears the selection text and says so. */
export function nextContextState(previous: IdeContextState, event: IdeContextEvent): IdeContextState {
  if (event.type === 'context') return { context: event.context, note: null }
  const note = NOTES[event.code]
  if (!note) return previous
  return { context: previous.context ? { ...previous.context, selection: null } : null, note }
}

function nonEmpty(text: string | undefined): string | null {
  return text === undefined || text === '' ? null : text
}

export function contributionFor(state: IdeContextState): PageContextContribution {
  const ctx = state.context
  return {
    selection: ctx?.active_file ? [{ kind: 'editor-file', id: ctx.active_file, label: ctx.active_file }] : [],
    filters: {
      workspaceId: ctx?.workspace_id ?? null,
      dirty: (ctx?.dirty.length ?? 0) > 0,
      selectionText: nonEmpty(ctx?.selection?.text),
      cursorLine: ctx?.cursor?.line ?? null,
      diagnosticsCount: ctx
        ? ctx.diagnostics_count.errors + ctx.diagnostics_count.warnings + ctx.diagnostics_count.info
        : 0,
    },
    allowedActions: IDE_ALLOWED_ACTIONS,
  }
}
