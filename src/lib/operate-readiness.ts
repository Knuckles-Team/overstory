/** The deployment's checks as the readiness panel shows them (OVERSTORY-API-R012.12). */
import { ArboraApiError } from '@/lib/arbora-api/invoke'
import { readDoctor, type DoctorReport } from '@/lib/arbora-api/doctor'
import { classifyServedError } from '@/lib/arbora-api/served'

export type CheckState = 'ready' | 'degraded' | 'unavailable' | 'not_configured' | 'unknown'

export interface ReadinessCheck {
  state: CheckState
  /** What arbora reported for the check, unchanged. */
  evidence: unknown
}

export interface OperateReadiness {
  overall: string
  readAt: string
  checks: Record<string, ReadinessCheck>
  failed: string[]
  degraded: string[]
}

export type ReadinessFailureKind = 'denied' | 'unavailable' | 'invalid' | 'transport'
const failureMessages: Record<ReadinessFailureKind, string> = {
  denied: 'Readiness access was denied. Use an allowed identity before retrying.',
  unavailable: 'Arbora does not answer the readiness checks now. Retry after it becomes available.',
  invalid: 'Readiness response could not be validated. No readiness state is inferred.',
  transport: 'Readiness evidence could not be retrieved. Retry the probe.',
}
export class ReadinessFailure extends Error {
  readonly kind: ReadinessFailureKind
  constructor(kind: ReadinessFailureKind) {
    super(failureMessages[kind])
    this.kind = kind
  }
}
export function readinessFailureMessage(error: unknown): string {
  return error instanceof ReadinessFailure ? error.message : failureMessages.transport
}

const STATES: Record<string, CheckState> = {
  ok: 'ready',
  ready: 'ready',
  healthy: 'ready',
  warn: 'degraded',
  degraded: 'degraded',
  fail: 'unavailable',
  error: 'unavailable',
  unhealthy: 'unavailable',
  unavailable: 'unavailable',
  not_configured: 'not_configured',
  skip: 'not_configured',
  skipped: 'not_configured',
}

/** A check without a status that is known here is `unknown`, never ready. */
function checkState(evidence: unknown): CheckState {
  const status = evidence && typeof evidence === 'object' ? (evidence as { status?: unknown }).status : undefined
  return typeof status === 'string' && Object.hasOwn(STATES, status) ? STATES[status] : 'unknown'
}

export function readinessOf(report: DoctorReport, readAt: Date): OperateReadiness {
  const checks = Object.fromEntries(
    Object.entries(report.checks).map(([name, evidence]) => [name, { state: checkState(evidence), evidence }]),
  )
  const named = (state: CheckState) => Object.keys(checks).filter((name) => checks[name].state === state)
  return {
    overall: report.status,
    readAt: readAt.toISOString(),
    checks,
    failed: named('unavailable'),
    degraded: named('degraded'),
  }
}

function failureOf(error: unknown): ReadinessFailure {
  if (error instanceof ArboraApiError) {
    const { kind } = classifyServedError(error)
    if (kind === 'denied' || kind === 'unavailable') return new ReadinessFailure(kind)
    return new ReadinessFailure('transport')
  }
  return new ReadinessFailure(error instanceof TypeError ? 'transport' : 'invalid')
}

export async function readOperateReadiness(signal?: AbortSignal): Promise<OperateReadiness> {
  try {
    return readinessOf(await readDoctor(signal), new Date())
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw failureOf(error)
  }
}
