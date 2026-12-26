import { describe, it, expect, beforeEach, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import UserManagementView from '@/components/views/UserManagementView'
import { renderWithProviders } from '@/__tests__/fixtures'
import type { Identity } from '@/lib/auth'

// A plain closure variable (rather than `vi.fn()`) keeps the mocked hook's
// return type concrete instead of `any` -- same pattern UserMenu.test.tsx uses.
let identityResult: { identity: Identity; loading: boolean } | null = null

vi.mock('@/lib/auth', () => ({
  useIdentity: () => {
    if (!identityResult) throw new Error('set identityResult before rendering UserManagementView in this suite')
    return identityResult
  },
}))

const ADMIN_IDENTITY: Identity = {
  userKey: 'admin-1',
  role: 'admin',
  ssoConfigured: true,
  needsSignIn: false,
  raw: {
    authenticated: true,
    subject: 'admin-1',
    username: 'alice',
    email: 'alice@example.test',
    name: 'Alice Admin',
    picture: null,
    tenant: 'homelab',
    roles: ['webui:admin', 'kg:admin'],
    webui_role: 'admin',
    expires_at: null,
  },
}

const READER_IDENTITY: Identity = {
  userKey: 'reader-1',
  role: 'reader',
  ssoConfigured: true,
  needsSignIn: false,
  raw: {
    authenticated: true,
    subject: 'reader-1',
    username: 'bob',
    email: 'bob@example.test',
    name: 'Bob Reader',
    picture: null,
    tenant: 'homelab',
    roles: ['tenant:homelab'],
    webui_role: 'reader',
    expires_at: null,
  },
}

const refusingFetch = () => vi.fn(() => Promise.resolve(Response.json({}, { status: 404 }))) as unknown as typeof fetch

describe('UserManagementView', () => {
  beforeEach(() => {
    identityResult = null
  })

  it('shows the shared loading status message (OVERSTORY-DESIGN-R006) while the identity hook is still resolving', () => {
    identityResult = { identity: READER_IDENTITY, loading: true }
    global.fetch = refusingFetch()

    renderWithProviders(<UserManagementView />)

    const selfCard = within(screen.getByTestId('user-mgmt-self'))
    expect(selfCard.getByText('Loading your identity…')).toBeInTheDocument()
    expect(selfCard.getByRole('status')).toBeInTheDocument()
  })

  it("renders the signed-in principal's own identity/roles from a real /auth/session-shaped response", async () => {
    identityResult = { identity: ADMIN_IDENTITY, loading: false }
    global.fetch = refusingFetch()

    renderWithProviders(<UserManagementView />)

    expect(screen.getByTestId('user-mgmt-self-id')).toHaveTextContent('admin-1')
    expect(screen.getByTestId('user-mgmt-self-tenant')).toHaveTextContent('homelab')
    expect(screen.getByTestId('user-mgmt-self-admin')).toHaveTextContent('Yes')
    expect(screen.getByTestId('user-mgmt-self-roles')).toHaveTextContent('admin')
    expect(screen.getByTestId('user-mgmt-self-roles')).toHaveTextContent('kg:admin')
  })
})

const meta = { registry_digest: 'digest', api_version: 'v1' }
const session = { authenticated: true, csrf_token: 'session-csrf' }
const BOB = { principal_id: 'u-2', username: 'Bob', kind: 'human', status: 'active', roles: ['reader'] }

function response(status: number, body: unknown): Promise<Response> {
  return Promise.resolve(Response.json(body, { status }))
}

describe('UserManagementView identity operations', () => {
  beforeEach(() => {
    identityResult = { identity: ADMIN_IDENTITY, loading: false }
  })

  it('distinguishes an unavailable API from an empty roster and never falls the roster back to legacy configure', async () => {
    const fetcher = vi.fn((url: string, _init?: RequestInit) =>
      url === '/auth/session' ? response(200, session) : response(404, {}),
    )
    vi.stubGlobal('fetch', fetcher)
    renderWithProviders(<UserManagementView />)
    await waitFor(() => {
      expect(screen.getByTestId('users-unavailable')).toBeInTheDocument()
    })
    expect(fetcher).toHaveBeenCalledWith(
      '/api/v1/ops/identity.users.list',
      expect.objectContaining({ method: 'POST' }),
    )
    expect(fetcher.mock.calls.every(([url]) => !url.includes('/api/graph/'))).toBe(true)
  })

  it('shows a confirmed empty user roster distinctly', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        url === '/auth/session'
          ? response(200, session)
          : response(200, { ok: true, result: { value: { users: [], next_cursor: null } }, meta }),
      ),
    )
    renderWithProviders(<UserManagementView />)
    await waitFor(() => {
      expect(screen.getByText('No users matched this search.')).toBeInTheDocument()
    })
    expect(screen.queryByTestId('users-unavailable')).not.toBeInTheDocument()
  })

  it('shows roster actions but never reports an unconfirmed mutation as successful', async () => {
    const fetcher = vi.fn((url: string) =>
      url === '/auth/session'
        ? response(200, session)
        : url.includes('identity.users.list')
          ? response(200, {
              ok: true,
              result: { value: { users: [BOB], next_cursor: null } },
              meta,
            })
          : response(403, {
              ok: false,
              error: { code: 'SCOPE_REQUIRED', source: 'arbora', message: 'denied', retryable: false },
              meta,
            }),
    )
    vi.stubGlobal('fetch', fetcher)
    const { user } = renderWithProviders(<UserManagementView />)
    await waitFor(() => {
      expect(screen.getByText('Bob')).toBeInTheDocument()
    })
    await user.click(screen.getByRole('button', { name: 'Disable' }))
    expect(fetcher).toHaveBeenCalledWith(
      '/api/v1/ops/identity.users.disable',
      expect.objectContaining({ body: JSON.stringify({ user_id: 'u-2' }) }),
    )
    expect(screen.queryByText('Identity action completed.')).not.toBeInTheDocument()
  })

  // spec: OVERSTORY-IDENTITY-R002, OVERSTORY-API-R012.12
  it('gives and takes a role with the names that arbora expects', async () => {
    const fetcher = vi.fn((url: string) =>
      url === '/auth/session'
        ? response(200, session)
        : response(200, {
            ok: true,
            result: { value: url.includes('users.list') ? { users: [BOB], next_cursor: null } : { changed: true } },
            meta,
          }),
    )
    vi.stubGlobal('fetch', fetcher)
    const { user } = renderWithProviders(<UserManagementView />)
    await user.type(await screen.findByLabelText('Role for Bob'), 'ops')
    await user.click(screen.getByRole('button', { name: 'Add role' }))
    expect(fetcher).toHaveBeenCalledWith(
      '/api/v1/ops/identity.roles.assign',
      expect.objectContaining({ body: JSON.stringify({ user_id: 'u-2', role_id: 'ops' }) }),
    )
    await user.click(await screen.findByRole('button', { name: 'Remove reader from Bob' }))
    expect(fetcher).toHaveBeenCalledWith(
      '/api/v1/ops/identity.roles.remove',
      expect.objectContaining({ body: JSON.stringify({ user_id: 'u-2', role_id: 'reader' }) }),
    )
  })
})
