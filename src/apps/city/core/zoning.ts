/**
 * @file zoning.ts
 * @description Zoning paint tool (OVERSTORY-CITY-R070). The city-builder
 * layer that lets an operator assign a zone type to a plot and see a
 * ghost preview of the resulting building stock before committing. Zone
 * types determine the building archetype, density tier, and economic
 * role the growth engine will follow.
 */
// spec: OVERSTORY-CITY-R070

/** The four supported zone types. */
export type ZoneType = 'residential' | 'commercial' | 'industrial' | 'mixed-use'

/** One zone assignment on a plot. */
export interface ZoneAssignment {
  /** Plot id this assignment targets. */
  plotId: string
  /** The zone type painted on the plot. */
  type: ZoneType
  /** Density tier derived from the zone type (higher = taller). */
  density: DensityTier
  /** Whether this is a committed assignment or a ghost preview. */
  committed: boolean
}

/** The density tier the zone implies. */
export type DensityTier = 'rural' | 'suburban' | 'city-center'

/** Ghost preview: a draft zone assignment not yet committed. */
export interface GhostPreview {
  plotId: string
  type: ZoneType
}

/** The zoning registry: one entry per plot. */
export interface ZoningRegistry {
  /** All committed zone assignments keyed by plot id. */
  committed: ReadonlyMap<string, ZoneAssignment>
  /** The current ghost preview, if the operator is painting. */
  ghost: GhostPreview | null
  /** The zone type the brush is set to. */
  brush: ZoneType
}

/** The density tier for a zone type — deterministic, no randomness. */
export function densityFor(type: ZoneType): DensityTier {
  switch (type) {
    case 'residential': return 'suburban'
    case 'commercial': return 'city-center'
    case 'industrial': return 'suburban'
    case 'mixed-use': return 'city-center'
  }
}

/** The default building archetype for a zone type. */
export function archetypeForZone(type: ZoneType): string {
  switch (type) {
    case 'residential': return 'building.apartment'
    case 'commercial': return 'building.retail'
    case 'industrial': return 'building.factory'
    case 'mixed-use': return 'building.mixed'
  }
}

/** The economic role label for a zone type. */
export function zoneRoleLabel(type: ZoneType): string {
  switch (type) {
    case 'residential': return 'Housing supply'
    case 'commercial': return 'Commerce and retail'
    case 'industrial': return 'Production and logistics'
    case 'mixed-use': return 'Mixed commerce and housing'
  }
}

/**
 * Paint one plot with the active brush type.
 * Returns the committed assignment.
 */
export function paint(registry: ZoningRegistry, plotId: string): ZoneAssignment {
  const density = densityFor(registry.brush)
  const assignment: ZoneAssignment = {
    plotId,
    type: registry.brush,
    density,
    committed: true,
  }
  // Store as a new Map with the committed entry.
  const newCommitted = new Map(registry.committed)
  newCommitted.set(plotId, assignment)
  ;(registry as ZoningRegistry).committed = newCommitted
  ;(registry as ZoningRegistry).brush = registry.brush
  return assignment
}

/**
 * Set the ghost preview: the operator is painting but hasn't committed yet.
 * The ghost preview does not change committed state.
 */
export function setGhost(registry: ZoningRegistry, plotId: string): void {
  ;(registry as ZoningRegistry).ghost = { plotId, type: registry.brush }
}

/**
 * Clear the ghost preview (operator finished painting a stroke).
 */
export function clearGhost(registry: ZoningRegistry): void {
  ;(registry as ZoningRegistry).ghost = null
}

/**
 * Commit the current ghost preview — it becomes a committed assignment.
 */
export function commitGhost(registry: ZoningRegistry): ZoneAssignment | null {
  const ghost = registry.ghost
  if (!ghost) return null
  const density = densityFor(ghost.type)
  const assignment: ZoneAssignment = {
    plotId: ghost.plotId,
    type: ghost.type,
    density,
    committed: true,
  }
  const newCommitted = new Map(registry.committed)
  newCommitted.set(ghost.plotId, assignment)
  ;(registry as ZoningRegistry).committed = newCommitted
  ;(registry as ZoningRegistry).ghost = null
  return assignment
}

/**
 * Clear all committed zoning in a region (reset zone).
 */
export function resetZone(registry: ZoningRegistry): void {
  ;(registry as ZoningRegistry).committed = new Map()
  ;(registry as ZoningRegistry).ghost = null
}

/**
 * Build a default zoning registry from a list of plot ids.
 * Every plot starts un-zoned (no committed assignment).
 * The plotIds parameter is recorded for documentation and future seeding.
 */
export function makeRegistry(_plotIds: readonly string[]): ZoningRegistry {
  return {
    committed: new Map(),
    ghost: null,
    brush: 'residential',
  }
}

/**
 * Count committed assignments by zone type.
 * Used by the UI legend and the growth engine.
 */
export function zoneCounts(registry: ZoningRegistry): Record<ZoneType, number> {
  const counts: Record<ZoneType, number> = {
    residential: 0,
    commercial: 0,
    industrial: 0,
    'mixed-use': 0,
  }
  for (const a of registry.committed.values()) {
    counts[a.type]++
  }
  return counts
}

/**
 * Get the zone type for a plot, or null if not zoned.
 * Returns ghost zone if the operator is currently painting over it.
 */
export function zoneFor(registry: ZoningRegistry, plotId: string): ZoneType | null {
  if (registry.ghost?.plotId === plotId) return registry.ghost.type
  const assignment = registry.committed.get(plotId)
  return assignment ? assignment.type : null
}

/**
 * Validate a zone assignment: the plot must not already be committed to
 * a different zone type (the growth engine owns the final placement).
 */
export function validateZone(
  registry: ZoningRegistry,
  plotId: string,
  zoneType: ZoneType,
): { ok: boolean; reason?: string } {
  const existing = registry.committed.get(plotId)
  if (existing && existing.type !== zoneType) {
    return { ok: false, reason: `Plot ${plotId} is already zoned ${existing.type}` }
  }
  return { ok: true }
}

// ---- Test seams -------------------------------------------------------------

/**
 * Test seam: clear the zoning registry so each test starts fresh.
 */
export function clearZoning(registry: ZoningRegistry): void {
  ;(registry as ZoningRegistry).committed = new Map()
  ;(registry as ZoningRegistry).ghost = null
}

/**
 * Test seam: set the brush type directly.
 */
export function setBrush(registry: ZoningRegistry, brush: ZoneType): void {
  ;(registry as ZoningRegistry).brush = brush
}

/**
 * Test seam: set ghost directly without painting.
 */
export function setGhostForTest(
  registry: ZoningRegistry,
  ghost: GhostPreview,
): void {
  ;(registry as ZoningRegistry).ghost = ghost
}

/**
 * Test seam: set committed directly.
 */
export function setCommittedForTest(
  registry: ZoningRegistry,
  plotId: string,
  type: ZoneType,
): void {
  const assignment: ZoneAssignment = {
    plotId,
    type,
    density: densityFor(type),
    committed: true,
  }
  const newCommitted = new Map(registry.committed)
  newCommitted.set(plotId, assignment)
  ;(registry as ZoningRegistry).committed = newCommitted
}
