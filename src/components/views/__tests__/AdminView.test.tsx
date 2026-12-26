import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import AdminView from '@/components/views/AdminView'
import { renderWithProviders } from '@/__tests__/fixtures'

function reply(status: number, body: unknown): Promise<Response> {
  return Promise.resolve({
    ok: status < 400,
    status,
    json: async () => body,
    headers: new Headers({ 'content-type': 'application/json' }),
  } as Response)
}

const META = { registry_digest: 'test-digest', api_version: 'v1' }

/** A successful operation envelope, with the `meta` block the envelope schema requires. */
function okReply(result: unknown): Promise<Response> {
  return reply(200, { ok: true, result, meta: META })
}

// The typed Arbora transport reads a CSRF token from `/auth/session` before
// every operation call, so every fetcher below must answer it with a valid
// authenticated session -- a 404 or an unauthenticated session there blocks
// the operation call before it is ever attempted.
const AUTHENTICATED_SESSION = { authenticated: true, csrf_token: 'test-csrf-token' }

/** Wrap a fetcher that only needs to answer operation calls: `/auth/session`
 *  is handled here so every test does not have to repeat that branch. */
function withSession(opFetcher: (url: string) => Promise<Response>) {
  return vi.fn((url: string) => (url === '/auth/session' ? reply(200, AUTHENTICATED_SESSION) : opFetcher(url)))
}

