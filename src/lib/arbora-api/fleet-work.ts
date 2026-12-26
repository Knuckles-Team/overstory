/**
 * What runs now, for the Fleet Supervisor page: the connectors of `fleet.status`
 * and the caller's own agent tasks (OVERSTORY-API-R012.12).
 */
import { z } from 'zod'
import { invoke } from './invoke'

const text = z.string().max(256)
const statusSchema = z.object({
  value: z.object({
    children: z.record(
      z.string(),
      z.object({
        state: text,
        title: text.nullish(),
        breaker: text.nullish(),
        restart_count: z.number().nullish(),
        in_flight: z.number().nullish(),
        queued: z.number().nullish(),
      }),
    ),
  }),
})

export interface ConnectorHealth {
  id: string
  title: string
  state: string
  breaker: string | null
  restarts: number
  inFlight: number
  queued: number
}

export async function connectorHealth(signal?: AbortSignal): Promise<ConnectorHealth[]> {
  const { value } = await invoke('fleet.status', { servers: [] }, statusSchema, { signal })
  return Object.entries(value.children)
    .map(([id, child]) => ({
      id,
      title: child.title ?? id,
      state: child.state,
      breaker: child.breaker ?? null,
      restarts: child.restart_count ?? 0,
      inFlight: child.in_flight ?? 0,
      queued: child.queued ?? 0,
    }))
    .sort((a, b) => a.title.localeCompare(b.title))
}

const taskSchema = z.object({
  task_id: z.string().min(1).max(256),
  agent_id: z.string().nullable(),
  state: z.enum(['queued', 'pending_approval', 'active', 'done', 'failed']),
  error_code: z.string().nullable(),
  run_id: z.string().nullish(),
})
const taskPageSchema = z.object({
  value: z.object({ items: z.array(taskSchema), next_cursor: z.string().nullable() }),
})
export type AgentTask = z.infer<typeof taskSchema>

const PAGE_SIZE = 100
const MOST_PAGES = 5

/** The caller's newest tasks; `more` says that older ones exist and are not listed. */
export async function agentTasks(signal?: AbortSignal): Promise<{ tasks: AgentTask[]; more: boolean }> {
  const tasks: AgentTask[] = []
  let cursor: string | null = null
  for (let page = 0; page < MOST_PAGES; page += 1) {
    const params: Record<string, unknown> = { limit: PAGE_SIZE, ...(cursor ? { cursor } : {}) }
    const { value } = await invoke('agents.tasks.list', params, taskPageSchema, { signal })
    tasks.push(...value.items)
    cursor = value.next_cursor
    if (!cursor) break
  }
  return { tasks, more: cursor !== null }
}

const doneSchema = z.object({ value: z.unknown() })
export type TaskAction = 'pause' | 'resume' | 'cancel'

/** Pause and resume name the run, a cancellation names the task. */
export function changeTask(task: AgentTask, action: TaskAction): Promise<unknown> {
  const params = action === 'cancel' ? { task_id: task.task_id } : { run_id: task.run_id }
  return invoke(`agents.tasks.${action}`, params, doneSchema, { idempotencyKey: crypto.randomUUID() })
}
