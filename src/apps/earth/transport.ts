/**
 * @file transport.ts
 * @description The earth app's one door to Arbora (OVERSTORY-EARTH-R002):
 * the six served `world.*` operations through the shared invoke client. The
 * envelope schemas mirror `arbora/api/ops/world.py` field for field — the
 * same contract `CITY-EARTH-R001.2` validates in arbora-city (locked D1:
 * one envelope serves every renderer). The reply is the honest union of
 * `src/lib/arbora-api/ontology.ts`: a served envelope, the served refusal's
 * own code and reason, or a typed failure with no URL, token or tenant
 * detail reflected.
 */
// spec: OVERSTORY-EARTH-R002
import { z } from 'zod'
import { ApiShapeError } from '@/lib/api-validation'
import { ArboraApiError, invoke } from '@/lib/arbora-api/invoke'

/** The six served operations: the planet's door (ARBORA-WORLD-R001..R007). */
export const WORLD_OPS = {
  bbox: 'world.bbox',
  nearby: 'world.nearby',
  track: 'world.track',
  timeline: 'world.timeline',
  layers: 'world.layers.rollup',
  resolve: 'world.entity.resolve',
} as const

/** One served fact: honest (`estimateKind` always a string), timed when timed. */
export const earthItemSchema = z.object({
  id: z.string(),
  class: z.string(),
  name: z.string().nullable().optional(),
  geoLatitude: z.number().nullable().optional(),
  geoLongitude: z.number().nullable().optional(),
  observedAt: z.string().nullable().optional(),
  estimateKind: z.string(),
  source: z.string().nullable().optional(),
  distance_km: z.number().nullable().optional(),
  fixSequence: z.number().nullable().optional(),
})

/** `world.bbox` (ARBORA-WORLD-R002). */
export const bboxEnvelopeSchema = z.object({
  version: z.literal(1),
  bbox: z.object({
    west: z.number(),
    south: z.number(),
    east: z.number(),
    north: z.number(),
  }),
  labels: z.array(z.string()),
  items: z.array(earthItemSchema),
  total: z.number(),
  truncated: z.boolean(),
})

/** `world.nearby` (ARBORA-WORLD-R003). */
export const nearbyEnvelopeSchema = z.object({
  version: z.literal(1),
  center: z.object({ latitude: z.number(), longitude: z.number() }),
  radius_km: z.number(),
  items: z.array(earthItemSchema),
  total: z.number(),
  truncated: z.boolean(),
})

/** `world.track` (ARBORA-WORLD-R004). */
export const trackEnvelopeSchema = z.object({
  version: z.literal(1),
  asset: z.string(),
  fixes: z.array(earthItemSchema),
  count: z.number(),
  first_seen: z.string().nullable(),
  last_seen: z.string().nullable(),
})

/** `world.timeline` (ARBORA-WORLD-R005). */
export const timelineEnvelopeSchema = z.object({
  version: z.literal(1),
  window: z.object({ start: z.string(), end: z.string() }),
  items: z.array(earthItemSchema),
  total: z.number(),
  truncated: z.boolean(),
})

/** `world.layers.rollup` (ARBORA-WORLD-R006): the census. */
export const rollupEnvelopeSchema = z.object({
  version: z.literal(1),
  layers: z.array(
    z.object({
      class: z.string(),
      count: z.number(),
      estimate_kinds: z.record(z.string(), z.number()),
      latest_observed_at: z.string().nullable().optional(),
    }),
  ),
  classes_total: z.number(),
  generated_at: z.string(),
})

/** `world.entity.resolve` (ARBORA-WORLD-R007). */
export const resolveEnvelopeSchema = z.object({
  version: z.literal(1),
  entity: z.string(),
  found: z.boolean(),
  node: z.object({
    id: z.string(),
    class: z.string().nullable(),
    properties: z.record(z.string(), z.unknown()),
    provenance: z.object({
      tenant: z.string(),
      node: z.string(),
      source: z.string(),
    }),
  }),
})

export type EarthItem = z.infer<typeof earthItemSchema>
export type BboxEnvelope = z.infer<typeof bboxEnvelopeSchema>
export type NearbyEnvelope = z.infer<typeof nearbyEnvelopeSchema>
export type TrackEnvelope = z.infer<typeof trackEnvelopeSchema>
export type TimelineEnvelope = z.infer<typeof timelineEnvelopeSchema>
export type RollupEnvelope = z.infer<typeof rollupEnvelopeSchema>
export type ResolveEnvelope = z.infer<typeof resolveEnvelopeSchema>
export type EarthEnvelope =
  BboxEnvelope | NearbyEnvelope | TrackEnvelope | TimelineEnvelope | RollupEnvelope | ResolveEnvelope

