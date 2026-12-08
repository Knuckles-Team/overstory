/**
 * @file surface.test.ts
 * @description The earth AppSurface and its wiring (OVERSTORY-EARTH-R001):
 * the surface satisfies the app contract and is registered once.
 */
// spec: OVERSTORY-EARTH-R001
import { describe, expect, it } from 'vitest'

import { earthSurface } from '../surface'
import { APP_ROUTES } from '../routes'
import { APP_SURFACES } from '@/apps/surfaces'
import { surfaceProblems } from '@/lib/apps/contract'

describe('earth surface (R001)', () => {
  it('the_earth_surface_satisfies_the_contract', () => {
    expect(surfaceProblems(earthSurface)).toEqual([])
    expect(earthSurface.id).toBe('earth')
    expect(earthSurface.capability).toBe('app:earth')
    expect(earthSurface.webmcpPageIds).toEqual(['apps.earth'])
    expect(earthSurface.atlasRenderers).toEqual([])
    expect(earthSurface.routes).toEqual(APP_ROUTES)
    expect(earthSurface.client).toBe('src/apps/earth/transport.ts')
    // Registered once, beside the city and markets surfaces.
    expect(APP_SURFACES.filter((surface) => surface.id === 'earth')).toHaveLength(1)
  })
})
