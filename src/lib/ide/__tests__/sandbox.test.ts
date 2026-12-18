import { createElement } from 'react'
import { screen, waitFor } from '@testing-library/react'
import { renderWithProviders as render } from '@/__tests__/fixtures'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { MountOptions } from '@knuckles-team/arbora-ide/ide'
import type { ServedReply } from '@/lib/arbora-api/served'
import { isAnonymousIdeSandboxRoute, isIdeSandbox } from '../sandbox'
import { refusalText } from '../refusal-text'

const callServed = vi.fn<(op: string, params: Record<string, unknown>) => Promise<ServedReply<unknown>>>()
vi.mock('@/lib/arbora-api/served', () => ({
  callServed: (op: string, params: Record<string, unknown>) => callServed(op, params),
}))
vi.mock('@/lib/page-context', () => ({ usePageContextPublisher: vi.fn() }))
vi.mock('@/lib/auth', () => ({ useIdentity: () => ({ identity: { userKey: 'anonymous' }, loading: false }) }))
const sandbox = vi.hoisted(() => ({ on: false }))
vi.mock('../sandbox', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../sandbox')>()),
  isIdeSandbox: () => sandbox.on,
}))
const mounted = vi.hoisted(() => ({ options: [] as MountOptions[] }))
vi.mock('@knuckles-team/arbora-ide/ide', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@knuckles-team/arbora-ide/ide')>()),
  mountIde: (_container: HTMLElement, options: MountOptions) => {
    mounted.options.push(options)
    return { open: vi.fn(), dispatch: vi.fn(), getState: vi.fn(), on: () => () => undefined, dispose: vi.fn() }
  },
}))

beforeEach(() => {
  callServed.mockReset()
  mounted.options = []
  sandbox.on = false
})

describe('the IDE sandbox', () => {
  // spec: OVERSTORY-IDE-R001.7
  it('the_sandbox_mounts_the_demo_source_and_never_invokes', async () => {
    // The flag needs exactly 1 on a loopback host in a development build.
    const { isIdeSandbox: real } = await vi.importActual<typeof import('../sandbox')>('../sandbox')
    expect(real(undefined)).toBe(false)
    expect(real('true')).toBe(false)
    expect(real('1', 'localhost')).toBe(true)
    expect(real('1', 'example.com')).toBe(false)
    expect(isAnonymousIdeSandboxRoute('workspace.ide', true)).toBe(true)
    expect(isAnonymousIdeSandboxRoute('apps.city', true)).toBe(false)
    expect(isAnonymousIdeSandboxRoute('workspace.ide', false)).toBe(false)
    expect(typeof isIdeSandbox).toBe('function')

    // With the flag the demo source mounts, every element is labelled demo, and no operation call happens.
    sandbox.on = true
    const { IdePage } = await import('@/components/ide/IdePage')
    render(createElement(IdePage))
    await waitFor(() => {
      expect(mounted.options).toHaveLength(1)
    })
    expect(callServed).not.toHaveBeenCalled()
    const { source } = mounted.options[0]
    expect(source.isDemo).toBe(true)
    expect(mounted.options[0].workspaceId).toBeUndefined()
    expect(screen.getAllByText('demo').length).toBeGreaterThan(0)
    // A terminal request shows the CAPABILITY_ABSENT text.
    await expect(source.openChannel('terminal', { workspace_id: 'demo' })).rejects.toMatchObject({
      state: { code: 'CAPABILITY_ABSENT' },
    })
    expect(refusalText('CAPABILITY_ABSENT')).toMatch(/^CAPABILITY_ABSENT: /)
    expect(callServed).not.toHaveBeenCalled()
  })

  // spec: OVERSTORY-IDE-R001.7
  it('without_the_flag_an_anonymous_visitor_shows_WORKSPACE_ANONYMOUS_REFUSED_and_mounts_nothing', async () => {
    callServed.mockResolvedValue({ kind: 'denied', code: 'WORKSPACE_ANONYMOUS_REFUSED' })
    const { IdePage } = await import('@/components/ide/IdePage')
    render(createElement(IdePage))
    expect((await screen.findByRole('alert')).textContent).toBe(refusalText('WORKSPACE_ANONYMOUS_REFUSED'))
    // A failed live read never switches to the demo source.
    expect(mounted.options).toHaveLength(0)
  })
})
