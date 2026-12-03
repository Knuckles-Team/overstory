/**
 * Typed goal-session-fleet link (OVERSTORY-APPS-R006.1). A link is built only
 * from identifiers Arbora returned. A goal reaches a session when the goal's
 * `run_id` equals the session's `run_trace_id`; a session reaches a fleet when
 * its `harness_id` equals a server `fleet.status` returned. A session or fleet
 * identifier that the served lists do not hold is rejected; no link is guessed.
 */
import { z } from 'zod'
import type { GoalRecord, SessionRecord } from '@/lib/arbora-api/goal-panel'
import type { GoalLink } from '@/types'

/** The identifiers each served list returned. */
export interface KnownIdentifiers {
  goals: ReadonlySet<string>
  sessions: ReadonlySet<string>
  fleets: ReadonlySet<string>
}

const candidateSchema = z.object({
  goal_id: z.string().min(1),
  session_id: z.string().min(1).nullish(),
  fleet_id: z.string().min(1).nullish(),
})

/** Parse one assembled link, or return null when any identifier is unknown. */
export function parseGoalLink(candidate: unknown, known: KnownIdentifiers): GoalLink | null {
  const parsed = candidateSchema.safeParse(candidate)
  if (!parsed.success) return null
  const { goal_id: goalId, session_id: sessionId = null, fleet_id: fleetId = null } = parsed.data
  if (!known.goals.has(goalId)) return null
  if (sessionId !== null && !known.sessions.has(sessionId)) return null
  if (fleetId !== null && !known.fleets.has(fleetId)) return null
  return { goalId, sessionId, fleetId }
}

/** Parse every candidate; records that fail are dropped, never repaired. */
export function parseGoalLinks(candidates: readonly unknown[], known: KnownIdentifiers): GoalLink[] {
  const links: GoalLink[] = []
  for (const candidate of candidates) {
    const link = parseGoalLink(candidate, known)
    if (link) links.push(link)
  }
  return links
}

/** What each read returned. `null` marks a read that failed, so its link part is dropped. */
export interface ServedLists {
  goals: readonly GoalRecord[]
  sessions: readonly SessionRecord[] | null
  fleets: readonly string[] | null
}

/** Join the three served lists on their returned identifiers and parse the result. */
export function linkGoals({ goals, sessions, fleets }: ServedLists): GoalLink[] {
  const bySession = new Map<string, SessionRecord>()
  for (const session of sessions ?? []) if (session.runTraceId) bySession.set(session.runTraceId, session)
  const fleetSet = new Set(fleets ?? [])
  const candidates = goals.map((goal) => {
    const session = goal.runId ? bySession.get(goal.runId) : undefined
    return {
      goal_id: goal.goalId,
      session_id: session?.sessionId ?? null,
      fleet_id: session && fleetSet.has(session.harnessId) ? session.harnessId : null,
    }
  })
  return parseGoalLinks(candidates, {
    goals: new Set(goals.map((goal) => goal.goalId)),
    sessions: new Set((sessions ?? []).map((session) => session.sessionId)),
    fleets: fleetSet,
  })
}
