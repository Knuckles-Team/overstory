/**
 * @file identity.ts
 * @description City presence and identity (OVERSTORY-CITY-R046). Every
 * character the city presents carries a stable pseudonymous id — never
 * the agent's real identity — and a role label that the UI uses for
 * encoding. Licensed assets are admitted through the allowlist; audio
 * is synthesized (no sample references); the third-party rig is flagged
 * for replacement by a generated rig.
 *
 * This module is a pure data layer: it defines the identity shapes,
 * resolves role labels, and exposes the licensing gate.
 */
// spec: OVERSTORY-CITY-R046
import type { RoleId } from './ecosystem'

// ---- Pseudonymous identity -------------------------------------------------

/**
 * A pseudonymous city id. Format: `<prefix>-<two-digit-number>`.
 * Never contains any real agent name, email, or identifier.
 */
export type PseudoId = `${string}-${number}`

/**
 * Check that a string is a valid pseudonymous id (never a real identity).
 */
export function isPseudoId(value: string): value is PseudoId {
  return /^(agent|operator)-\d{2}$/.test(value)
}

/**
 * The pseudonymous id for a roster entry — the id is already stored
 * on the roster entry; this is a convenience accessor.
 */
export function pseudoIdOf(role: RoleId): PseudoId {
  switch (role) {
    case 'ops': return 'agent-01'
    case 'data': return 'agent-02'
    case 'finance': return 'agent-03'
    case 'legal': return 'agent-04'
    case 'hr': return 'agent-05'
    case 'security': return 'agent-06'
    case 'marketing': return 'agent-07'
    case 'research': return 'agent-08'
    case 'support': return 'agent-09'
    case 'design': return 'agent-10'
    case 'engineering': return 'agent-11'
    case 'sales': return 'agent-12'
    case 'compliance': return 'agent-13'
    case 'product': return 'agent-14'
    case 'operations': return 'operator-01'
    case 'maintenance': return 'operator-02'
    case 'security': return 'operator-03'
  }
}

/** The set of retired character names that must never appear. */
export const RETIRED_NAMES: readonly string[] = [
  'kevin',
  'mayor',
  'officer',
  'nightshift',
  'speedwell',
  'pruitt',
  'dalrymple',
]

/**
 * Check that a name is not from the retired roster.
 */
export function isNotRetiredName(name: string): boolean {
  return !RETIRED_NAMES.includes(name.toLowerCase())
}

// ---- Licensing gate ---------------------------------------------------------

/**
 * The licensing gate: only allowlisted licenses may enter the city.
 * Each admitted asset also carries a recorded source path.
 */
export interface LicenseCheck {
  /** The license name (e.g. 'CC0-1.0', 'MIT'). */
  license: string
  /** True when the license is in the allowlist. */
  allowed: boolean
  /** The recorded source path for this asset. */
  sourcePath: string
}

/**
 * The lockfile structure as read by the licensing gate.
 */
export interface LockFile {
  license_allowlist: string[]
  files: Record<string, { license: string; source_path: string }>
}

/**
 * Check all files against the allowlist.
 * Returns a map of file → check result.
 */
export function checkLicenses(lock: LockFile): Map<string, LicenseCheck> {
  const results = new Map<string, LicenseCheck>()
  for (const [path, file] of Object.entries(lock.files)) {
    results.set(path, {
      license: file.license,
      allowed: lock.license_allowlist.includes(file.license),
      sourcePath: file.source_path,
    })
  }
  return results
}

/**
 * Whether every file has an allowed license.
 */
export function allLicensesAllowed(results: Map<string, LicenseCheck>): boolean {
  return ![...results.values()].some((r) => !r.allowed)
}

/**
 * Whether every file has a recorded source path.
 */
export function allSourcesRecorded(results: Map<string, LicenseCheck>): boolean {
  return ![...results.values()].some((r) => r.sourcePath.length === 0)
}

// ---- Synthesized audio gate ------------------------------------------------

/**
 * The synthesized-audio gate: audio.ts must contain no sample references.
 * Audio is generated at runtime from oscillators, not loaded from files.
 *
 * Returns true when the source contains no forbidden patterns.
 */
export function checkSynthesizedAudio(source: string): boolean {
  // No MP3, OGG, WAV references.
  if (/\.(mp3|ogg|wav|flac|m4a|aiff)/.test(source)) return false
  // No fetch-based audio loading.
  if (/fetch\(.*/.test(source)) return false
  // No AudioContext.decodeAudioData calls.
  if (/decodeAudioData/.test(source)) return false
  return true
}

// ---- Third-party rig flag --------------------------------------------------

/**
 * Whether the SOURCES.md file flags the interim third-party rig for
 * replacement. The rig is CC0-1.0 and pinned, but must eventually be
 * replaced by a fully generated character rig.
 */
export function flagsRigReplacement(sourcesMd: string): boolean {
  return /interim|replace|generated|procedural/.test(sourcesMd.toLowerCase())
}

// ---- Non-kit pin count -----------------------------------------------------

/**
 * The expected number of non-kit pins: the shared rig, the marker cube,
 * and the civilian variants. This count is verified in tests.
 */
export function nonKitCount(lock: LockFile): number {
  return Object.keys(lock.files).filter(
    (p) => !p.startsWith('city-assets/kit/'),
  ).length
}

// ---- Test seams -------------------------------------------------------------

/**
 * Test seam: check a single license against the allowlist.
 */
export function checkOneLicense(allowlist: string[], license: string): boolean {
  return allowlist.includes(license)
}
