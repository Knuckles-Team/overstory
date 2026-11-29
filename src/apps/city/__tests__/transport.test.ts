/**
 * @file transport.test.ts
 * @description The gateway transport status code mapping
 * (OVERSTORY-CITYHOST-R004).
 */
// spec: OVERSTORY-CITYHOST-R004
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createGatewayTransport, TransportError } from '../transport'

describe('transport status code mapping', () => {
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
  })

  it('200 resolves result', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Map([['content-type', 'application/json']]),
      json: () => Promise.resolve({ result: { ok: true } }),
    })

    const transport = createGatewayTransport(fetchMock)
    const { result } = await transport.invoke('test.op', {})

    expect(result).toEqual({ ok: true })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/apps/city/invoke',
      expect.objectContaining({
        method: 'POST',
        credentials: 'same-origin',
        headers: expect.objectContaining({
          'content-type': 'application/json',
          'X-Requested-With': 'overstory',
        }),
        body: JSON.stringify({ op: 'test.op', params: {} }),
      }),
    )
  })

  it('503 rejects with UNAVAILABLE', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 503,
      headers: new Map([['content-type', 'application/json']]),
      json: () => Promise.resolve({}),
    })

    const transport = createGatewayTransport(fetchMock)
    const err: TransportError = await transport.invoke('test.op', {}).catch((e) => e)
    expect(err).toBeInstanceOf(TransportError)
    expect(err.code).toBe('UNAVAILABLE')
  })

  it('504 rejects with TIMEOUT', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 504,
      headers: new Map([['content-type', 'application/json']]),
      json: () => Promise.resolve({}),
    })

    const transport = createGatewayTransport(fetchMock)
    const err: TransportError = await transport.invoke('test.op', {}).catch((e) => e)
    expect(err).toBeInstanceOf(TransportError)
    expect(err.code).toBe('TIMEOUT')
  })

  it.each([401, 403, 409, 422])('HTTP %d rejects with REFUSED and refusal', async (status) => {
    fetchMock.mockResolvedValue({
      ok: false,
      status,
      headers: new Map([['content-type', 'application/json']]),
      json: () => Promise.resolve({ refusal: 'REFUSED_REASON' }),
    })

    const transport = createGatewayTransport(fetchMock)
    const err: TransportError = await transport.invoke('test.op', {}).catch((e) => e)
    expect(err).toBeInstanceOf(TransportError)
    expect(err.code).toBe('REFUSED')
    expect(err.details).toBe('REFUSED_REASON')
  })

  it('network error rejects with UNAVAILABLE', async () => {
    fetchMock.mockRejectedValue(new Error('Network error'))

    const transport = createGatewayTransport(fetchMock)
    const err: TransportError = await transport.invoke('test.op', {}).catch((e) => e)
    expect(err).toBeInstanceOf(TransportError)
    expect(err.code).toBe('UNAVAILABLE')
  })
})
