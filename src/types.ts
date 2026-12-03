export interface ConversationEntry {
  id: string
  firstMessage?: string
  timestamp: number
}

/**
 * One goal-session-fleet link. Every identifier is one Arbora returned: the
 * goal from `agents.goals.list`, the session from `sessions.browse`, the fleet
 * server from `fleet.status` (OVERSTORY-APPS-R006.1).
 */
export interface GoalLink {
  goalId: string
  sessionId: string | null
  fleetId: string | null
}
