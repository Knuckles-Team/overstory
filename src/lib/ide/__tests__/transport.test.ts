import { createElement } from 'react'
import { screen, waitFor } from '@testing-library/react'
import { renderWithProviders as render } from '@/__tests__/fixtures'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { MountOptions } from '@knuckles-team/arbora-ide/ide'
import type { ServedReply } from '@/lib/arbora-api/served'
import type { IdeSocket } from '../channel'
import { channelPath } from '../channel'
import { createIdeTransport, type IdeRefusal } from '../transport'

const callServed = vi.fn<(op: string, params: Record<string, unknown>) => Promise<ServedReply<unknown>>>()
vi.mock('@/lib/arbora-api/served', () => ({
  callServed: (op: string, params: Record<string, unknown>) => callServed(op, params),
}))

vi.mock('@/lib/csp-nonce', () => ({ cspNonce: () => 'nonce-abc' }))
vi.mock('@/lib/page-context', () => ({ usePageContextPublisher: vi.fn() }))
vi.mock('@/lib/auth', () => ({ useIdentity: () => ({ identity: { userKey: 'ada' }, loading: false }) }))
const editor = vi.hoisted(() => ({
  mounts: [] as { container: HTMLElement; options: MountOptions }[],
  dispose: vi.fn(),
}))
vi.mock('@knuckles-team/arbora-ide/ide', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@knuckles-team/arbora-ide/ide')>()),
  mountIde: (container: HTMLElement, options: MountOptions) => {
    editor.mounts.push({ container, options })
    return { open: vi.fn(), dispatch: vi.fn(), getState: vi.fn(), on: () => () => undefined, dispose: editor.dispose }
  },
}))

const OPEN = {
  schema_version: 1,
  channel_id: 'ticket-0001',
  session_id: 'session-1',
  kind: 'watch',
  resume_window_ms: 60000,
  max_message_bytes: 1048576,
  replay_bytes: 0,
  last_seq: 0,
}

/** A socket the test drives by hand. */
class FakeSocket implements IdeSocket {
  static all: FakeSocket[] = []
  binaryType = 'blob'
  sent: unknown[] = []
  closed = false
  private listeners: Record<string, ((event: { data: unknown }) => void)[]> = {}
  url: string
  protocols: string[]
  constructor(url: string, protocols: string[]) {
    this.url = url
    this.protocols = protocols
    FakeSocket.all.push(this)
  }
  send(data: string | Uint8Array) {
    this.sent.push(data)
  }
  close() {
    this.closed = true
  }
  addEventListener(type: string, listener: (event: { data: unknown }) => void) {
    ;(this.listeners[type] ??= []).push(listener)
  }
  fire(type: 'open' | 'close' | 'error' | 'message', event?: { data: unknown }) {
    for (const listener of this.listeners[type] ?? []) listener(event ?? { data: undefined })
  }
}
const factory = (url: string, protocols: string[]) => new FakeSocket(url, protocols)
const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

beforeEach(() => {
  callServed.mockReset()
  FakeSocket.all = []
  editor.mounts = []
  editor.dispose.mockReset()
})

