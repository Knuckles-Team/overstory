/**
 * What the approvals page shows of an item, and what it says when arbora
 * refuses a decision (OVERSTORY-IDENTITY-R013). arbora owns the rules; this
 * module only reads its answers.
 */
import { z } from 'zod'
import { ApiError } from '@/lib/api-validation'

export type Decision = 'approved' | 'denied'

export interface ApprovalItem {
  id: string
  operation: string
  proposer: string | null
  expiresAt: Date | null
  /** The held request as arbora shows it, or null when it sends none. */
  details: string | null
}

export interface ApprovalRefusal {
  text: string
  /** The command that repairs it, run where arbora is installed. */
  command: string | null
  asksForCode: boolean
}

const itemSchema = z.object({
  id: z.string().min(1).optional(),
  approval_id: z.string().min(1).optional(),
  op: z.string().nullish(),
  proposer: z.string().nullish(),
  expires_at_ms: z.number().nullish(),
  request: z.record(z.string(), z.unknown()).nullish(),
})

/** One item of the queue; an item without an id cannot be decided and is left out. */
export function approvalItem(raw: unknown): ApprovalItem | null {
  const parsed = itemSchema.safeParse(raw)
  if (!parsed.success) return null
  const item = parsed.data
  const id = item.approval_id ?? item.id
  if (!id) return null
  return {
    id,
    operation: item.op ?? 'Unnamed operation',
    proposer: item.proposer ?? null,
    expiresAt: item.expires_at_ms ? new Date(item.expires_at_ms) : null,
    details: item.request ? JSON.stringify(item.request, null, 2) : null,
  }
}

const refusalSchema = z.object({
  message: z.string(),
  details: z.record(z.string(), z.unknown()).optional(),
})

/** The commands the page names; both run where arbora is installed. */
const ENROLL_COMMAND = 'arbora-identity enroll-second-factor'
export const BYPASS_OFF_COMMAND = 'arbora-identity bypass off'

const CODE_TEXT: Record<string, string> = {
  SECOND_FACTOR_REQUIRED: 'This is a request of your own. Enter the code of your second factor to approve it.',
  SECOND_FACTOR_INVALID: 'The code was not accepted. Enter a new one.',
  SECOND_FACTOR_USED: 'This code was used already. Wait for the next one and enter that.',
  SECOND_FACTOR_RECOVERY_NOT_ALLOWED:
    'A recovery code does not count for this kind of change. It was not used up. Enter a code from your authenticator.',
  SECOND_FACTOR_UNAVAILABLE: 'The code could not be checked and may be used up. Wait for the next one and enter that.',
}
const NOT_ALLOWED_TEXT = 'Only a person who is signed in directly can confirm this request with a second factor.'

function waitText(details: Record<string, unknown>): string {
  const at = details.retry_at_ms
  return typeof at === 'number'
    ? `Too many wrong codes. You can try again at ${new Date(at).toLocaleTimeString()}.`
    : 'Too many wrong codes. Try again in a few minutes.'
}

function textOf(value: unknown): string | null {
  return typeof value === 'string' && value ? value : null
}

/** The sentence and the next step for a refused decision. */
export function approvalRefusal(error: unknown): ApprovalRefusal {
  const plain = (text: string, asksForCode = false): ApprovalRefusal => ({ text, command: null, asksForCode })
  if (!(error instanceof ApiError)) return plain('The decision could not be sent. Nothing was approved or denied.')
  let answer: z.infer<typeof refusalSchema>
  try {
    answer = refusalSchema.parse(JSON.parse(error.body))
  } catch {
    return plain(`arbora refused the decision (HTTP ${error.status}).`)
  }
  const details = answer.details ?? {}
  const known = CODE_TEXT[answer.message]
  if (known) return plain(known, true)
  if (answer.message === 'SECOND_FACTOR_WAIT') return plain(waitText(details), true)
  if (answer.message === 'SECOND_FACTOR_NOT_ENROLLED')
    return {
      text: 'Your account has no second factor yet, so you cannot approve a request of your own. Set it up with this command where arbora is installed:',
      command: textOf(details.next_step) ?? ENROLL_COMMAND,
      asksForCode: false,
    }
  if (answer.message === 'SECOND_FACTOR_NOT_ALLOWED') return plain(NOT_ALLOWED_TEXT)
  if (answer.message.startsWith('SECOND_FACTOR_'))
    return plain(`The second factor was not accepted (${answer.message}). Nothing was approved.`)
  const reason = textOf(details.reason)
  const next = textOf(details.next_step)
  return plain(
    [`arbora refused the decision: ${reason ?? answer.message}.`, next && `Next step: ${next}.`]
      .filter(Boolean)
      .join(' '),
  )
}

/** People type codes in groups; arbora takes them without spaces and in capitals. */
export function normalizedCode(typed: string): string {
  return typed.replace(/[\s-]/g, '').toUpperCase()
}

export interface ApprovalBypass {
  active: boolean
  since_ms?: number | null
  until_ms?: number | null
}

/**
 * The warning while the signed-in person's own requests run without a decision,
 * else null. arbora leaves the field out when the mode is off or unreadable; it
 * then asks for approvals as usual.
 */
export function bypassWarning(bypass: ApprovalBypass | undefined): string | null {
  if (!bypass?.active) return null
  const since = bypass.since_ms ? ` since ${new Date(bypass.since_ms).toLocaleString()}` : ''
  const until = bypass.until_ms ? ` until ${new Date(bypass.until_ms).toLocaleString()}` : ''
  return `Approvals of your own requests are switched off${since}${until}. They run without your decision, including payments, deletions and releases. Requests of others still wait here.`
}
