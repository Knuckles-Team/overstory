/**
 * @file zoning.test.ts
 * @description Zoning paint tool (OVERSTORY-CITY-R070).
 */
// spec: OVERSTORY-CITY-R070
import { describe, expect, it } from 'vitest'
import {
  paint,
  setGhost,
  clearGhost,
  commitGhost,
  resetZone,
  makeRegistry,
  zoneCounts,
  zoneFor,
  validateZone,
  setBrush,
  setGhostForTest,
  clearZoning,
  densityFor,
  archetypeForZone,
  zoneRoleLabel,
} from '../core/zoning'
import type { ZoneType } from '../core/zoning'

describe('zoning', () => {
  it('creates an empty registry', () => {
    const reg = makeRegistry(['plot-1', 'plot-2', 'plot-3'])
    expect(reg.committed).toHaveLength(0)
    expect(reg.ghost).toBeNull()
    expect(reg.brush).toBe('residential')
  })

  it('paints a plot with the current brush', () => {
    const reg = makeRegistry(['plot-1', 'plot-2'])
    setBrush(reg, 'commercial')
    const result = paint(reg, 'plot-1')
    expect(result.type).toBe('commercial')
    expect(result.committed).toBe(true)
    expect(result.density).toBe('city-center')
    expect(zoneCounts(reg).commercial).toBe(1)
  })

  it('resolves density tiers correctly', () => {
    expect(densityFor('residential')).toBe('suburban')
    expect(densityFor('commercial')).toBe('city-center')
    expect(densityFor('industrial')).toBe('suburban')
    expect(densityFor('mixed-use')).toBe('city-center')
  })

  it('resolves archetypes correctly', () => {
    expect(archetypeForZone('residential')).toBe('building.apartment')
    expect(archetypeForZone('commercial')).toBe('building.retail')
    expect(archetypeForZone('industrial')).toBe('building.factory')
    expect(archetypeForZone('mixed-use')).toBe('building.mixed')
  })

  it('resolves zone role labels correctly', () => {
    expect(zoneRoleLabel('residential')).toBe('Housing supply')
    expect(zoneRoleLabel('commercial')).toBe('Commerce and retail')
    expect(zoneRoleLabel('industrial')).toBe('Production and logistics')
    expect(zoneRoleLabel('mixed-use')).toBe('Mixed commerce and housing')
  })

  it('supports ghost previews — preview, clear, and commit', () => {
    const reg = makeRegistry(['plot-1', 'plot-2'])
    setBrush(reg, 'industrial')

    // Ghost preview
    setGhost(reg, 'plot-1')
    expect(reg.ghost).not.toBeNull()
    expect(reg.ghost!.plotId).toBe('plot-1')
    expect(reg.ghost!.type).toBe('industrial')
    // Ghost does not count in committed
    expect(zoneCounts(reg).industrial).toBe(0)

    // Commit ghost
    const committed = commitGhost(reg)
    expect(committed).not.toBeNull()
    expect(committed!.type).toBe('industrial')
    expect(reg.ghost).toBeNull()
    expect(zoneCounts(reg).industrial).toBe(1)

    // Ghost does not change committed state
    setGhostForTest(reg, { plotId: 'plot-2', type: 'residential' as ZoneType })
    expect(zoneCounts(reg).industrial).toBe(1)
    clearGhost(reg)
    expect(reg.ghost).toBeNull()
    expect(zoneCounts(reg).industrial).toBe(1)
  })

  it('returns zone type for a zoned plot, null otherwise', () => {
    const reg = makeRegistry(['plot-1', 'plot-2'])
    setBrush(reg, 'mixed-use')
    paint(reg, 'plot-1')
    expect(zoneFor(reg, 'plot-1')).toBe('mixed-use')
    expect(zoneFor(reg, 'plot-2')).toBeNull()
  })

  it('returns ghost zone for a plot being previewed, overriding committed', () => {
    const reg = makeRegistry(['plot-1'])
    setBrush(reg, 'residential')
    paint(reg, 'plot-1') // committed: residential
    setBrush(reg, 'commercial')
    setGhost(reg, 'plot-1') // ghost: commercial, overrides committed residential
    expect(zoneFor(reg, 'plot-1')).toBe('commercial')
    expect(zoneCounts(reg).residential).toBe(1) // committed unchanged
    clearGhost(reg)
    expect(zoneFor(reg, 'plot-1')).toBe('residential') // back to committed
  })

  it('validates zone — refuses conflicting assignments', () => {
    const reg = makeRegistry(['plot-1'])
    setBrush(reg, 'commercial')
    paint(reg, 'plot-1')
    expect(validateZone(reg, 'plot-1', 'residential')).toEqual({
      ok: false,
      reason: 'Plot plot-1 is already zoned commercial',
    })
    expect(validateZone(reg, 'plot-2', 'industrial')).toEqual({ ok: true })
  })

  it('resets all zoning in a region', () => {
    const reg = makeRegistry(['plot-1', 'plot-2', 'plot-3'])
    setBrush(reg, 'commercial')
    paint(reg, 'plot-1')
    paint(reg, 'plot-2')
    setGhost(reg, 'plot-3')
    expect(reg.committed).toHaveLength(2)
    expect(reg.ghost).not.toBeNull()
    resetZone(reg)
    expect(reg.committed).toHaveLength(0)
    expect(reg.ghost).toBeNull()
    expect(zoneCounts(reg)).toEqual({
      residential: 0,
      commercial: 0,
      industrial: 0,
      'mixed-use': 0,
    })
  })

  it('clearZoning clears state for test isolation', () => {
    const reg = makeRegistry(['plot-1'])
    setBrush(reg, 'industrial')
    paint(reg, 'plot-1')
    clearZoning(reg)
    expect(reg.committed).toHaveLength(0)
    expect(reg.ghost).toBeNull()
  })

  it('counts zone types correctly across multiple assignments', () => {
    const reg = makeRegistry(['p1', 'p2', 'p3', 'p4', 'p5'])
    setBrush(reg, 'residential')
    paint(reg, 'p1')
    paint(reg, 'p2')
    setBrush(reg, 'commercial')
    paint(reg, 'p3')
    setBrush(reg, 'industrial')
    paint(reg, 'p4')
    setBrush(reg, 'mixed-use')
    paint(reg, 'p5')
    expect(zoneCounts(reg)).toEqual({
      residential: 2,
      commercial: 1,
      industrial: 1,
      'mixed-use': 1,
    })
  })

  it('painting the same plot updates the zone', () => {
    const reg = makeRegistry(['plot-1'])
    setBrush(reg, 'commercial')
    paint(reg, 'plot-1')
    expect(zoneCounts(reg).commercial).toBe(1)
    setBrush(reg, 'residential')
    paint(reg, 'plot-1')
    expect(zoneCounts(reg).residential).toBe(1)
    expect(zoneCounts(reg).commercial).toBe(0)
  })
})