/** The unavailable message when arbora does not serve the world family. */
export const WORLD_NOT_SERVED =
  'This server does not serve the world queries yet: its arbora has no world.* operations, so the earth view has no data to show.'

/** One read's honest outcome: never a thrown transport detail at the page. */
export type EarthReply<T> =
  | { kind: 'ready'; envelope: T }
  | { kind: 'refused'; code: string; reason: string }
  | { kind: 'forbidden'; message: string }
  | { kind: 'unavailable'; message: string }
  | { kind: 'error'; message: string }

function refusal(error: ArboraApiError): EarthReply<never> {
  // A served refusal maps before the transport-absence branch: the family
  // answered, and arbora serves NOT_FOUND as HTTP 404 like a missing route.
  if (['NOT_FOUND', 'INVALID_ARGUMENT'].includes(error.code)) {
    const details = error.details as { reason?: unknown }
    const reason =
      typeof details.reason === 'string' && details.reason ? details.reason : 'The served family refused this query.'
    return { kind: 'refused', code: error.code, reason }
  }
  if (['UNKNOWN_OP', 'OP_NOT_FOUND'].includes(error.code)) {
    // OVERSTORY-EARTH-R002.1: the arbora behind this host does not serve the
    // world family at all (it is not in the served registry yet).
    return { kind: 'unavailable', message: WORLD_NOT_SERVED }
  }
  if ([404, 501, 503].includes(error.status) || error.code === 'UNAVAILABLE') {
    return {
      kind: 'unavailable',
      message: 'The world query family is not available on this server.',
    }
  }
  if (
    [401, 403].includes(error.status) ||
    ['SURFACE_NOT_ALLOWED', 'SCOPE_REQUIRED', 'UNAUTHENTICATED', 'OP_NOT_ALLOWED'].includes(error.code)
  ) {
    return {
      kind: 'forbidden',
      message: 'This world query requires an authorized fleet:read scope.',
    }
  }
  return { kind: 'error', message: 'The world query service did not confirm the read.' }
}

async function fetchWorld<S extends z.ZodType>(
  op: string,
  params: Record<string, unknown>,
  envelope: S,
): Promise<EarthReply<z.infer<S>>> {
  try {
    // arbora wraps every served envelope as `{ value: <envelope> }`. The
    // wrapper schema validates the wire shape at runtime; the cast only
    // re-types zod's generic mapped output, which `z.infer` cannot express
    // for a schema parameter.
    const result = (await invoke(op, params, z.object({ value: envelope }))) as {
      value: z.infer<S>
    }
    return { kind: 'ready', envelope: result.value }
  } catch (error) {
    if (error instanceof ArboraApiError) return refusal(error)
    if (error instanceof ApiShapeError) {
      return {
        kind: 'error',
        message: 'The world query service returned an invalid response.',
      }
    }
    return { kind: 'unavailable', message: 'The world query service could not be reached.' }
  }
}

/** `world.bbox`: positioned facts inside a closed box. */
export function fetchBbox(params: Record<string, unknown>): Promise<EarthReply<BboxEnvelope>> {
  return fetchWorld(WORLD_OPS.bbox, params, bboxEnvelopeSchema)
}

/** `world.nearby`: the great-circle radius read. */
export function fetchNearby(params: Record<string, unknown>): Promise<EarthReply<NearbyEnvelope>> {
  return fetchWorld(WORLD_OPS.nearby, params, nearbyEnvelopeSchema)
}

/** `world.track`: one asset's fix record. */
export function fetchTrack(params: Record<string, unknown>): Promise<EarthReply<TrackEnvelope>> {
  return fetchWorld(WORLD_OPS.track, params, trackEnvelopeSchema)
}

/** `world.timeline`: timed facts in a closed window. */
export function fetchTimeline(params: Record<string, unknown>): Promise<EarthReply<TimelineEnvelope>> {
  return fetchWorld(WORLD_OPS.timeline, params, timelineEnvelopeSchema)
}

/** `world.layers.rollup`: the census of the geospatial-v1 classes. */
export function fetchLayers(): Promise<EarthReply<RollupEnvelope>> {
  return fetchWorld(WORLD_OPS.layers, {}, rollupEnvelopeSchema)
}

/** `world.entity.resolve`: one entity by node id, then by mark. */
export function fetchResolve(params: Record<string, unknown>): Promise<EarthReply<ResolveEnvelope>> {
  return fetchWorld(WORLD_OPS.resolve, params, resolveEnvelopeSchema)
}
