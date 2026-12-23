import type { workApi } from '@/lib/work-workspace'

type WorkTask = Awaited<ReturnType<typeof workApi.getTask>>

/** A task with every field that arbora's answer has, and `given` in place of its own. */
export function workTask(given: { id: string; status?: { state: string } } & Record<string, unknown>): WorkTask {
  return {
    agentId: null,
    step: 0,
    updatedAtMs: null,
    ...given,
    status: { state: 'active', errorCode: null, ...given.status },
  } as WorkTask
}
