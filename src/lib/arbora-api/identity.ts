/** Browser adapter for the Arbora identity operation registry. */
import { z } from 'zod'
import { ApiShapeError } from '@/lib/api-validation'
import { matchRoute } from '@/lib/nav-registry'
import { ArboraApiError, CANCELLED, invoke } from './invoke'
export type IdentityOp =
  | 'identity.users.list'
  | 'identity.users.create'
  | 'identity.users.disable'
  | 'identity.users.enable'
  | 'identity.users.deprovision'
  | 'identity.users.unlock'
  | 'identity.users.force_logout'
  | 'identity.service_accounts.create'
  | 'identity.service_accounts.list'
  | 'identity.service_accounts.deprovision'
  | 'identity.groups.list'
  | 'identity.groups.upsert'
  | 'identity.groups.set_members'
  | 'identity.roles.list'
  | 'identity.roles.upsert'
  | 'identity.roles.assign'
  | 'identity.roles.remove'
  | 'identity.providers.list'
  | 'identity.providers.upsert'
  | 'identity.providers.mapping_dry_run'
  | 'identity.sessions.list'
  | 'identity.sessions.revoke'
  | 'identity.api_keys.list'
  | 'identity.api_keys.revoke'
  | 'identity.audit.list'
  | 'identity.audit.export'
  | 'identity.audit.verify'
  | 'identity.policy.get'
  | 'identity.policy.set'
  | 'identity.mode.get'
  | 'identity.mode.transition_step'
  | 'access.elevation.list'
  | 'access.elevation.request'
  | 'access.elevation.approve'
  | 'access.elevation.revoke'

export type IdentityReply<T> =
  | { kind: 'ready'; result: T }
  | { kind: 'confirmation'; message: string; url?: string }
  | { kind: 'unavailable' | 'forbidden' | 'step_up' | 'error'; message: string }

/** The server-issued plan-reference shape, shared with the `console.confirm`
 * route (`ConsoleConfirmView`) so both sides validate the same format. */
export const PLAN_REF = /^arbora_plan:[0-9a-f]{48}$/
const text = z.string()
const texts = z.array(z.string())
const time = z.number().nullish()

/** What each list answers under its own name in `value`; a field no page shows is not named. */
const ROWS = {
  users: z.object({
    principal_id: text,
    username: text,
    display_name: text.nullish(),
    kind: text,
    status: text,
    roles: texts,
    last_login_at_ms: time,
  }),
  roles: z.object({ role_id: text, name: text, description: text.nullish(), scopes: texts }),
  groups: z.object({ group_id: text, name: text, members: z.record(text, text), roles: texts }),
  providers: z.object({ idp_id: text, display_name: text, kind: text, enabled: z.boolean() }),
  sessions: z.object({
    handle: text,
    created_at_ms: z.number(),
    last_seen_at_ms: z.number(),
    auth_methods: texts,
    revoked: z.boolean(),
  }),
  api_keys: z.object({
    key_id: text,
    scopes: texts.nullish(),
    created_at_ms: time,
    last_used_at_ms: time,
    expires_at_ms: time,
    revoked_at_ms: time,
  }),
  events: z.object({ seq: z.number(), at_ms: z.number(), actor: text, event: z.unknown(), target: text.nullish() }),
} as const
export type IdentityUser = z.infer<(typeof ROWS)['users']>
export type IdentityRole = z.infer<(typeof ROWS)['roles']>
export type IdentityGroup = z.infer<(typeof ROWS)['groups']>
export type IdentityProvider = z.infer<(typeof ROWS)['providers']>
export type IdentitySession = z.infer<(typeof ROWS)['sessions']>
export type IdentityApiKey = z.infer<(typeof ROWS)['api_keys']>
export type IdentityEvent = z.infer<(typeof ROWS)['events']>

/** Every identity answer is `{value: ...}`; a page works with what is inside. */
function valueOf<T>(inside: z.ZodType<T>) {
  return z.object({ value: inside }).transform((answer) => answer.value)
}

