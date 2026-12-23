import { invalidateIdentity } from '@/lib/identity-events'
/** One browser transport for Arbora operations. Authority stays at Arbora. */
import { z } from 'zod'
import { validateShape } from '@/lib/api-validation'
import { askPerson, canAsk } from './confirm'

const metaSchema = z.object({ registry_digest: z.string().min(1), api_version: z.string().min(1) }).loose()
const errorSchema = z
  .object({
    code: z.string().min(1),
    source: z.enum(['arbora', 'engine', 'fleet']),
    message: z.string(),
    retryable: z.boolean(),
    details: z.record(z.string(), z.unknown()).optional(),
  })
  .loose()
const envelopeSchema = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), result: z.unknown(), meta: metaSchema }),
  z.object({ ok: z.literal(false), error: errorSchema, meta: metaSchema }),
])

export class ArboraApiError extends Error {
  readonly code: string
  readonly status: number
  readonly retryable: boolean
  readonly details: Record<string, unknown>
  /** The sentence that arbora wrote for the person, where it wrote one. */
  readonly sentence: string

  constructor(code: string, status: number, retryable: boolean, details: Record<string, unknown>, sentence = '') {
    super(`Arbora operation refused: ${code}`)
    this.name = 'ArboraApiError'
    this.code = code
    this.status = status
    this.retryable = retryable
    this.details = details
    this.sentence = sentence
  }
}

/** The person read the plan and said no. Nothing was changed. */
export const CANCELLED = 'CANCELLED'

export interface InvokeOptions {
  planRef?: string
  idempotencyKey?: string
  signal?: AbortSignal
}

const OP_ID = /^[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z][A-Za-z0-9_]*)+$/
const sessionSchema = z.object({ authenticated: z.literal(true), csrf_token: z.string().min(1) })

function isSignedOutBody(body: unknown): boolean {
  return typeof body === 'object' && body !== null && (body as { authenticated?: unknown }).authenticated === false
}

function validatedSessionToken(body: unknown): string {
  // Only a body that says the browser is signed out retires the identity. An
  // authenticated session without a CSRF token (external sign-in mode) is a
  // refused operation, never a sign-out: invalidating here re-reads the session,
  // remounts the page and re-issues this call in a tight loop.
  if (isSignedOutBody(body)) invalidateIdentity()
  return validateShape(sessionSchema, body, '/auth/session').csrf_token
}

async function csrfToken(signal?: AbortSignal): Promise<string> {
  const response = await fetch('/auth/session', {
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
    signal,
  })
  if (!response.ok) {
    if (response.status === 401) invalidateIdentity()
    throw new Error('Arbora browser session is unavailable')
  }
  const body: unknown = await response.json()
  return validatedSessionToken(body)
}

/** A change that arbora holds until the person confirms it. A read never carries a key. */
function needsWord(error: unknown, options: InvokeOptions): error is ArboraApiError {
  return (
    error instanceof ArboraApiError &&
    error.code === 'CONFIRMATION_REQUIRED' &&
    options.idempotencyKey !== undefined &&
    options.planRef === undefined &&
    canAsk()
  )
}

function planOf(error: unknown): string | null {
  const reference = error instanceof ArboraApiError ? error.details.plan_ref : null
  return typeof reference === 'string' && reference ? reference : null
}

/** The reference of the plan, and the request that belongs to it. */
async function plannedRequest<T>(
  opId: string,
  params: Record<string, unknown>,
  schema: z.ZodType<T>,
  options: InvokeOptions,
  held: ArboraApiError,
): Promise<{ planRef: string; body: Record<string, unknown> }> {
  const direct = planOf(held)
  if (direct) return { planRef: direct, body: params }
  const body = { ...params, require_plan: true }
  try {
    await send(opId, body, schema, options)
  } catch (error) {
    const planRef = planOf(error)
    if (planRef && (error as ArboraApiError).code === 'CONFIRMATION_REQUIRED') return { planRef, body }
    throw error
  }
  throw held
}

/**
 * Run one operation. When arbora holds a change for the person's word, show them the plan,
 * and send the same change once more after their yes.
 */
export async function invoke<T>(
  opId: string,
  params: Record<string, unknown>,
  resultSchema: z.ZodType<T>,
  options: InvokeOptions = {},
): Promise<T> {
  try {
    return await send(opId, params, resultSchema, options)
  } catch (error) {
    if (!needsWord(error, options)) throw error
    const { planRef, body } = await plannedRequest(opId, params, resultSchema, options, error)
    if (!(await askPerson({ op: opId, params }, options.signal)))
      throw new ArboraApiError(CANCELLED, error.status, false, {})
    return send(opId, body, resultSchema, { ...options, planRef })
  }
}

/** Validate both the shared envelope and the operation result before rendering. */
async function send<T>(
  opId: string,
  params: Record<string, unknown>,
  resultSchema: z.ZodType<T>,
  options: InvokeOptions = {},
): Promise<T> {
  if (!OP_ID.test(opId)) throw new Error('Invalid Arbora operation id')
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (options.planRef) headers['Arbora-Plan-Ref'] = options.planRef
  if (options.idempotencyKey) headers['Idempotency-Key'] = options.idempotencyKey
  const request = { method: 'POST', headers, body: JSON.stringify(params), signal: options.signal }
  return exchange(`/api/v1/ops/${opId}`, request, resultSchema)
}

/** One request with the proof of this browser session, and its validated answer. */
export async function exchange<T>(
  endpoint: string,
  request: { method: string; headers?: Record<string, string>; body?: string; signal?: AbortSignal },
  resultSchema: z.ZodType<T>,
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json', ...request.headers }
  headers['X-Request-ID'] = crypto.randomUUID()
  headers['X-CSRF-Token'] = await csrfToken(request.signal)
  const response = await fetch(endpoint, { ...request, credentials: 'same-origin', headers })
  let envelope: z.infer<typeof envelopeSchema>
  try {
    envelope = validateShape(envelopeSchema, await response.json(), endpoint)
  } catch (error) {
    // Older servers may not mount the registry route. Preserve that absence
    // without treating a malformed successful response as unavailable.
    if ([404, 501, 503].includes(response.status))
      throw new ArboraApiError('HTTP_UNAVAILABLE', response.status, response.status === 503, {})
    throw error
  }
  if (!envelope.ok) {
    throw new ArboraApiError(
      envelope.error.code,
      response.status,
      envelope.error.retryable,
      envelope.error.details ?? {},
      envelope.error.message,
    )
  }
  if (!response.ok) throw new Error('Arbora returned a successful envelope with an unsuccessful status')
  return validateShape(resultSchema, envelope.result, endpoint)
}
