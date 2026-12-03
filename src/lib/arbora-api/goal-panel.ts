/**
 * Browser adapter for the three Arbora reads behind the goal panel:
 * `agents.goals.list`, `sessions.browse` and `fleet.status`. Each read stays
 * independent so one refusal never hides the other two.
 */
import { z } from 'zod'
import { invoke } from './invoke'

const goalsSchema = z.object({ value: z.object({ goals: z.array(z.record(z.string(), z.unknown())) }).loose() })
const sessionsSchema = z.object({
  sessions: z.array(
    z.object({ harness_id: z.string(), source_session_id: z.string().min(1), status: z.string() }).loose(),
  ),
  partial: z.boolean(),
})
const fleetsSchema = z.object({ value: z.object({ children: z.record(z.string(), z.unknown()) }).loose() })

export interface GoalRecord extends Record<string, unknown> {
  goal_id?: unknown
}

export async function readGoals(): Promise<GoalRecord[]> {
  return (await invoke('agents.goals.list', { limit: 50 }, goalsSchema)).value.goals
}

export async function readSessionIds(): Promise<{ ids: string[]; partial: boolean }> {
  const page = await invoke('sessions.browse', { page_size: 100 }, sessionsSchema)
  return { ids: page.sessions.map((s) => s.source_session_id), partial: page.partial }
}

export async function readFleetIds(): Promise<string[]> {
  return Object.keys((await invoke('fleet.status', {}, fleetsSchema)).value.children).sort()
}