function rowsOf<T>(name: string, row: z.ZodType<T>) {
  return valueOf(z.object({ [name]: z.array(row), next_cursor: z.string().nullish() }).loose()).transform((page) => ({
    items: page[name] as T[],
    next_cursor: page.next_cursor as string | null | undefined,
  }))
}

const policySchema = z
  .object({
    epoch: z.number(),
    registration_policy: z.enum(['open', 'invite', 'admin_only', 'disabled']),
    local_fallback: z.enum(['off', 'break_glass', 'full']),
    password_min_chars: z.number(),
  })
  .loose()
const mappingSchema = z.object({ roles: texts, groups: texts, scopes: texts }).loose()
const modeSchema = z.object({ mode: text, epoch: z.number().nullish(), issuer_kid_current: text.nullish() })
const elevationScopeSchema = z.object({ graph: z.string(), action: z.enum(['read', 'write']) }).loose()
/** One elevation as the access service reports it, plus the receipt an
 *  approve/revoke answers with (same shape for every elevation op). */
const elevationReceiptSchema = z
  .object({
    elevation_id: z.string(),
    grantee: z.string(),
    status: z.string(),
    scopes: z.array(elevationScopeSchema),
    span_ms: z.number(),
    justification: z.string(),
    request_digest: z.string(),
    requested_at_ms: z.number(),
    revision: z.number(),
    approved_at_ms: z.number().nullable().optional(),
    hard_expires_at_ms: z.number().nullable().optional(),
    ended_at_ms: z.number().nullable().optional(),
    remaining_ms: z.number().optional(),
    own: z.boolean().optional(),
  })
  .loose()
const elevationListSchema = z.object({ elevations: z.array(elevationReceiptSchema) }).loose()
const readOps = new Set<IdentityOp>([
  'identity.users.list',
  'identity.service_accounts.list',
  'identity.groups.list',
  'identity.roles.list',
  'identity.providers.list',
  'identity.sessions.list',
  'identity.api_keys.list',
  'identity.audit.list',
  'identity.audit.export',
  'identity.audit.verify',
  'identity.policy.get',
  'identity.mode.get',
  'identity.providers.mapping_dry_run',
  'access.elevation.list',
])

/** The answers that a page reads; any other operation only has to answer an object. */
const RESULT_SCHEMAS: Partial<Record<IdentityOp, z.ZodType>> = {
  'identity.users.list': rowsOf('users', ROWS.users),
  'identity.service_accounts.list': rowsOf('service_accounts', ROWS.users),
  'identity.groups.list': rowsOf('groups', ROWS.groups),
  'identity.roles.list': rowsOf('roles', ROWS.roles),
  'identity.providers.list': rowsOf('providers', ROWS.providers),
  'identity.sessions.list': rowsOf('sessions', ROWS.sessions),
  'identity.api_keys.list': rowsOf('api_keys', ROWS.api_keys),
  'identity.audit.list': rowsOf('events', ROWS.events),
  'identity.audit.export': valueOf(z.object({ events: z.array(z.unknown()) }).loose()),
  'identity.policy.get': valueOf(policySchema),
  'identity.policy.set': valueOf(policySchema),
  'identity.mode.get': valueOf(modeSchema),
  'identity.mode.transition_step': valueOf(modeSchema),
  'identity.providers.mapping_dry_run': valueOf(mappingSchema),
  'access.elevation.list': elevationListSchema,
  'access.elevation.approve': elevationReceiptSchema,
  'access.elevation.request': elevationReceiptSchema,
  'access.elevation.revoke': elevationReceiptSchema,
}

function resultSchema(op: IdentityOp): z.ZodType {
  return RESULT_SCHEMAS[op] ?? valueOf(z.record(z.string(), z.unknown()))
}

/** The confirm-in-console URL, only when every field it names matches this exact
 *  operation's plan -- otherwise null, so the caller falls back to a plain step-up. */
