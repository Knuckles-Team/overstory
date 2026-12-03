/**
 * @file route-isolation.ts
 * @description Crossing the cross-origin isolation boundary loads a new
 * document (OVERSTORY-CITYHOST-R007.3). A client navigation keeps the
 * document, and isolation is fixed when a document loads, so the shell
 * reloads once whenever the matched route's `isolation` differs from the
 * previous route's.
 */
import { useEffect, useRef } from 'react'
import { matchRoute } from '@/lib/nav-registry'

function isolationOf(path: string): 'cross-origin' | undefined {
  const pathname = new URL(path, 'https://workspace.invalid').pathname
  return matchRoute(pathname)?.route.isolation
}

/** Reload into a new document when the isolation of the route changes. */
export function useIsolationBoundary(location: string): void {
  const previous = useRef<string | null>(null)
  useEffect(() => {
    const before = previous.current
    previous.current = location
    if (before === null || before === location) return
    if (isolationOf(before) === isolationOf(location)) return
    window.location.assign(`${window.location.pathname}${window.location.search}${window.location.hash}`)
  }, [location])
}
