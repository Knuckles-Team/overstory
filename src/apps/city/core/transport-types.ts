/**
 * @file transport-types.ts
 * @description Transport types for the city WebMCP gateway transport
 * (OVERSTORY-CITYHOST-R004).
 *
 * Mirrors the type shape from the arbora-city npm package so that
 * transport.ts can compile without the package installed.
 */

/** Transport interface that wraps HTTP invocations to the gateway. */
export interface ArboraTransport {
  invoke(op: string, params?: Record<string, unknown>): Promise<{
    result?: unknown
    error?: string
  }>
}

/** Error thrown when a transport operation fails. */
export class TransportError extends Error {
  readonly code: string
  readonly details?: string

  constructor(code: string, message: string, details?: string) {
    super(message)
    this.name = 'TransportError'
    this.code = code
    this.details = details
  }
}
