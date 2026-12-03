/** Server data cached for one identity or auth mode never reaches the next. */
import type { QueryClient } from '@tanstack/react-query'
import { Fragment, useRef, type ReactNode } from 'react'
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

/**
 * Remount everything below on an identity or mode change, so every live stream
 * (EventSource, WebSocket, polling feed, chat stream) runs its unmount cleanup
 * and aborts before the new identity can open its own. The first resolution out
 * of the loading state is not a change.
 */
export function IdentityScopeBoundary({
  identity,
  loading,
  children,
}: {
  identity: Identity
  loading: boolean
  children: ReactNode
}) {
  const scope = identityCacheScope(identity, loading)
  const state = useRef({ scope, epoch: 0 })
  if (state.current.scope !== scope) {
    if (state.current.scope !== 'loading') state.current.epoch += 1
    state.current.scope = scope
  }
  return <Fragment key={state.current.epoch}>{children}</Fragment>
}