// spec: OVERSTORY-IDENTITY-R006, OVERSTORY-IDENTITY-R002
describe('AdminView_identity_tabs', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.stubGlobal(
      'fetch',
      withSession((url) => (url.includes('/api/v1/ops/') ? reply(404, {}) : reply(200, { authenticated: false }))),
    )
  })

  it('renders the identity and engine admin destinations', () => {
    renderWithProviders(<AdminView />)
    for (const label of [
      'users',
      'groups',
      'roles',
      'idps',
      'sessions',
      'api keys',
      'audit',
      'security mode',
      'tenants',
      'backup',
    ]) {
      expect(screen.getByRole('tab', { name: label })).toBeInTheDocument()
    }
  })

  it('requires an explicit principal before listing key metadata', async () => {
    const { user } = renderWithProviders(<AdminView />)
    await user.click(screen.getByRole('tab', { name: 'api keys' }))
    expect(screen.getByText(/Enter a principal id/)).toBeInTheDocument()
    await user.type(screen.getByLabelText('API key principal id'), 'u-1')
    await user.click(screen.getByRole('button', { name: 'Load api-keys' }))
    await waitFor(() => {
      expect(screen.getByText(/not available on this server/)).toBeInTheDocument()
    })
  })

  it('requires an explicit principal before listing sessions', async () => {
    const fetcher = withSession((url) =>
      url.includes('identity.sessions.list') ? okReply({ value: { sessions: [] } }) : reply(404, {}),
    )
    vi.stubGlobal('fetch', fetcher)
    const { user } = renderWithProviders(<AdminView />)
    await user.click(screen.getByRole('tab', { name: 'sessions' }))
    expect(screen.getByText(/Enter a principal id/)).toBeInTheDocument()
    expect(fetcher.mock.calls.some(([url]) => url.includes('identity.sessions.list'))).toBe(false)
    await user.type(screen.getByLabelText('Session principal id'), 'u-1')
    await user.click(screen.getByRole('button', { name: 'Load sessions' }))
    await waitFor(() => {
      expect(fetcher.mock.calls.some(([url]) => url.includes('identity.sessions.list'))).toBe(true)
    })
  })

  it('says what signing out everywhere does and names the person, not a session', async () => {
    const fetcher = withSession((url) =>
      url.includes('identity.sessions.list')
        ? okReply({
            value: {
              sessions: [
                {
                  handle: 'opaque123456',
                  created_at_ms: 1,
                  last_seen_at_ms: 1,
                  auth_methods: ['password'],
                  revoked: false,
                },
              ],
            },
          })
        : okReply({ value: { revoked: 1 } }),
    )
    vi.stubGlobal('fetch', fetcher)
    const { user } = renderWithProviders(<AdminView />)
    await user.click(screen.getByRole('tab', { name: 'sessions' }))
    await user.type(screen.getByLabelText('Session principal id'), 'u-1')
    await user.click(screen.getByRole('button', { name: 'Load sessions' }))
    expect(await screen.findByText('opaque123456')).toBeInTheDocument()
    expect(screen.getByText('Ends every device and all running agents.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Sign out everywhere' }))
    expect(fetcher).toHaveBeenCalledWith(
      '/api/v1/ops/identity.users.force_logout',
      expect.objectContaining({ body: JSON.stringify({ user_id: 'u-1' }) }),
    )
  })

  it('requires an explicit acknowledgement and surfaces MFA step-up for mode transitions', async () => {
    const fetcher = withSession((url) =>
      url.includes('identity.mode.get')
        ? okReply({ value: { mode: 'none', epoch: 1, issuer_kid_current: 'kid-1' } })
        : reply(428, {
            ok: false,
            error: { code: 'STEP_UP_REQUIRED', source: 'arbora', message: 'step-up required', retryable: false },
            meta: META,
          }),
    )
    vi.stubGlobal('fetch', fetcher)
    const { user } = renderWithProviders(<AdminView />)
    await user.click(screen.getByRole('tab', { name: 'security mode' }))
    await waitFor(() => {
      expect(screen.getByText('none')).toBeInTheDocument()
    })
    await user.selectOptions(screen.getByLabelText('Target mode'), 'local')
    expect(screen.getByRole('button', { name: 'Request transition' })).toBeDisabled()
    await user.click(screen.getByRole('checkbox', { name: /revokes current sessions/i }))
    await user.click(screen.getByRole('button', { name: 'Request transition' }))
    await waitFor(() => {
      expect(screen.getByText('A fresh administrator MFA confirmation is required.')).toBeInTheDocument()
    })
  })
  it('lists users through the typed operation when authorized and shows a refusal when denied', async () => {
    const denied = withSession(() =>
      reply(403, {
        ok: false,
        error: { code: 'SCOPE_REQUIRED', source: 'arbora', message: 'denied', retryable: false },
        meta: META,
      }),
    )
    vi.stubGlobal('fetch', denied)
    const first = renderWithProviders(<AdminView />)
    await waitFor(() => {
      expect(screen.getByText('This operation requires an authorized administrator session.')).toBeInTheDocument()
    })
    expect(denied.mock.calls.some(([url]) => url.includes('/api/v1/ops/identity.users.list'))).toBe(true)
    first.unmount()

    const allowed = withSession((url) =>
      url.includes('identity.users.list')
        ? okReply({
            value: {
              users: [{ principal_id: 'u-9', username: 'ada', kind: 'human', status: 'active', roles: [] }],
              next_cursor: null,
            },
          })
        : reply(404, {}),
    )
    vi.stubGlobal('fetch', allowed)
    renderWithProviders(<AdminView />)
    expect(await screen.findByText(/ada/)).toBeInTheDocument()
  })

  it('previews a mapping rule through the typed operation and refuses it when denied', async () => {
    const fetcher = withSession((url) =>
      url.includes('identity.providers.mapping_dry_run')
        ? okReply({ value: { roles: ['kg:read'], groups: ['ops'], scopes: [] } })
        : reply(404, {}),
    )
    vi.stubGlobal('fetch', fetcher)
    const { user } = renderWithProviders(<AdminView />)
    await user.click(screen.getByRole('tab', { name: 'idps' }))
    await user.type(screen.getByLabelText('Identity provider id'), 'corp')
    await user.click(screen.getByRole('button', { name: 'Evaluate mapping' }))
    expect(await screen.findByText('kg:read')).toBeInTheDocument()
    expect(screen.getByText('ops')).toBeInTheDocument()
    expect(fetcher).toHaveBeenCalledWith(
      '/api/v1/ops/identity.providers.mapping_dry_run',
      expect.objectContaining({ body: JSON.stringify({ provider_id: 'corp', claims: { groups: [] } }) }),
    )

    vi.stubGlobal(
      'fetch',
      withSession(() =>
        reply(403, {
          ok: false,
          error: { code: 'SCOPE_REQUIRED', source: 'arbora', message: 'denied', retryable: false },
          meta: META,
        }),
      ),
    )
    await user.click(screen.getByRole('button', { name: 'Evaluate mapping' }))
    await waitFor(() => {
      expect(
        screen.getAllByText('This operation requires an authorized administrator session.').length,
      ).toBeGreaterThan(0)
    })
  })

  // spec: OVERSTORY-API-R012.12
  it('revokes a key by its id and names the mode it starts from', async () => {
    const fetcher = withSession((url) => {
      if (url.includes('api_keys.list'))
        return okReply({ value: { api_keys: [{ key_id: 'key-1', scopes: ['node:read'], created_at_ms: 1 }] } })
      if (url.includes('mode.get')) return okReply({ value: { mode: 'none', epoch: 4, issuer_kid_current: 'kid-1' } })
      return url.includes('mode.transition') ? okReply({ value: { mode: 'local', epoch: 5 } }) : okReply({ value: {} })
    })
    vi.stubGlobal('fetch', fetcher)
    const { user } = renderWithProviders(<AdminView />)
    await user.click(screen.getByRole('tab', { name: 'api keys' }))
    await user.type(screen.getByLabelText('API key principal id'), 'u-1')
    await user.click(screen.getByRole('button', { name: 'Load api-keys' }))
    await user.click(await screen.findByRole('button', { name: 'Revoke key-1' }))
    expect(fetcher).toHaveBeenCalledWith(
      '/api/v1/ops/identity.api_keys.revoke',
      expect.objectContaining({ body: JSON.stringify({ key_id: 'key-1' }) }),
    )
    await user.click(screen.getByRole('tab', { name: 'security mode' }))
    await user.selectOptions(screen.getByLabelText('Target mode'), 'local')
    await user.click(screen.getByRole('checkbox', { name: /revokes current sessions/i }))
    await user.click(await screen.findByRole('button', { name: 'Request transition' }))
    expect(fetcher).toHaveBeenCalledWith(
      '/api/v1/ops/identity.mode.transition_step',
      expect.objectContaining({ body: JSON.stringify({ to: 'local', expected_epoch: 4, issuer_kid: 'kid-1' }) }),
    )
  })
})
