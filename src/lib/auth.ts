/**
 * @file auth.ts
 * @description Reads the signed-in principal's identity and role from the one
 * server-side identity boundary: Arbora's identity broker
 * (`arbora/identity`, which owns `/auth/*` whenever the WebUI is served by
 * Arbora) or, for a standalone WebUI, the single-client OIDC boundary
 * (`agent/overstory/oidc_session.py`).
 *
 * This is deliberately NOT a second auth path: the `webui_role` that
 * `/auth/session` reports is computed server-side (`agent/overstory/rbac.py`)
 * from the principal's verified scopes — the frontend never derives a role
 * itself, it only renders what the server decided. There is no
 * "unconfigured means full access" fallback any more: when
 * `/auth/session` does not answer, the identity is unknown, which renders as
 * the least-privilege role with a sign-in prompt. The `none` auth mode is the
 * demo posture, and it is still a real principal the server resolved (the
 * bootstrap administrator), reported with `mode: "none"` and a banner.
 */
import { useSyncExternalStore } from 'react'
import { createIdentitySession } from './identity-session'
import { isRole, type Role } from './nav-registry'

/** The deployment's auth mode, as the identity broker reports it. */
export type AuthMode = 'none' | 'local' | 'external'

/** Shape returned by `GET /auth/session` (see `oidc_session.py::_handle_session`). */
export interface AuthSession {
  authenticated: boolean
  subject?: string | null
  username?: string | null
  email?: string | null
  /** The IdP's `name` claim (display name). Optional per OIDC -- not every
   *  client scope configuration includes it. */
  name?: string | null
  /** The IdP's `picture` claim (avatar URL). Optional -- Keycloak omits it
   *  unless the account has one set. */
  picture?: string | null
  tenant?: string | null
  roles: string[]
  /** Computed server-side by `agent/overstory/rbac.py::resolve_webui_role`. */
  webui_role?: string | null
  expires_at?: number | null
  /** Arbora identity broker only: the stored auth mode (`null` while the
   *  first administrator has not been created yet). */
  mode?: AuthMode | null
  /** The banner every surface shows (only the `none` demo mode has one). */
  banner?: string | null
  /** No administrator exists yet; an operator creates the first one on the server. */
  setup_required?: boolean
  /** The session exists but still owes its second factor. */
  second_factor_required?: boolean
  /** The browser holds a session, and arbora does not let this person in: why. */
  refusal?: { code: string; message: string } | null
  /** Bound to the session cookie; sent back on every state-changing request. */
  csrf_token?: string | null
  is_bootstrap?: boolean
  mfa_enrolled?: boolean
}

/** The one thing the rest of the app needs: who, and what they may do. */
export interface Identity {
  /** Stable per-user key for namespacing per-user local state (chat history,
   *  dashboard layout, preferences). `'local'` is the placeholder key used
   *  while no principal is known. */
  userKey: string
  role: Role
  /** True when the server's identity boundary answered `/auth/session`. */
  ssoConfigured: boolean
  /** True when no principal is signed in (or the boundary could not be
   *  reached): the UI offers sign-in rather than pretending access. */
  needsSignIn: boolean
  raw: AuthSession | null
}

const DEV_USER_KEY = 'local'

/** Exported for callers outside the `useIdentity` hook that need the raw
 * session once (for example a transport module reading the caller's tenant)
 * without duplicating this same-origin cookie check. */
export async function fetchAuthSession(
  signal?: AbortSignal,
): Promise<{ session: AuthSession | null; ssoConfigured: boolean; transient?: true }> {
  try {
    const res = await fetch('/auth/session', {
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
      signal,
    })
    const contentType = res.headers.get('content-type') ?? ''
    if (res.status === 401) return { session: null, ssoConfigured: false }
    if (!res.ok || !contentType.includes('application/json')) {
      // A refusal other than 401 (5xx, a proxy page) says the boundary is
      // struggling, not that the user signed out: the caller keeps what it knew.
      return { session: null, ssoConfigured: false, transient: true }
    }
    const body = (await res.json()) as Partial<AuthSession>
    if (typeof body.authenticated !== 'boolean') {
      return { session: null, ssoConfigured: false }
    }
    return {
      session: { roles: [], ...body, authenticated: body.authenticated },
      ssoConfigured: true,
    }
  } catch {
    // Network failure or abort: also not evidence of a sign-out.
    return { session: null, ssoConfigured: false, transient: true }
  }
}

/** The identity rendered while nothing is known: least privilege, sign in. */
function unknownIdentity(session: AuthSession | null, ssoConfigured: boolean): Identity {
  return { userKey: DEV_USER_KEY, role: 'reader', ssoConfigured, needsSignIn: true, raw: session }
}

/** Pure mapping from a raw session (or its absence) to what the app renders.
 *
 * The role only ever comes from the server's `webui_role`; an unreachable
 * boundary, a signed-out browser and a session still owing its second factor
 * all render as the least-privilege role with a sign-in prompt. */
export function resolveIdentity(session: AuthSession | null, ssoConfigured: boolean): Identity {
  if (ssoConfigured && session?.mode === 'none' && !session.authenticated && !session.refusal) {
    // Explicit no-auth demo: least privilege, no principal, no sign-in prompt.
    return { userKey: DEV_USER_KEY, role: 'reader', ssoConfigured: true, needsSignIn: false, raw: session }
  }
  if (!ssoConfigured || !session?.authenticated) return unknownIdentity(session, ssoConfigured)
  const role = isRole(session.webui_role) ? session.webui_role : 'reader'
  const userKey = (session.subject ?? session.username ?? session.email ?? DEV_USER_KEY).trim() || DEV_USER_KEY
  return { userKey, role, ssoConfigured: true, needsSignIn: false, raw: session }
}

/** The document title while the install runs in the `none` demo mode. */
export function titleForMode(title: string, mode: AuthMode | null | undefined): string {
  return mode === 'none' ? `[DEMO] ${title}` : title
}

const UNRESOLVED_IDENTITY: Identity = {
  userKey: DEV_USER_KEY,
  role: 'reader',
  ssoConfigured: false,
  needsSignIn: false,
  raw: null,
}

/** Mounted consumers share one server read and bounded lifecycle revalidation. */
const identitySession = createIdentitySession(fetchAuthSession)

function identityFromSnapshot(state: ReturnType<typeof identitySession.getSnapshot>): Identity {
  return state.loading ? UNRESOLVED_IDENTITY : resolveIdentity(state.session, state.ssoConfigured)
}

export function useIdentity(): { identity: Identity; loading: boolean } {
  const state = useSyncExternalStore(identitySession.subscribe, identitySession.getSnapshot)
  const identity = identityFromSnapshot(state)
  return { identity, loading: state.loading }
}

export const DEV_IDENTITY_USER_KEY = DEV_USER_KEY
