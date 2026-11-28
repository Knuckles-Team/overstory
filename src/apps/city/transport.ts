/**
 * @file transport.ts
 * @description Gateway transport for the city WebMCP tools (OVERSTORY-CITYHOST-R004).
 *
 * Posts to `POST /api/apps/city/invoke` with the JSON body `{ op, params }`,
 * `credentials: 'same-origin'` and the header `X-Requested-With: overstory`.
 * HTTP 200 resolves the body field `result`.
 * HTTP 503 or 504 rejects with `TransportError` code `UNAVAILABLE` or `TIMEOUT`;
 * 401, 403, 409 and 422 reject with code `REFUSED` and `refusal` set to the body
 * field `refusal`.
 * A network failure rejects with `UNAVAILABLE`.
 *
 * The transport adds no retry; the source layer owns retry.
 */
// spec: OVERSTORY-CITYHOST-R004
import type { ArboraTransport, TransportError } from '@knuckles-team/arbora-city/source'

type InvokeFn = (op: string, params: unknown) => Promise<{ result: unknown; refusal?: string }>

/** Create a gateway transport that posts to the city invoke endpoint. */
export function createGatewayTransport(fetchImpl: typeof fetch = fetch): ArboraTransport {
  const invoke: InvokeFn = async (op: string, params: unknown) => {
    let response: Response
    try {
      response = await fetchImpl('/api/apps/city/invoke', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'X-Requested-With': 'overstory',
        },
        credentials: 'same-origin',
        body: JSON.stringify({ op, params }),
      })
    } catch {
      throw new TransportError('UNAVAILABLE', 'Network error')
    }

    const contentType = response.headers.get('content-type') || ''
    if (!contentType.includes('application/json')) {
      throw new TransportError('UNAVAILABLE', `Unexpected content type: ${contentType}`)
    }

    if (response.status === 200) {
      const body = (await response.json()) as { result?: unknown; refusal?: string }
      return { result: body.result, refusal: body.refusal }
    }

    if (response.status === 503) {
      throw new TransportError('UNAVAILABLE', 'Gateway unavailable')
    }

    if (response.status === 504) {
      throw new TransportError('TIMEOUT', 'Gateway timeout')
    }

    if (response.status === 401 || response.status === 403 || response.status === 409 || response.status === 422) {
      const body = (await response.json()) as { refusal?: string }
      throw new TransportError('REFUSED', `HTTP ${response.status}`, body.refusal)
    }

    // Any other error status
    throw new TransportError('UNAVAILABLE', `HTTP ${response.status}`)
  }

  return {
    invoke,
  }
}

export { type TransportError } from '@knuckles-team/arbora-city/source'
