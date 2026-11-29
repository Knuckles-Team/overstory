/**
 * @file route-isolation.test.tsx
 * @description Cross-origin isolation boundary tests
 * (OVERSTORY-CITYHOST-R007.3).
 *
 * When the matched route's `isolation` differs from the previous route's,
 * it calls `window.location.assign` once.
 */
// spec: OVERSTORY-CITYHOST-R007.3
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useIsolationBoundary, crossOriginIsolated } from '../route-isolation'
import type { RouteDef } from '@/lib/nav-registry'
import { Building2 } from 'lucide-react'

// Mock the global route registry.
function mockGlobalRoutes(routes: RouteDef[]) {
  ;(window as any).__overstoryRoutes = routes
}

function clearGlobalRoutes() {
  delete (window as any).__overstoryRoutes
}

describe('cross-origin isolation boundary (R007.3)', () => {
  let assignSpy: ReturnType<typeof vi.fn>

  beforeEach(() => {
    assignSpy = vi.fn()
    vi.spyOn(window, 'location', 'get').mockReturnValue({
      assign: assignSpy,
      pathname: '/chat',
      search: '',
      hash: '',
      href: 'http://localhost/chat',
      reload: vi.fn(),
      replace: vi.fn(),
    } as Location)
    vi.spyOn(window, 'addEventListener')
    vi.spyOn(window, 'removeEventListener')
    clearGlobalRoutes()
  })

  it('assigns once when navigating into an isolated route', () => {
    const cityRoute: RouteDef = {
      id: 'apps.city',
      path: '/apps/city',
      label: 'Arbora City',
      section: 'apps',
      blurb: 'City route',
      icon: Building2,
      minRole: 'user',
      mobile: 'adapted',
      element: (() => null) as unknown as RouteDef['element'],
      isolation: 'cross-origin',
    }

    mockGlobalRoutes([cityRoute])
    vi.spyOn(window, 'location', 'get').mockReturnValue({
      assign: assignSpy,
      pathname: '/apps/city',
      search: '',
      hash: '',
      href: 'http://localhost/apps/city',
      reload: vi.fn(),
      replace: vi.fn(),
    } as Location)

    renderHook(() => useIsolationBoundary())

    expect(assignSpy).toHaveBeenCalledOnce()
    expect(assignSpy).toHaveBeenCalledWith('/apps/city')
  })

  it('does not assign when isolation does not change', () => {
    const chatRoute: RouteDef = {
      id: 'chat.console',
      path: '/chat',
      label: 'Chat',
      section: 'chat',
      blurb: 'Chat route',
      icon: Building2,
      minRole: 'reader',
      mobile: 'full',
      element: (() => null) as unknown as RouteDef['element'],
    }

    const atlasRoute: RouteDef = {
      id: 'knowledge.atlas',
      path: '/atlas',
      label: 'Understory',
      section: 'knowledge',
      blurb: 'Atlas route',
      icon: Building2,
      minRole: 'reader',
      mobile: 'adapted',
      element: (() => null) as unknown as RouteDef['element'],
    }

    mockGlobalRoutes([chatRoute, atlasRoute])
    vi.spyOn(window, 'location', 'get').mockReturnValue({
      assign: assignSpy,
      pathname: '/atlas',
      search: '',
      hash: '',
      href: 'http://localhost/atlas',
      reload: vi.fn(),
      replace: vi.fn(),
    } as Location)

    renderHook(() => useIsolationBoundary())

    // No assign: both routes have no isolation field, so no boundary crossing.
    expect(assignSpy).not.toHaveBeenCalled()
  })
})

describe('crossOriginIsolated check', () => {
  it('returns false when crossOriginIsolated is not in window', () => {
    const orig = (window as any).crossOriginIsolated
    delete (window as any).crossOriginIsolated
    expect(crossOriginIsolated()).toBe(false)
    ;(window as any).crossOriginIsolated = orig
  })

  it('returns the value when present', () => {
    ;(window as any).crossOriginIsolated = true
    expect(crossOriginIsolated()).toBe(true)
    ;(window as any).crossOriginIsolated = false
    expect(crossOriginIsolated()).toBe(false)
  })
})
