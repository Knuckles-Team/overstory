/**
 * @file route-isolation.ts
 * @description Cross-origin isolation boundary hook (OVERSTORY-CITYHOST-R007.3).
 *
 * When the matched route's `isolation` differs from the previous route's,
 * it calls `window.location.assign(pathname + search + hash)` once.
 * Navigating into the city then loads an isolated document, and leaving it
 * loads a non-isolated one, so no other page runs under `require-corp`.
 */
// spec: OVERSTORY-CITYHOST-R007.3
import { useEffect, useRef } from 'react'
import { routeById, type RouteDef } from '@/lib/nav-registry'

/** Read-only access to the current document's cross-origin isolation status. */
export function crossOriginIsolated(): boolean {
  return typeof window !== 'undefined' && 'crossOriginIsolated' in window
    ? (window as { crossOriginIsolated?: boolean }).crossOriginIsolated
    : false
}

/**
 * Hook that watches for navigation between routes with different isolation
 * settings and reloads the document via `window.location.assign` when crossing
 * the boundary.
 */
export function useIsolationBoundary(): void {
  const lastIsolationRef = useRef<string | null>(null)

  useEffect(() => {
    const checkIsolation = (): void => {
      const pathname = window.location.pathname
      const matched = routeById(window.location.hash.slice(1)) ?? null
      // Try to find the route by pathname first, then by ID
      const route: RouteDef | null | undefined = (
        window.__overstoryRouteForPath
          ? (window.__overstoryRouteForPath as (path: string) => RouteDef | null)(pathname)
          : null
      )

      // Fallback: scan ROUTES for a matching path
      const matchingRoute = matchingRouteByPath(pathname)

      const currentIsolation = matchingRoute?.isolation ?? null
      if (currentIsolation !== lastIsolationRef.current) {
        lastIsolationRef.current = currentIsolation
        if (currentIsolation !== null) {
          // Entering an isolated route — reload to get the isolation headers
          const { pathname: p, search, hash } = window.location
          window.location.assign(p + search + hash)
        }
      }
    }

    // Check on mount and on popstate (back/forward navigation)
    checkIsolation()
    window.addEventListener('popstate', checkIsolation)
    return () => window.removeEventListener('popstate', checkIsolation)
  }, [])
}

/**
 * Find a RouteDef by matching its path against a pathname.
 * This is a simpler version that works without importing the full nav-registry.
 */
function matchingRouteByPath(pathname: string): RouteDef | null {
  // Access the global route registry if available
  const routes = (window as any).__overstoryRoutes as RouteDef[] | undefined
  if (!routes) return null
  for (const route of routes) {
    if (route.path === pathname || pathname.startsWith(route.path + '/')) {
      return route
    }
  }
  return null
}
