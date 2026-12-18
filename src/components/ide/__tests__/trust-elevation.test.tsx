import { screen, waitFor } from '@testing-library/react'
import { renderWithProviders as render } from '@/__tests__/fixtures'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ServedReply } from '@/lib/arbora-api/served'
import type { IdeRefusal } from '@/lib/ide/transport'
import { ElevationNotice, needsElevationNotice } from '../ElevationNotice'
import { TrustPrompt } from '../TrustPrompt'

const callServed = vi.fn<(op: string, params: Record<string, unknown>) => Promise<ServedReply<unknown>>>()
vi.mock('@/lib/arbora-api/served', () => ({
  callServed: (op: string, params: Record<string, unknown>) => callServed(op, params),
}))

const WORKSPACE = { id: 'w1', repository: 'acme/widgets', location: 'remote' }

beforeEach(() => {
  callServed.mockReset()
})

describe('trust and elevation', () => {
  // spec: OVERSTORY-IDE-R001.4
  it('trust_prompt_and_elevation_notice_use_the_approvals_flow', async () => {
    const socket = vi.fn()
    vi.stubGlobal('WebSocket', socket)

    // An untrusted workspace shows the prompt: the repository, the location and what trust allows.
    const decided = vi.fn()
    const { user, unmount } = render(<TrustPrompt workspace={WORKSPACE} onDecided={decided} />)
    expect(screen.getByRole('region', { name: 'Workspace trust' }).textContent).toMatch(
      /acme\/widgets.*remote.*terminals, tasks and port forwards/,
    )

    // The refusal text names its code and the prompt does not retry.
    callServed.mockResolvedValueOnce({ kind: 'denied', code: 'WORKSPACE_FORBIDDEN' })
    await user.click(screen.getByRole('button', { name: 'Trust this workspace' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/^WORKSPACE_FORBIDDEN:/)
    expect(callServed).toHaveBeenCalledTimes(1)
    expect(decided).not.toHaveBeenCalled()

    // A grant goes through workspace.trust.set.
    callServed.mockResolvedValueOnce({ kind: 'ready', result: {} })
    await user.click(screen.getByRole('button', { name: 'Trust this workspace' }))
    await waitFor(() => {
      expect(decided).toHaveBeenCalledWith(true)
    })
    expect(callServed).toHaveBeenLastCalledWith('workspace.trust.set', { workspace_id: 'w1', event: 'Grant' })
    // Declining a workspace that is already untrusted is the answer asked for.
    callServed.mockResolvedValueOnce({ kind: 'error', code: 'WORKSPACE_STATE_ILLEGAL' })
    await user.click(screen.getByRole('button', { name: 'Keep it untrusted' }))
    await waitFor(() => {
      expect(decided).toHaveBeenLastCalledWith(false)
    })
    unmount()

    // A pending reply shows the console link for the exact plan.
    const pending: IdeRefusal = {
      op: 'workspace.tasks.run',
      kind: 'pending',
      code: 'STEP_UP_REQUIRED',
      planRef: 'plan-abcdefgh',
      consoleUrl: '/console/confirm/plan-abcdefgh',
    }
    expect(needsElevationNotice(pending)).toBe(true)
    const notice = render(<ElevationNotice refusal={pending} />)
    expect(screen.getByRole('link', { name: 'Review and confirm the plan' }).getAttribute('href')).toBe(
      '/console/confirm/plan-abcdefgh',
    )
    expect(screen.getByRole('alert').textContent).toContain('STEP_UP_REQUIRED')
    notice.unmount()

    // A malformed plan reference shows no link; a lease refusal names the code and points at the elevation view.
    render(<ElevationNotice refusal={{ ...pending, planRef: 'bad ref', consoleUrl: '/console/confirm/bad ref' }} />)
    expect(screen.queryByRole('link')).toBeNull()
    expect(
      needsElevationNotice({
        ...pending,
        kind: 'denied',
        code: 'TERMINAL_ELEVATION_REQUIRED',
        planRef: null,
        consoleUrl: null,
      }),
    ).toBe(true)
    expect(needsElevationNotice({ ...pending, kind: 'error', code: 'FILE_CONFLICT' })).toBe(false)
    expect(needsElevationNotice(null)).toBe(false)

    // The notice and the prompt never opened a socket or started a process.
    expect(socket).not.toHaveBeenCalled()
    expect(callServed.mock.calls.map(([op]) => op)).toEqual([
      'workspace.trust.set',
      'workspace.trust.set',
      'workspace.trust.set',
    ])
    vi.unstubAllGlobals()
  })
})
