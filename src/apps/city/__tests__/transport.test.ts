/**
 * @file transport.test.ts
 * @description The gateway transport (OVERSTORY-CITYHOST-R004): each HTTP
 * outcome of `POST /api/apps/city/invoke` maps to one transport outcome, and
 * every call makes exactly one request with the stated shape.
 */
// spec: OVERSTORY-CITYHOST-R004
import { TransportError } from '@knuckles-team/arbora-city/source'
import { describe, expect, it, vi } from 'vitest'
import { CITY_INVOKE_PATH, createGatewayTransport } from '../transport'

function answering(status: number, body: unknown): ReturnType<typeof vi.fn<typeof fetch>> {
  return vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }))
}

async function failure(promise: Promise<unknown>): Promise<TransportError> {
  const error = await promise.then(
    () => undefined,
    (err: unknown) => err,
  )
  expect(error).toBeInstanceOf(TransportError)
  return error as TransportError
}

describe('the city gateway transport (R004)', () => {
  it('maps_each_status_to_one_transport_outcome', async () => {
    const ok = answering(200, { result: { servers: ['a'] } })
    await expect(createGatewayTransport(ok).invoke('fleet.status', { a: 1 })).resolves.toEqual({ servers: ['a'] })
    expect(ok).toHaveBeenCalledTimes(1)
    const [url, init] = ok.mock.calls[0]
    expect(url).toBe(CITY_INVOKE_PATH)
    expect(init?.method).toBe('POST')
    expect(init?.credentials).toBe('same-origin')
    expect(new Headers(init?.headers).get('X-Requested-With')).toBe('overstory')
    expect(JSON.parse(String(init?.body))).toEqual({ op: 'fleet.status', params: { a: 1 } })

    for (const [status, refusal] of [
      [401, 'UNAUTHENTICATED'],
      [403, 'OP_NOT_ALLOWED'],
      [409, 'REVISION_CONFLICT'],
      [422, 'INVALID_ARGUMENT'],
    ] as const) {
      const fetchImpl = answering(status, { refusal })
      const error = await failure(createGatewayTransport(fetchImpl).invoke('fleet.status', {}))
      expect(error.code).toBe('REFUSED')
      expect(error.refusal).toBe(refusal)
      expect(fetchImpl).toHaveBeenCalledTimes(1)
    }

    const unavailable = answering(503, { refusal: 'UNAVAILABLE' })
    expect((await failure(createGatewayTransport(unavailable).invoke('fleet.status', {}))).code).toBe('UNAVAILABLE')
    expect(unavailable).toHaveBeenCalledTimes(1)

    const timeout = answering(504, { refusal: 'TIMEOUT' })
    expect((await failure(createGatewayTransport(timeout).invoke('fleet.status', {}))).code).toBe('TIMEOUT')
    expect(timeout).toHaveBeenCalledTimes(1)

    const offline = vi.fn<typeof fetch>(async () => {
      throw new TypeError('network down')
    })
    expect((await failure(createGatewayTransport(offline).invoke('fleet.status', {}))).code).toBe('UNAVAILABLE')
    expect(offline).toHaveBeenCalledTimes(1)
  })
})
