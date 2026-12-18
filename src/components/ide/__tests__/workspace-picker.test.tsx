// spec: OVERSTORY-DESIGN-R004.1.2
import { useReducer } from 'react'
import { pageReduce, type PageEvent, type PageState } from '@/lib/ide/machines'
import { refusalText } from '@/lib/ide/refusal-text'
import { screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders as render } from '@/__tests__/fixtures'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ServedReply } from '@/lib/arbora-api/served'
import type { PickedWorkspace } from '@/lib/ide/workspace-record'
import { WorkspacePicker } from '../WorkspacePicker'
import { WorkspaceStatus } from '../WorkspaceStatus'

const callServed = vi.fn<(op: string, params: Record<string, unknown>) => Promise<ServedReply<unknown>>>()
vi.mock('@/lib/arbora-api/served', () => ({
  callServed: (op: string, params: Record<string, unknown>) => callServed(op, params),
}))

const RECORD = {
  id: 'w1',
  repository: 'acme/widgets',
  branch: 'main',
  location: 'container',
  state: 'Ready',
  trust: 'Trusted',
}

beforeEach(() => {
  callServed.mockReset()
  window.sessionStorage.clear()
})
afterEach(() => {
  vi.restoreAllMocks()
})

/** Answer each operation from a table; a function answers with the call's params. */
function serve(
  table: Record<string, ServedReply<unknown> | ((params: Record<string, unknown>) => ServedReply<unknown>)>,
) {
  callServed.mockImplementation((op, params) => {
    const answer = table[op]
    if (!answer) return Promise.resolve({ kind: 'unavailable', code: 'UNAVAILABLE' })
    return Promise.resolve(typeof answer === 'function' ? answer(params) : answer)
  })
}

/** The picker under the page machine: a refusal shows in the page's words, as the page shows it. */
function PickerPage({ onOpened }: { onOpened: (workspace: PickedWorkspace | null) => void }) {
  const [state, dispatch] = useReducer((current: PageState, event: PageEvent) => pageReduce(current, event).state, {
    kind: 'Listing',
  } as PageState)
  return (
    <>
      <WorkspacePicker principal="ada" onOpened={onOpened} onEvent={dispatch} />
      {state.kind === 'Refused' && <p role="alert">{refusalText(state.code)}</p>}
    </>
  )
}

describe('the workspace picker and status line', () => {
  // spec: OVERSTORY-IDE-R001.6
  it('the_picker_shows_the_five_facts_and_each_refusal', async () => {
    // A served record shows repository, branch, location, state and trust, and the draft count comes from one call.
    const review = vi.fn()
    serve({
      'workspace.changeset.list': {
        kind: 'ready',
        result: {
          schema_version: 1,
          drafts: [
            { id: 'd1', state: 'Open', reason: 'rename helper' },
            { id: 'd2', state: 'Discarded', reason: 'old' },
          ],
        },
      },
    })
    const status = render(<WorkspaceStatus workspace={RECORD} onReview={review} />)
    const facts = screen.getByLabelText('Workspace status')
    for (const value of ['acme/widgets', 'main', 'container', 'Ready', 'Trusted'])
      expect(within(facts).getByText(value)).toBeTruthy()
    expect(await screen.findByText('1 pending drafts')).toBeTruthy()
    expect(callServed.mock.calls.filter(([op]) => op === 'workspace.changeset.list')).toHaveLength(1)
    // A draft choice dispatches the review through the caller.
    await status.user.click(screen.getByRole('button', { name: /Review rename helper/ }))
    expect(review).toHaveBeenCalledWith('d1')
    status.unmount()

    // A record with a missing field shows that field as not available.
    render(<WorkspaceStatus workspace={{ id: 'w2', repository: 'acme/widgets' }} onReview={review} />)
    expect(within(screen.getByLabelText('Workspace status')).getAllByText('not available')).toHaveLength(4)
  })

  // spec: OVERSTORY-IDE-R001.6
  it('each_refusal_shows_its_worded_state_and_no_stale_record', async () => {
    const opened: (PickedWorkspace | null)[] = []
    for (const [code, kind] of [
      ['WORKSPACE_NOT_FOUND', 'error'],
      ['WORKSPACE_FORBIDDEN', 'denied'],
      ['WORKSPACE_LOCATION_UNREACHABLE', 'unavailable'],
    ] as const) {
      window.sessionStorage.setItem('overstory.ide.workspace.ada', 'w1')
      serve({
        'workspace.list': { kind: 'ready', result: { schema_version: 1, workspaces: [RECORD] } },
        'workspace.open': { kind, code },
      })
      const view = render(<PickerPage onOpened={(w) => opened.push(w)} />)
      expect((await screen.findByRole('alert')).textContent).toMatch(new RegExp(`^${code}:`))
      // The last answer is no record at all, never a stale one.
      await waitFor(() => {
        expect(opened[opened.length - 1]).toBeNull()
      })
      view.unmount()
    }
    // An unserved list shows the unavailable text.
    serve({})
    render(<PickerPage onOpened={() => undefined} />)
    expect((await screen.findByRole('alert')).textContent).toMatch(/^UNAVAILABLE:/)
  })

  // spec: OVERSTORY-IDE-R001.6
  it('the_choice_opens_the_workspace_and_is_kept_per_principal', async () => {
    window.sessionStorage.setItem('overstory.ide.workspace.ada', 'w1')
    const opened = vi.fn()
    serve({
      'workspace.list': {
        kind: 'ready',
        result: { schema_version: 1, workspaces: [RECORD, { ...RECORD, id: 'w2', repository: 'acme/gadgets' }] },
      },
      'workspace.open': (params) => ({ kind: 'ready', result: { ...RECORD, id: String(params.workspace_id) } }),
    })
    render(<WorkspacePicker principal="ada" onOpened={opened} onEvent={() => undefined} />)
    await waitFor(() => {
      expect(opened).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'w1' }))
    })
    expect(callServed).toHaveBeenCalledWith('workspace.open', { workspace_id: 'w1' })
    // Another principal's choice is separate.
    expect(window.sessionStorage.getItem('overstory.ide.workspace.bob')).toBeNull()
  })

  // spec: OVERSTORY-DESIGN-R004.1.2
  it('the_picker_falls_back_to_memory_with_a_notice_when_storage_is_denied', async () => {
    vi.spyOn(window, 'sessionStorage', 'get').mockImplementation(() => {
      throw new DOMException('Access is denied for this document.', 'SecurityError')
    })
    serve({ 'workspace.list': { kind: 'ready', result: { schema_version: 1, workspaces: [RECORD] } } })
    render(<WorkspacePicker principal="ada" onOpened={() => undefined} onEvent={() => undefined} />)
    expect((await screen.findByRole('status')).textContent).toMatch(/choice won.t persist/)
  })

  // spec: OVERSTORY-DESIGN-R004.1.2
  it('stays_quiet_when_storage_works', async () => {
    serve({ 'workspace.list': { kind: 'ready', result: { schema_version: 1, workspaces: [RECORD] } } })
    render(<WorkspacePicker principal="ada" onOpened={() => undefined} onEvent={() => undefined} />)
    await waitFor(() => {
      expect(callServed).toHaveBeenCalled()
    })
    expect(screen.queryByRole('status')).toBeNull()
  })
})
