/**
 * @file transport.test.ts
 * @description The earth transport (OVERSTORY-EARTH-R002): every fetch
 * reaches its served operation id with its schema, a served envelope
 * unwraps from `{ value }`, and every failure maps to one honest reply kind
 * with no detail reflected.
 */
// spec: OVERSTORY-EARTH-R002
import { describe, expect, it, vi } from 'vitest'

const invokeMock = vi.fn()

vi.mock('@/lib/arbora-api/invoke', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/arbora-api/invoke')>()
  return { ...actual, invoke: (...args: unknown[]) => invokeMock(...args) }
})

import { ApiShapeError } from '@/lib/api-validation'
import { ArboraApiError } from '@/lib/arbora-api/invoke'
import {
  WORLD_OPS,
  bboxEnvelopeSchema,
  earthItemSchema,
  fetchBbox,
  fetchLayers,
  fetchNearby,
  fetchResolve,
  fetchTrack,
  fetchTimeline,
} from '../transport'

const BBOX = {
  version: 1,
  bbox: { west: 13, south: 52, east: 14, north: 53 },
  labels: ['Fix'],
  items: [
    {
      id: 'fix:one',
      class: 'Fix',
      geoLatitude: 52.52,
      geoLongitude: 13.405,
      observedAt: '2024-12-06T00:00:00+00:00',
      estimateKind: 'observed',
      source: 'opensky',
    },
  ],
  total: 1,
  truncated: false,
}

const ROLLUP = {
  version: 1,
  layers: [{ class: 'Fix', count: 1, estimate_kinds: { observed: 1 }, latest_observed_at: null }],
  classes_total: 20,
  generated_at: '2026-12-06T00:00:00+00:00',
}

describe('the earth transport (R002)', () => {
  it('the_transport_serves_each_world_op_and_maps_a_refusal', async () => {
    // Every operation reaches its served id through the one client.
    invokeMock.mockResolvedValue({ value: BBOX })
    await fetchBbox({ west: 13, south: 52, east: 14, north: 53 })
    expect(invokeMock).toHaveBeenLastCalledWith(
      WORLD_OPS.bbox,
      { west: 13, south: 52, east: 14, north: 53 },
      expect.anything()
    )
    invokeMock.mockResolvedValue({ value: { ...BBOX, center: { latitude: 1, longitude: 2 }, radius_km: 5 } })
    await fetchNearby({ latitude: 1, longitude: 2, radius_km: 5 })
    expect(invokeMock).toHaveBeenLastCalledWith(WORLD_OPS.nearby, expect.any(Object), expect.anything())
    invokeMock.mockResolvedValue({ value: { version: 1, asset: 'D-ABCD', fixes: [], count: 0, first_seen: null, last_seen: null } })
    await fetchTrack({ asset: 'D-ABCD' })
    expect(invokeMock).toHaveBeenLastCalledWith(WORLD_OPS.track, { asset: 'D-ABCD' }, expect.anything())
    invokeMock.mockResolvedValue({
      value: {
        version: 1,
        window: { start: 'a', end: 'b' },
        items: [],
        total: 0,
        truncated: false,
      },
    })
    await fetchTimeline({ start: 'a', end: 'b' })
    expect(invokeMock).toHaveBeenLastCalledWith(WORLD_OPS.timeline, expect.any(Object), expect.anything())
    invokeMock.mockResolvedValue({ value: ROLLUP })
    const census = await fetchLayers()
    expect(invokeMock).toHaveBeenLastCalledWith(WORLD_OPS.layers, {}, expect.anything())
    expect(census).toEqual({ kind: 'ready', envelope: ROLLUP })
    invokeMock.mockResolvedValue({
      value: {
        version: 1,
        entity: 'fix:one',
        found: true,
        node: {
          id: 'fix:one',
          class: 'Fix',
          properties: {},
          provenance: { tenant: 'tenant:one', node: 'fix:one', source: 'graph' },
        },
      },
    })
    await fetchResolve({ entity: 'fix:one' })
    expect(invokeMock).toHaveBeenLastCalledWith(WORLD_OPS.resolve, { entity: 'fix:one' }, expect.anything())

    // A served refusal carries the served code and reason through.
    invokeMock.mockRejectedValue(
      new ArboraApiError('NOT_FOUND', 404, false, { reason: 'unknown entity' })
    )
    expect(await fetchResolve({ entity: 'ghost' })).toEqual({
      kind: 'refused',
      code: 'NOT_FOUND',
      reason: 'unknown entity',
    })
    invokeMock.mockRejectedValue(
      new ArboraApiError('INVALID_ARGUMENT', 422, false, {
        reason: 'west exceeds east (antimeridian-crossing boxes are not served)',
      })
    )
    expect(await fetchBbox({ west: 14, south: 52, east: 13, north: 53 })).toEqual({
      kind: 'refused',
      code: 'INVALID_ARGUMENT',
      reason: 'west exceeds east (antimeridian-crossing boxes are not served)',
    })
    // An unauthenticated read is forbidden, with no detail reflected.
    invokeMock.mockRejectedValue(new ArboraApiError('UNAUTHENTICATED', 401, false, {}))
    const forbidden = await fetchLayers()
    expect(forbidden.kind).toBe('forbidden')
    // A missing family is unavailable; a malformed body is an error; a broken
    // transport is unavailable — each named, none thrown at the page.
    invokeMock.mockRejectedValue(new ArboraApiError('HTTP_UNAVAILABLE', 503, true, {}))
    expect((await fetchLayers()).kind).toBe('unavailable')
    invokeMock.mockRejectedValue(new ApiShapeError('/api/v1/ops/world.layers.rollup', []))
    expect((await fetchLayers()).kind).toBe('error')
    invokeMock.mockRejectedValue(new Error('socket hang up'))
    expect((await fetchLayers()).kind).toBe('unavailable')
  })

  it('the_schemas_refuse_version_drift_and_numeric_honesty', () => {
    expect(bboxEnvelopeSchema.safeParse(BBOX).success).toBe(true)
    expect(bboxEnvelopeSchema.safeParse({ ...BBOX, version: 2 }).success).toBe(false)
    expect(
      earthItemSchema.safeParse({ id: 'fix:x', class: 'Fix', estimateKind: 4.2 }).success
    ).toBe(false)
    expect(
      earthItemSchema.safeParse({ id: 'fix:x', class: 'Fix', estimateKind: 'observed' }).success
    ).toBe(true)
  })
})
