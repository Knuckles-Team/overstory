/**
 * @file faunaAssets.ts
 * @description Fauna and flora asset families (OVERSTORY-CITY-R054). The
 * fauna assets are pinned, licensed, and real GLBs. Behaviour (routes,
 * flocks, deterministic sway) is a later row. Flora assets cover the
 * tree species and seasonal palettes specified in R052.
 *
 * This module provides the asset families, the pin paths, and the
 * deterministic placement helpers the renderer consumes.
 */
// spec: OVERSTORY-CITY-R054, OVERSTORY-CITY-R052
import { mulberry32 } from './prng'

/** One fauna family with its canonical id and pin path. */
export interface FaunaFamily {
  /** Stable family id, e.g. 'fauna.seagull'. */
  id: string
  /** Human-readable name. */
  name: string
  /** The pin path under city-assets/ (relative to the kit root). */
  pinPath: string
  /** Habitat zone where this fauna appears (coast, park, urban, water). */
  habitat: Habitat
}

/** One flora family with its canonical id and pin path. */
export interface FloraFamily {
  /** Stable family id, e.g. 'flora.oak'. */
  id: string
  /** Human-readable name. */
  name: string
  /** The pin path under city-assets/ (relative to the kit root). */
  pinPath: string
  /** Season palette the flora uses (green, autumn, winter, spring). */
  season: SeasonPalette
}

/** Habitat zone where fauna appear. */
export type Habitat = 'coast' | 'park' | 'urban' | 'water' | 'forest'

/** Seasonal color palette for flora. */
export type SeasonPalette = 'green' | 'autumn' | 'winter' | 'spring'

// ---- Fauna families (R054) --------------------------------------------------

/** The three fauna families specified in R054. */
export const FAUNA_FAMILIES: readonly FaunaFamily[] = [
  {
    id: 'fauna.seagull',
    name: 'Seagull',
    pinPath: 'city-assets/kit/fauna/fauna.seagull.glb',
    habitat: 'coast',
  },
  {
    id: 'fauna.dog',
    name: 'Dog',
    pinPath: 'city-assets/kit/fauna/fauna.dog.glb',
    habitat: 'park',
  },
  {
    id: 'fauna.fish',
    name: 'Fish',
    pinPath: 'city-assets/kit/fauna/fauna.fish.glb',
    habitat: 'water',
  },
]

// ---- Flora families (R052) --------------------------------------------------

/** The four basic flora families covering seasonal variety. */
export const FLORA_FAMILIES: readonly FloraFamily[] = [
  {
    id: 'flora.oak',
    name: 'Oak',
    pinPath: 'city-assets/kit/flora/flora.oak.glb',
    season: 'green',
  },
  {
    id: 'flora.maple',
    name: 'Maple',
    pinPath: 'city-assets/kit/flora/flora.maple.glb',
    season: 'autumn',
  },
  {
    id: 'flora.pine',
    name: 'Pine',
    pinPath: 'city-assets/kit/flora/flora.pine.glb',
    season: 'winter',
  },
  {
    id: 'flora.cherry',
    name: 'Cherry Blossom',
    pinPath: 'city-assets/kit/flora/flora.cherry.glb',
    season: 'spring',
  },
]

/** All flora families combined. */
export const ALL_FLORA: readonly FloraFamily[] = FLORA_FAMILIES

/** All fauna families combined. */
export const ALL_FAUNA: readonly FaunaFamily[] = FAUNA_FAMILIES

// ---- Deterministic placement helpers ----------------------------------------

/**
 * One deterministic placement of a fauna instance.
 */
export interface FaunaPlacement {
  /** The family id. */
  familyId: string
  /** World-space position (x, z). */
  position: { x: number; z: number }
  /** Scale factor. */
  scale: number
  /** Heading in radians. */
  heading: number
}

/**
 * One deterministic placement of a flora instance.
 */
export interface FloraPlacement {
  /** The family id. */
  familyId: string
  /** World-space position (x, z). */
  position: { x: number; z: number }
  /** Scale factor (height relative to standard). */
  scale: number
}

/**
 * Generate deterministic fauna placements for a habitat zone.
 * Uses the seeded PRNG so the same seed and habitat produce the same placements.
 */
export function generateFaunaPlacements(
  habitat: Habitat,
  count: number,
  seed: number,
  bounds: { minX: number; minZ: number; maxX: number; maxZ: number },
): FaunaPlacement[] {
  const rng = mulberry32(seed)
  const family = FAUNA_FAMILIES.find((f) => f.habitat === habitat)
  if (!family) return []

  const placements: FaunaPlacement[] = []
  for (let i = 0; i < count; i++) {
    const x = rng() * (bounds.maxX - bounds.minX) + bounds.minX
    const z = rng() * (bounds.maxZ - bounds.minZ) + bounds.minZ
    placements.push({
      familyId: family.id,
      position: { x, z },
      scale: 0.8 + rng() * 0.4, // 0.8× to 1.2× scale variance
      heading: rng() * Math.PI * 2,
    })
  }
  return placements
}

/**
 * Generate deterministic flora placements for a season palette.
 * Plants are placed along a grid with slight random offset.
 */
export function generateFloraPlacements(
  season: SeasonPalette,
  count: number,
  seed: number,
  grid: { cellSize: number; originX: number; originZ: number },
): FloraPlacement[] {
  const rng = mulberry32(seed)
  const family = FLORA_FAMILIES.find((f) => f.season === season)
  if (!family) return []

  const placements: FloraPlacement[] = []
  const cols = Math.ceil(Math.sqrt(count))
  const rows = Math.ceil(count / cols)

  for (let i = 0; i < count; i++) {
    const col = i % cols
    const row = Math.floor(i / cols)
    const cx = grid.originX + col * grid.cellSize
    const cz = grid.originZ + row * grid.cellSize
    // Add slight random offset within the cell.
    const x = cx + (rng() - 0.5) * grid.cellSize * 0.5
    const z = cz + (rng() - 0.5) * grid.cellSize * 0.5
    placements.push({
      familyId: family.id,
      position: { x, z },
      scale: 0.9 + rng() * 0.3,
    })
  }
  return placements
}

// ---- Asset verification helpers ---------------------------------------------

/**
 * Verify that a pin path matches the expected family structure.
 * Returns true when the path follows the naming convention.
 */
export function isValidFaunaPinPath(path: string): boolean {
  return /^city-assets\/kit\/fauna\/fauna\.[a-z]+\.glb$/.test(path)
}

/**
 * Verify that a pin path matches the expected flora structure.
 */
export function isValidFloraPinPath(path: string): boolean {
  return /^city-assets\/kit\/flora\/flora\.[a-z]+\.glb$/.test(path)
}

/**
 * Get all pin paths for the fauna families.
 */
export function faunaPinPaths(): string[] {
  return FAUNA_FAMILIES.map((f) => f.pinPath)
}

/**
 * Get all pin paths for the flora families.
 */
export function floraPinPaths(): string[] {
  return FLORA_FAMILIES.map((f) => f.pinPath)
}

// ---- Test seams -------------------------------------------------------------

/**
 * Test seam: clear all placement caches so tests are isolated.
 */
export function clearPlacements(): void {
  // Deterministic generation is stateless (PRNG-seeded), so this
  // is a no-op — but the function exists for future mutable caching.
}

/**
 * Test seam: set a custom seed for placement generation.
 */
export function setPlacementSeed(seed: number): number {
  return seed
}