describe('the IDE transport', () => {
  // spec: OVERSTORY-IDE-R001.1
  it('the_transport_invokes_only_listed_operations_and_maps_every_served_state', async () => {
    const refusals: IdeRefusal[] = []
    const transport = createIdeTransport({ socketFactory: factory, onRefusal: (r) => refusals.push(r) })

    // An unlisted operation rejects OP_NOT_ALLOWED and calls nothing.
    await expect(transport.invoke('fleet.status', {})).rejects.toMatchObject({
      code: 'REFUSED',
      detail: { code: 'OP_NOT_ALLOWED' },
    })
    await expect(transport.invoke('workspace.nope', {})).rejects.toMatchObject({ detail: { code: 'OP_NOT_ALLOWED' } })
    expect(callServed).not.toHaveBeenCalled()

    // Each ServedReply kind maps to one source result.
    callServed.mockResolvedValueOnce({ kind: 'ready', result: { workspaces: [] } })
    await expect(transport.invoke('workspace.list', {})).resolves.toEqual({ workspaces: [] })
    expect(callServed).toHaveBeenCalledWith('workspace.list', {})

    callServed.mockResolvedValueOnce({ kind: 'unavailable', code: 'UNAVAILABLE' })
    await expect(transport.invoke('workspace.list', {})).rejects.toMatchObject({
      code: 'UNAVAILABLE',
      detail: { code: 'UNAVAILABLE' },
    })
    callServed.mockResolvedValueOnce({ kind: 'denied', code: 'WORKSPACE_FORBIDDEN' })
    await expect(transport.invoke('workspace.get', { workspace_id: 'w' })).rejects.toMatchObject({
      code: 'REFUSED',
      detail: { code: 'WORKSPACE_FORBIDDEN' },
    })
    callServed.mockResolvedValueOnce({ kind: 'error', code: 'FILE_CONFLICT' })
    await expect(transport.invoke('workspace.files.write', {})).rejects.toMatchObject({
      detail: { code: 'FILE_CONFLICT' },
    })
    callServed.mockResolvedValueOnce({
      kind: 'pending',
      code: 'STEP_UP_REQUIRED',
      planRef: 'plan-abcdefgh',
      consoleUrl: '/console/confirm/plan-abcdefgh',
      summary: null,
      expiresAt: null,
    })
    await expect(transport.invoke('workspace.tasks.run', {})).rejects.toMatchObject({
      detail: { code: 'STEP_UP_REQUIRED' },
    })
    // The page learns the plan, so it can link the exact confirmation and never start a process itself.
    expect(refusals.map((r) => r.kind)).toEqual(['unavailable', 'denied', 'error', 'pending'])
    expect(refusals[3]).toMatchObject({ planRef: 'plan-abcdefgh', consoleUrl: '/console/confirm/plan-abcdefgh' })
  })

  // spec: OVERSTORY-IDE-R001.1
  it('a_plan_operation_first_call_resolves_the_preview_and_the_confirmed_call_executes', async () => {
    const transport = createIdeTransport({ socketFactory: factory })
    const pending = {
      kind: 'pending' as const,
      code: 'CONFIRMATION_REQUIRED',
      planRef: 'plan-abcdefgh',
      consoleUrl: '/console/confirm/plan-abcdefgh',
      summary: 'Delete src/a.ts',
      expiresAt: '2030-01-01T00:00:00Z',
    }
    callServed.mockResolvedValueOnce(pending)
    await expect(
      transport.invoke('workspace.files.delete', { workspace_id: 'w1', path: 'src/a.ts' }),
    ).resolves.toEqual({
      plan_ref: 'plan-abcdefgh',
      summary: 'Delete src/a.ts',
      expires_at: '2030-01-01T00:00:00Z',
    })
    // A confirmed call that is still pending is a refusal, and so is a preview missing its summary.
    callServed.mockResolvedValueOnce(pending)
    await expect(
      transport.invoke('workspace.files.delete', { workspace_id: 'w1', path: 'src/a.ts', execute: true }),
    ).rejects.toMatchObject({ code: 'REFUSED', detail: { code: 'CONFIRMATION_REQUIRED' } })
    callServed.mockResolvedValueOnce({ ...pending, summary: null })
    await expect(transport.invoke('workspace.files.delete', { workspace_id: 'w1' })).rejects.toMatchObject({
      detail: { code: 'CONFIRMATION_REQUIRED' },
    })
  })

  // spec: OVERSTORY-IDE-R001.1
  it('the_channel_open_calls_workspace_channel_open_first_and_the_ticket_is_only_a_subprotocol', async () => {
    const transport = createIdeTransport({ socketFactory: factory })

    // An unlisted channel kind rejects CHANNEL_KIND_UNKNOWN and admits nothing.
    await expect(transport.openChannel('pty' as never, { workspace_id: 'w1' })).rejects.toMatchObject({
      detail: { code: 'CHANNEL_KIND_UNKNOWN' },
    })
    expect(callServed).not.toHaveBeenCalled()

    callServed.mockResolvedValueOnce({ kind: 'ready', result: OPEN })
    const pending = transport.openChannel('watch', { workspace_id: 'w 1' })
    await flush()
    expect(callServed).toHaveBeenCalledWith('workspace.channel.open', { workspace_id: 'w 1', kind: 'watch' })
    const socket = FakeSocket.all[0]
    // The ticket is the subprotocol, never part of the URL.
    expect(socket.protocols).toEqual(['arbora.channel.ticket-0001'])
    expect(socket.url).toBe('/api/v1/workspaces/w%201/channel/watch')
    expect(socket.url).not.toContain('ticket-0001')
    // A terminal id rides on the upgrade URL for the relay to forward.
    expect(channelPath('w 1', 'terminal', 't-1')).toBe('/api/v1/workspaces/w%201/channel/terminal?terminal_id=t-1')
    socket.fire('open')
    const handle = await pending

    // A frame is one JSON text message with its own sequence; heartbeats and malformed messages are dropped.
    const frames: { seq: number; data: unknown }[] = []
    handle.onFrame((f) => frames.push(f))
    socket.fire('message', { data: JSON.stringify({ seq: 1, payload: 'a' }) })
    socket.fire('message', { data: JSON.stringify({ heartbeat: true }) })
    socket.fire('message', { data: 'not json' })
    socket.fire('message', { data: JSON.stringify({ seq: 'x', payload: 'a' }) })
    socket.fire('message', { data: new ArrayBuffer(2) })
    socket.fire('message', { data: JSON.stringify({ seq: 2, payload: { type: 'change', path: 'a.ts' } }) })
    expect(frames).toEqual([
      { seq: 1, data: 'a' },
      { seq: 2, data: '{"type":"change","path":"a.ts"}' },
    ])
    handle.send('ping')
    expect(socket.sent).toEqual(['ping'])

    // A drop is reported, and a resume asks for a new ticket with the session and the last sequence.
    const dropped = vi.fn()
    handle.onDrop(dropped)
    socket.fire('close')
    expect(dropped).toHaveBeenCalledOnce()
    callServed.mockResolvedValueOnce({ kind: 'ready', result: { ...OPEN, channel_id: 'ticket-0002' } })
    const reopening = handle.reopen(3)
    await flush()
    expect(callServed).toHaveBeenLastCalledWith('workspace.channel.open', {
      workspace_id: 'w 1',
      kind: 'watch',
      session_id: 'session-1',
      last_seq: 2,
    })
    expect(FakeSocket.all[1].protocols).toEqual(['arbora.channel.ticket-0002'])
    FakeSocket.all[1].fire('open')
    await reopening
    const replayed: number[] = []
    handle.onFrame((f) => replayed.push(f.seq))
    FakeSocket.all[1].fire('message', { data: JSON.stringify({ seq: 3, payload: 'x' }) })
    expect(replayed).toEqual([3])
  })

  // spec: OVERSTORY-IDE-R001.1
  it('a_reused_ticket_shows_CHANNEL_STATE_ILLEGAL_and_a_refused_admission_opens_no_socket', async () => {
    const transport = createIdeTransport({ socketFactory: factory })
    callServed.mockResolvedValueOnce({ kind: 'ready', result: OPEN })
    const pending = transport.openChannel('watch', { workspace_id: 'w1' })
    await flush()
    // The upgrade is refused before it opens: the one answer for a used, expired or mismatched ticket.
    FakeSocket.all[0].fire('close')
    await expect(pending).rejects.toMatchObject({ code: 'REFUSED', detail: { code: 'CHANNEL_STATE_ILLEGAL' } })

    callServed.mockResolvedValueOnce({ kind: 'denied', code: 'TERMINAL_ELEVATION_REQUIRED' })
    await expect(transport.openChannel('terminal', { workspace_id: 'w1' })).rejects.toMatchObject({
      detail: { code: 'TERMINAL_ELEVATION_REQUIRED' },
    })
    // No terminal socket was opened for the refused admission.
    expect(FakeSocket.all).toHaveLength(1)
  })

  // spec: OVERSTORY-IDE-R001.1
  it('the_mount_builds_the_source_once_over_the_transport_and_disposes_the_handle_once', async () => {
    const record = {
      schema_version: 1,
      id: 'w1',
      repository: 'acme/widgets',
      branch: 'main',
      location: 'local',
      state: 'Ready',
      trust: 'Trusted',
    }
    callServed.mockImplementation((op) => {
      if (op === 'workspace.list') return Promise.resolve({ kind: 'ready', result: { workspaces: [record] } })
      if (op === 'workspace.open') return Promise.resolve({ kind: 'ready', result: record })
      if (op === 'workspace.capabilities.get') return Promise.resolve({ kind: 'unavailable', code: 'UNAVAILABLE' })
      return Promise.resolve({ kind: 'ready', result: { schema_version: 1, drafts: [] } })
    })
    window.sessionStorage.setItem('overstory.ide.workspace.ada', 'w1')
    const { IdePage } = await import('@/components/ide/IdePage')
    const view = render(createElement(IdePage))
    await waitFor(() => {
      expect(editor.mounts).toHaveLength(1)
    })
    const { options, container } = editor.mounts[0]
    expect(container.dataset.testid).toBe('ide-container')
    expect(options.workspaceId).toBe('w1')
    expect(options.layout).toBe('auto')
    expect(options.platform?.kind).toBe('web')
    expect(options.platform?.allowedOrigins).toBeUndefined()
    expect(options.shell?.capabilities.keyRow).toBe(false)
    expect(options.source.isDemo).toBe(false)
    // The page hands its style nonce to the editor, which the strict style policy needs.
    expect(options.cspNonce).toBe('nonce-abc')
    // Leaving the page disposes the handle once.
    expect(editor.dispose).not.toHaveBeenCalled()
    view.unmount()
    expect(editor.dispose).toHaveBeenCalledTimes(1)
  })

  // spec: OVERSTORY-IDE-R001.3
  it('a_denied_capabilities_read_mounts_no_editor_and_shows_its_refusal', async () => {
    const record = {
      id: 'w1',
      repository: 'acme/widgets',
      branch: 'main',
      location: 'local',
      state: 'Ready',
      trust: 'Trusted',
    }
    callServed.mockImplementation((op) => {
      if (op === 'workspace.list') return Promise.resolve({ kind: 'ready', result: { workspaces: [record] } })
      if (op === 'workspace.open') return Promise.resolve({ kind: 'ready', result: record })
      if (op === 'workspace.capabilities.get') return Promise.resolve({ kind: 'denied', code: 'WORKSPACE_FORBIDDEN' })
      return Promise.resolve({ kind: 'ready', result: { schema_version: 1, drafts: [] } })
    })
    window.sessionStorage.setItem('overstory.ide.workspace.ada', 'w1')
    const { IdePage } = await import('@/components/ide/IdePage')
    render(createElement(IdePage))
    expect((await screen.findAllByRole('alert')).some((el) => el.textContent.startsWith('WORKSPACE_FORBIDDEN:'))).toBe(
      true,
    )
    expect(editor.mounts).toHaveLength(0)
  })

  // spec: OVERSTORY-IDE-R001.4
  it('declining_trust_sends_nothing_and_a_grant_sends_one_request_and_trusts_the_page', async () => {
    const record = {
      id: 'w1',
      repository: 'acme/widgets',
      branch: 'main',
      location: 'local',
      state: 'Ready',
      trust: 'Untrusted',
    }
    callServed.mockImplementation((op) => {
      if (op === 'workspace.list') return Promise.resolve({ kind: 'ready', result: { workspaces: [record] } })
      if (op === 'workspace.open') return Promise.resolve({ kind: 'ready', result: record })
      if (op === 'workspace.capabilities.get') return Promise.resolve({ kind: 'unavailable', code: 'UNAVAILABLE' })
      return Promise.resolve({ kind: 'ready', result: { schema_version: 1, drafts: [] } })
    })
    window.sessionStorage.setItem('overstory.ide.workspace.ada', 'w1')
    const { IdePage } = await import('@/components/ide/IdePage')
    const view = render(createElement(IdePage))
    const trustCalls = () => callServed.mock.calls.filter(([op]) => op === 'workspace.trust.set')
    await screen.findByRole('region', { name: 'Workspace trust' })
    await view.user.click(screen.getByRole('button', { name: 'Keep it untrusted' }))
    expect(await screen.findByText(/Kept untrusted/)).toBeTruthy()
    expect(trustCalls()).toHaveLength(0)
    await view.user.click(screen.getByRole('button', { name: 'Trust this workspace' }))
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: 'Workspace trust' })).toBeNull()
    })
    expect(trustCalls()).toEqual([['workspace.trust.set', { workspace_id: 'w1', event: 'Grant' }]])
  })
})
