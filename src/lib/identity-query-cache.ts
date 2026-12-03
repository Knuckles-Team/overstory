/** Server data cached for one identity or auth mode never reaches the next. */
import type { QueryClient } from '@tanstack/react-query'
import { useRef } from 'react'
import type { Identity } from './auth'

/** The part of an identity that scopes cached server data: who, which mode, and whether signed in. */
export function identityCacheScope(identity: Identity, loading: boolean): string {
  if (loading) return 'loading'
  return JSON.stringify([
    identity.needsSignIn ? null : identity.userKey,
    identity.raw?.mode ?? null,
    identity.needsSignIn,
  ])
}

/**
 * Clear the query cache when the identity scope changes.
 *
 * Runs during render, so it precedes every child effect and therefore every
 * request made as the new identity. In-flight requests are cancelled first so
 * an old response cannot repopulate the cleared cache. No query cache is
 * persisted to browser storage, so there is nothing else to retire.
 */
export function useIdentityScopedQueryCache(client: QueryClient, identity: Identity, loading: boolean): void {
  const scope = identityCacheScope(identity, loading)
  const previous = useRef(scope)
  if (previous.current === scope) return
  previous.current = scope
  void client.cancelQueries()
  client.clear()
}
