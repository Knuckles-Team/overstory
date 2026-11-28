import { render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ResponsiveLimitation, findMobileAlternative } from '@/components/ResponsiveLimitation'
import { ROUTES, type RouteDef } from '@/lib/nav-registry'

function route(id: string) {
  const match = ROUTES.find((candidate) => candidate.id === id)
  if (!match) throw new Error(`missing test route ${id}`)
  return match
}

describe('ResponsiveLimitation', () => {
  // No registered route is desktop-only any more, so the mechanism is exercised with a
  // route derived from a registered one and marked unsupported.
  const unsupportedRoute = (): RouteDef => ({ ...route('workspace.ide'), mobile: 'unsupported' })

  it('provides a safe registered alternative for an unsupported route', () => {
    const candidate = unsupportedRoute()
    const alternative = findMobileAlternative(candidate)
    expect(alternative, `${candidate.id} needs a mobile alternative`).not.toBeNull()
    expect(alternative?.mobile).not.toBe('unsupported')
    expect(ROUTES).toContain(alternative)
  })

  it('blocks an unsupported route on mobile and links to the registered alternative', async () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390, writable: true })
    const unsupported = unsupportedRoute()
    render(
      <ResponsiveLimitation route={unsupported}>
        <div data-testid="desktop-route">desktop route body</div>
      </ResponsiveLimitation>,
    )

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /needs a larger screen/i })).toBeInTheDocument()
    })
    expect(screen.queryByTestId('desktop-route')).not.toBeInTheDocument()
    const alternative = findMobileAlternative(unsupported)
    expect(screen.getByRole('link', { name: `Open ${alternative?.label}` })).toHaveAttribute('href', alternative?.path)
  })

  it('keeps the route body on a desktop viewport', async () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1280, writable: true })
    render(
      <ResponsiveLimitation route={unsupportedRoute()}>
        <div data-testid="desktop-route">desktop route body</div>
      </ResponsiveLimitation>,
    )

    await waitFor(() => {
      expect(screen.getByTestId('desktop-route')).toBeInTheDocument()
    })
    expect(screen.queryByRole('heading', { name: /needs a larger screen/i })).not.toBeInTheDocument()
  })

  // spec: OVERSTORY-APPS-R049.1.15
  it('does not block the adapted workflow compatibility entry on mobile', () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390, writable: true })
    const workflows = route('control-plane.workflows')
    expect(workflows.mobile).toBe('adapted')
    render(
      <ResponsiveLimitation route={workflows}>
        <div data-testid="workflow-entry">native workflow preview entry</div>
      </ResponsiveLimitation>,
    )
    expect(screen.getByTestId('workflow-entry')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /needs a larger screen/i })).not.toBeInTheDocument()
  })
})
