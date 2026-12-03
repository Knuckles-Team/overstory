/**
 * @file transport.ts
 * @description The city's one door to Arbora (OVERSTORY-CITYHOST-R004): an
 * `ArboraTransport` that posts each package operation to the host gateway
 * `POST /api/apps/city/invoke`. The browser never contacts Arbora itself.
 * Each HTTP outcome maps to one `TransportError` code; the transport adds no
 * retry, because the package's source connection machine owns retry.
 */
// spec: OVERSTORY-CITYHOST-R004
import { TransportError, type ArboraTransport } from '@knuckles-team/arbora-city/source'

/** The host gateway every city operation goes through. */
export const CITY_INVOKE_PATH = '/api/apps/city/invoke'

/** The statuses whose body carries a refusal code from the gateway or Arbora. */
const REFUSED_STATUSES = new Set([401, 403, 409, 422])

async function refusalOf(response: Response): Promise<string | undefined> {
  try {
    const body = (await response.json()) as unknown
    const refusal = body && typeof body === 'object' ? (body as { refusal?: unknown }).refusal : undefined
    return typeof refusal === 'string' && refusal ? refusal : undefined
  } catch {
    return undefined
  }
}

/** The transport the page hands to `createArboraSource`. */
export function createGatewayTransport(fetchImpl: typeof fetch = fetch): ArboraTransport {
  return {
    async invoke(op: string, params: Record<string, unknown>): Promise<unknown> {
      let response: Response
      try {
        response = await fetchImpl(CITY_INVOKE_PATH, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'overstory' },
          body: JSON.stringify({ op, params }),
        })
      } catch {
        throw new TransportError('UNAVAILABLE', `${op}: the city gateway is unreachable`)
      }
      if (response.status === 200) {
        let body: unknown
        try {
          body = await response.json()
        } catch {
          throw new TransportError('UNAVAILABLE', `${op}: the city gateway answered an unreadable body`)
        }
        return body && typeof body === 'object' ? (body as { result?: unknown }).result : undefined
      }
      if (response.status === 504) throw new TransportError('TIMEOUT', `${op}: Arbora did not answer in time`)
      if (REFUSED_STATUSES.has(response.status)) {
        const refusal = await refusalOf(response)
        throw new TransportError('REFUSED', `${op}: refused (${refusal ?? response.status})`, refusal)
      }
      throw new TransportError('UNAVAILABLE', `${op}: the city gateway answered ${response.status}`)
    },
  }
}
