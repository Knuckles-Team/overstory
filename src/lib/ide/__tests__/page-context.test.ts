import { describe, expect, it, vi } from 'vitest'
import type { WorkspaceContext } from '@knuckles-team/arbora-ide/source'
import { contributionFor, EMPTY_IDE_CONTEXT, nextContextState } from '../page-context'

const CONTEXT: WorkspaceContext = {
  schema_version: 1,
  workspace_id: 'w1',
  active_file: 'src/a.ts',
  selection: { start: 1, end: 5, text: 'const' },
  cursor: { line: 3, column: 2 },
  dirty: ['src/a.ts'],
  open_files: ['src/a.ts'],
  diagnostics_count: { errors: 1, warnings: 2, info: 0 },
  trust: 'Trusted',
  task_status: null,
  digest: 'd',
}

describe('the IDE page context', () => {
  // spec: OVERSTORY-IDE-R001.5
  it('a_context_event_updates_page_context_with_no_polling', () => {
    const timers = vi.spyOn(globalThis, 'setInterval')
    const state = nextContextState(EMPTY_IDE_CONTEXT, { type: 'context', context: CONTEXT })
    const contribution = contributionFor(state)
    // One event changes the contribution once.
    expect(contribution.selection).toEqual([{ kind: 'editor-file', id: 'src/a.ts', label: 'src/a.ts' }])
    expect(contribution.filters).toMatchObject({
      selectionText: 'const',
      cursorLine: 3,
      diagnosticsCount: 3,
      dirty: true,
    })
    expect(contribution.allowedActions?.map((a) => a.id)).toContain('ide.propose-change')
    // No interval timer exists.
    expect(timers).not.toHaveBeenCalled()
    timers.mockRestore()

    // A withheld answer clears the selection text and shows a note; the file stays named.
    const withheld = nextContextState(state, { type: 'refused', code: 'CONTEXT_WITHHELD' })
    expect(contributionFor(withheld).filters?.selectionText).toBeNull()
    expect(withheld.note).toMatch(/withholds/)
    expect(nextContextState(state, { type: 'refused', code: 'CONTEXT_TOO_LARGE' }).note).toMatch(/size limit/)
    // Another refusal changes nothing.
    expect(nextContextState(state, { type: 'refused', code: 'FILE_CONFLICT' })).toBe(state)
    // A later event clears the note.
    expect(nextContextState(withheld, { type: 'context', context: CONTEXT }).note).toBeNull()
  })
})