function confirmedStepUpUrl(error: ArboraApiError, op: IdentityOp): string | null {
  const planRef = error.details.plan_ref
  const url = error.details.console_url
  if (typeof planRef !== 'string' || !PLAN_REF.test(planRef)) return null
  if (url !== `/console/confirm/${planRef}`) return null
  if (error.details.op !== op) return null
  return url
}

/** What a person can act on; every other refusal keeps one general sentence. */
const REFUSALS: Partial<Record<string, string>> = {
  AUDIT_CHAIN_BROKEN: 'The audit chain is broken: an entry was changed or removed.',
  LAST_ADMIN_PROTECTED: 'This is the last administrator, so the change was refused.',
  ROLE_UNKNOWN: 'There is no such user or role.',
  SCOPE_UNKNOWN: 'One of the scopes does not exist.',
  STEP_OUT_OF_ORDER: 'The mode changed in the meantime. Reload the page and try again.',
  USER_EXISTS: 'There is already an account with this name.',
  USER_NOT_FOUND: 'There is no such user.',
}

function refusal(error: ArboraApiError, op: IdentityOp): IdentityReply<never> {
  if ([404, 501, 503].includes(error.status) || ['UNKNOWN_OP', 'UNAVAILABLE', 'NOT_IMPLEMENTED'].includes(error.code))
    return { kind: 'unavailable', message: 'This identity operation is not available on this server.' }
  if (error.code === 'STEP_UP_REQUIRED') {
    const url = confirmedStepUpUrl(error, op)
    if (url) return { kind: 'confirmation', message: 'Review and confirm this action in the console.', url }
    return { kind: 'step_up', message: 'A fresh administrator MFA confirmation is required.' }
  }
  if (error.code === CANCELLED) return { kind: 'error', message: 'Cancelled. Nothing was changed.' }
  if (error.code === 'CONFIRMATION_REQUIRED')
    return { kind: 'confirmation', message: 'Review and confirm the operation plan in the administrator console.' }
  if ([401, 403].includes(error.status) || ['SURFACE_NOT_ALLOWED', 'SCOPE_REQUIRED'].includes(error.code))
    return { kind: 'forbidden', message: 'This operation requires an authorized administrator session.' }
  const known = REFUSALS[error.code]
  return { kind: 'error', message: known ?? 'The identity service did not confirm the operation.' }
}

/** No URL, token, or principal detail is reflected in a failed request. */
export async function invokeIdentity<T>(
  op: IdentityOp,
  params: Record<string, unknown> = {},
): Promise<IdentityReply<T>> {
  try {
    const result = await invoke(
      op,
      params,
      resultSchema(op),
      readOps.has(op) ? {} : { idempotencyKey: crypto.randomUUID() },
    )
    return { kind: 'ready', result: result as T }
  } catch (error) {
    if (error instanceof ArboraApiError) {
      const reply = refusal(error, op)
      if (reply.kind === 'confirmation' && reply.url && matchRoute(reply.url)?.route.id === 'console.confirm') {
        window.history.pushState({}, '', reply.url)
        window.dispatchEvent(new Event('history-state-changed'))
      }
      return reply
    }
    if (error instanceof ApiShapeError)
      return { kind: 'error', message: 'The identity service returned an invalid response.' }
    return { kind: 'unavailable', message: 'The identity service could not be reached.' }
  }
}

export interface IdentityPage<T> {
  items: T[]
  next_cursor?: string | null
}

export interface ElevationScope {
  graph: string
  action: 'read' | 'write'
}

export interface ElevationReceipt {
  elevation_id: string
  grantee: string
  status: string
  scopes: ElevationScope[]
  span_ms: number
  justification: string
  request_digest: string
  requested_at_ms: number
  revision: number
  approved_at_ms?: number | null
  hard_expires_at_ms?: number | null
  ended_at_ms?: number | null
  remaining_ms?: number
  own?: boolean
}
