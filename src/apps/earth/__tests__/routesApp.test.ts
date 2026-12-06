/**
 * @file routesApp.test.ts
 * @description The earth app's route registration (OVERSTORY-EARTH-R001):
 * one route literal, declared in the one registry beside city and markets.
 */
// spec: OVERSTORY-EARTH-R001
import { describe, expect, it } from 'vitest'

import { APP_ROUTES as EARTH_ROUTES } from '../routes'
import { APP_ROUTES } from '@/apps'

describe('earth route registration (R001)', () => {
  it('the_earth_route_is_declared_once', () => {
    expect(EARTH_ROUTES).toHaveLength(1)
    const route = EARTH_ROUTES[0]
    expect(route.id).toBe('apps.earth')
    expect(route.path).toBe('/apps/earth')
    expect(route.label).toBe('Earth')
    expect(route.section).toBe('apps')
    expect(route.capability).toBe('app:earth')
    expect(route.minRole).toBe('user')
    expect(route.mobile).toBe('adapted')
    // A plain-English blurb, mandatory.
    expect(typeof route.blurb).toBe('string')
    expect(route.blurb.length).toBeGreaterThan(10)
    expect(route.icon).toBeDefined()
    expect(route.element).toBeDefined()
    // Merged into the one registry, exactly once.
    expect(APP_ROUTES.filter((candidate) => candidate.id === 'apps.earth')).toHaveLength(1)
  })
})
