/**
 * Typed goal-session-fleet link parser (OVERSTORY-APPS-R006.1). A link is built
 * only from identifiers Arbora returned. A session or fleet identifier that the
 * served lists do not hold is rejected; no link is guessed.
 */
import { z } from 'zod'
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

/** Parse one goal record into a link, or return null when any identifier is unknown. */
export function parseGoalLink(candidate: unknown, known: KnownIdentifiers): GoalLink | null {
  const parsed = candidateSchema.safeParse(candidate)
  if (!parsed.success) return null
  const { goal_id: goalId, session_id: sessionId = null, fleet_id: fleetId = null } = parsed.data
  if (!known.goals.has(goalId)) return null
  if (sessionId !== null && !known.sessions.has(sessionId)) return null
  if (fleetId !== null && !known.fleets.has(fleetId)) return null
  return { goalId, sessionId, fleetId }
}

/** Parse every goal record; records that fail are dropped, never repaired. */
export function parseGoalLinks(candidates: readonly unknown[], known: KnownIdentifiers): GoalLink[] {
  const links: GoalLink[] = []
  for (const candidate of candidates) {
    const link = parseGoalLink(candidate, known)
    if (link) links.push(link)
  }
  return links
}
