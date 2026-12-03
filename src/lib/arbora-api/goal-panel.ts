/**
 * Browser adapter for the three Arbora reads behind the goal panel:
 * `agents.goals.list`, `sessions.browse` and `fleet.status`. Each read stays
 * independent so one refusal never hides the other two. The goal record is the
 * engine's `AgentGoal`: `goal_id`, `title`, `run_id`, `state`, `created_ms`.
 */
import { z } from 'zod'
import { invoke } from './invoke'

const goalSchema = z
  .object({
    goal_id: z.string().min(1),
    title: z.string(),
    run_id: z.string().min(1).nullish(),
    state: z.string(),
  })
  .loose()
const goalsSchema = z.object({ value: z.object({ goals: z.array(goalSchema) }).loose() })
const sessionsSchema = z.object({
  sessions: z.array(
    z
      .object({
        harness_id: z.string().min(1),
        source_session_id: z.string().min(1),
        status: z.string(),
        run_trace_id: z.string().min(1).nullish(),
      })
      .loose(),
  ),
  partial: z.boolean(),
})
const fleetsSchema = z.object({ value: z.object({ children: z.record(z.string(), z.unknown()) }).loose() })

export interface GoalRecord {
  goalId: string
  title: string
  runId: string | null
  state: string
}

export interface SessionRecord {
  sessionId: string
  harnessId: string
  runTraceId: string | null
}

export async function readGoals(): Promise<GoalRecord[]> {
  const reply = await invoke('agents.goals.list', { limit: 50 }, goalsSchema)
  return reply.value.goals.map((g) => ({ goalId: g.goal_id, title: g.title, runId: g.run_id ?? null, state: g.state }))
}

export async function readSessions(): Promise<{ sessions: SessionRecord[]; partial: boolean }> {
  const page = await invoke('sessions.browse', { page_size: 100 }, sessionsSchema)
  return {
    sessions: page.sessions.map((s) => ({
      sessionId: s.source_session_id,
      harnessId: s.harness_id,
      runTraceId: s.run_trace_id ?? null,
    })),
    partial: page.partial,
  }
}

export async function readFleetIds(): Promise<string[]> {
  return Object.keys((await invoke('fleet.status', {}, fleetsSchema)).value.children).sort()
}
