import { afterEach, describe, expect, it, vi } from 'vitest'
import { invokeIdentity } from '@/lib/arbora-api/identity'

const meta = { registry_digest: 'registry-digest', api_version: 'v1' }
const session = { authenticated: true, csrf_token: 'session-csrf' }

function stubReplies(...replies: { status: number; body: unknown }[]) {
  const fetcher = vi.fn().mockResolvedValueOnce(Response.json(session))
  for (const reply of replies) fetcher.mockResolvedValueOnce(Response.json(reply.body, { status: reply.status }))
  vi.stubGlobal('fetch', fetcher)
  return fetcher
}

afterEach(() => vi.unstubAllGlobals())

describe('identity operation adapter on shared Arbora invoke', () => {
  it('reads the browser session and sends its CSRF token through the shared transport', async () => {
    const fetcher = stubReplies({
      status: 200,
      body: { ok: true, result: { value: { users: [], next_cursor: null } }, meta },
    })
    expect((await invokeIdentity('identity.users.list')).kind).toBe('ready')
    expect(fetcher).toHaveBeenNthCalledWith(
      1,
      '/auth/session',
      expect.objectContaining({ credentials: 'same-origin' }),
    )
    expect(fetcher).toHaveBeenNthCalledWith(
      2,
      '/api/v1/ops/identity.users.list',
      expect.objectContaining({
        credentials: 'same-origin',
        headers: expect.objectContaining({ 'X-CSRF-Token': 'session-csrf' }),
      }),
    )
  })

  it('gives an administrator mutation a replayable idempotency key', async () => {
    const fetcher = stubReplies({
      status: 200,
      body: { ok: true, result: { value: { user_id: 'usr:1', status: 'disabled' } }, meta },
    })
    expect((await invokeIdentity('identity.users.disable', { user_id: 'usr:1' })).kind).toBe('ready')
    const init = fetcher.mock.calls[1]?.[1] as RequestInit
    const key = (init.headers as Record<string, string>)['Idempotency-Key']
    expect(key).toMatch(/^[0-9a-f-]{36}$/)
  })

  it('rejects malformed list results before any view can map them', async () => {
    stubReplies({ status: 200, body: { ok: true, result: { value: { users: 'bad' } }, meta } })
    expect((await invokeIdentity('identity.users.list')).kind).toBe('error')
  })

  // spec: OVERSTORY-API-R012.12
  it('reads each list under the name that arbora gives it', async () => {
    const role = { role_id: 'ops', name: 'Operations', scopes: ['node:read'], builtin: false, graph_grants: [] }
    stubReplies({ status: 200, body: { ok: true, result: { value: { roles: [role] } }, meta } })
    const reply = await invokeIdentity<{ items: { role_id: string }[] }>('identity.roles.list')
    expect(reply.kind === 'ready' && reply.result.items.map((item) => item.role_id)).toEqual(['ops'])
    stubReplies({ status: 200, body: { ok: true, result: { items: [role] }, meta } })
    expect((await invokeIdentity('identity.roles.list')).kind).toBe('error')
  })

  it('preserves missing operation and scope refusals', async () => {
    stubReplies({
      status: 404,
      body: {
        ok: false,
        error: { code: 'UNKNOWN_OP', source: 'arbora', message: 'unknown', retryable: false },
        meta,
      },
    })
    expect((await invokeIdentity('identity.users.list')).kind).toBe('unavailable')
    stubReplies({
      status: 403,
      body: {
        ok: false,
        error: { code: 'SCOPE_REQUIRED', source: 'arbora', message: 'refused', retryable: false },
        meta,
      },
    })
    expect((await invokeIdentity('identity.users.disable')).kind).toBe('forbidden')
  })

  it('returns only a validated console plan link for step-up', async () => {
    const planRef = `arbora_plan:${'a'.repeat(48)}`
    const url = `/console/confirm/${planRef}`
    stubReplies({
      status: 428,
      body: {
        ok: false,
        error: {
          code: 'STEP_UP_REQUIRED',
          source: 'arbora',
          message: 'confirm',
          retryable: false,
          details: { plan_ref: planRef, console_url: url, op: 'identity.users.disable' },
        },
        meta,
      },
    })
    expect(await invokeIdentity('identity.users.disable', { user_id: 'usr:1' })).toEqual({
      kind: 'confirmation',
      message: 'Review and confirm this action in the console.',
      url,
    })
  })
})
