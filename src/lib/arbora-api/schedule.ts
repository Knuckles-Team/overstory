/**
 * Browser adapter for the Arbora schedule reader (`schedule.tasks.read`): the
 * windows of the caller's schedules in one range of at most 31 days, and the
 * ticks already recorded in it.
 */
import { z } from 'zod'
import { callServed, type ServedReply } from './served'

const entrySchema = z.object({ schedule_id: z.string(), at_ms: z.number(), agent_id: z.string() })
const logSchema = z.object({ schedule_id: z.string(), at_ms: z.number(), outcome: z.string() })
const readSchema = z.object({ value: z.object({ entries: z.array(entrySchema), logs: z.array(logSchema) }) })

export type ScheduleWindow = z.infer<typeof entrySchema>
export type ScheduleTick = z.infer<typeof logSchema>
export type ScheduleCalendar = z.infer<typeof readSchema>['value']

/** Read the calendar from `from` up to `to`. */
export async function readScheduleCalendar(
  from: Date,
  to: Date,
  signal?: AbortSignal,
): Promise<ServedReply<ScheduleCalendar>> {
  const params = { from: from.toISOString(), to: to.toISOString() }
  const reply = await callServed('schedule.tasks.read', params, readSchema, { signal })
  return reply.kind === 'ready' ? { kind: 'ready', result: reply.result.value } : reply
}
