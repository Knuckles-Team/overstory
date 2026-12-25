/**
 * The approvals page over arbora's `approvals.*` operations
 * (OVERSTORY-IDENTITY-R013). arbora owns the rules: who may decide, when a new
 * sign-in is needed and why a decision is refused. This module reads its answers.
 */
import { z } from 'zod'
import { ArboraApiError, invoke } from '@/lib/arbora-api/invoke'

export type Decision = 'approved' | 'denied'

const callSchema = z.looseObject({
  target: z.string().nullish(),
  name: z.string().nullish(),
  arguments: z.unknown().optional(),
  note: z.string().nullish(),
})

const itemSchema = z.looseObject({
  approval_id: z.string().min(1),
  state: z.string(),
  op: z.string().nullish(),
  plan_digest: z.string().nullish(),
  call: callSchema.nullish(),
  asked_by: z.looseObject({ id: z.string(), kind: z.string().nullish() }),
  expires_at_ms: z.number().nullish(),
  why_asked: z.string(),
  approvers_needed: z.number(),
})

const answerSchema = z.looseObject({
  allowed: z.boolean(),
  code: z.string().nullish(),
  reason: z.string().nullish(),
  next_step: z.string().nullish(),
  console_url: z.string().nullish(),
})

const listSchema = z.looseObject({ items: z.array(itemSchema) })
const detailSchema = z.looseObject({
  item: itemSchema.extend({ decide: z.looseObject({ approve: answerSchema, deny: answerSchema }) }),
})
const decidedSchema = z.looseObject({ changed: z.boolean() })
const bypassSchema = z.looseObject({
  on: z.boolean(),
  since_ms: z.number().nullish(),
  until_ms: z.number().nullish(),
})

export type ApprovalItem = z.infer<typeof itemSchema>
export type DecideAnswers = z.infer<typeof detailSchema>['item']['decide']
export type ApprovalBypass = z.infer<typeof bypassSchema>

export async function listApprovals(signal?: AbortSignal): Promise<ApprovalItem[]> {
  return (await invoke('approvals.list', { state: 'pending' }, listSchema, { signal })).items
}

/** Whether the caller could approve or refuse this request now, and if not why. */
export async function decideAnswers(approvalId: string, signal?: AbortSignal): Promise<DecideAnswers> {
  return (await invoke('approvals.get', { approval_id: approvalId }, detailSchema, { signal })).item.decide
}

/** One decision, bound to what was shown. */
export async function decideApproval(item: ApprovalItem, decision: Decision, reason: string): Promise<void> {
  await invoke(
    'approvals.decide',
    { approval_id: item.approval_id, decision, plan_digest: item.plan_digest ?? '', reason },
    decidedSchema,
    { idempotencyKey: crypto.randomUUID() },
  )
}

export const readBypass = (signal?: AbortSignal): Promise<ApprovalBypass> =>
  invoke('approvals.bypass.get', {}, bypassSchema, { signal })

export interface ApprovalRefusal {
  text: string
  /** Where the person goes before they decide again, when there is such a place. */
  link: { href: string; label: string } | null
}

/** Sign in once more and come back to the page. */
export const SIGN_IN_AGAIN = '/auth/login?next=%2Fapprovals'

/** arbora's page for this one approval; any other address is no link. */
function confirmation(approvalId: string, url: unknown): ApprovalRefusal['link'] {
  const href = `/console/approve/${approvalId}`
  return url === href ? { href, label: 'Confirm with a new sign-in' } : null
}

export interface RefusedAnswer {
  code: string
  reason?: string | null
  next_step?: string | null
  console_url?: unknown
}

/** The sentence and the next step of a refusal of this approval. */
export function refusalOf(approvalId: string, refused: RefusedAnswer): ApprovalRefusal {
  const { code, reason } = refused
  if (reason === 'another_approver_exists')
    return { text: 'Someone else has to decide this request. You asked for it yourself.', link: null }
  const link = confirmation(approvalId, refused.console_url)
  if (reason === 'second_factor_too_old')
    return {
      text: 'You asked for this yourself, so arbora needs a new sign-in before it takes your approval.',
      link: link ?? { href: SIGN_IN_AGAIN, label: 'Sign in again' },
    }
  const step = refused.next_step && !link ? ` Next step: ${refused.next_step}.` : ''
  return { text: `arbora refused the decision: ${reason ?? code}.${step}`, link }
}

const textOf = (value: unknown): string | null => (typeof value === 'string' && value ? value : null)

export function approvalRefusal(approvalId: string, error: unknown): ApprovalRefusal {
  if (!(error instanceof ArboraApiError))
    return { text: 'The decision could not be sent. Nothing was approved or refused.', link: null }
  const { reason, next_step, console_url } = error.details
  return refusalOf(approvalId, {
    code: error.code,
    reason: textOf(reason),
    next_step: textOf(next_step),
    console_url,
  })
}

/** The command that ends the mode, run where arbora is installed. */
export const BYPASS_OFF_COMMAND = 'arbora-identity bypass off'

/** The warning while the signed-in person's own requests run without a decision, else null. */
export function bypassWarning(bypass: ApprovalBypass | null): string | null {
  if (!bypass?.on) return null
  const since = bypass.since_ms ? ` since ${new Date(bypass.since_ms).toLocaleString()}` : ''
  const until = bypass.until_ms ? ` until ${new Date(bypass.until_ms).toLocaleString()}` : ''
  return `Approvals of your own requests are switched off${since}${until}. They run without your decision, including payments, deletions and releases. Requests of others still wait here.`
}
