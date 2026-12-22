/**
 * Browser adapter for the Arbora agent library (`agents.library.list`, `.get`
 * and `.delete`, which retires an agent).
 */
import { z } from 'zod'
import type { Page } from '@/components/served/PagedList'
import { callServed, type ServedReply } from './served'

const listedSchema = z.object({
  agent_id: z.string(),
  entry_revision: z.number(),
  lifecycle: z.string(),
  pack_id: z.string().nullish(),
})
const detailSchema = z.object({
  agent_id: z.string(),
  role: z.string(),
  model_identity: z.string(),
  version: z.string(),
  tools: z.array(z.object({ component_id: z.string() })).default([]),
  skills: z.array(z.object({ component_id: z.string() })).default([]),
})
const listReply = z.object({ value: z.object({ items: z.array(listedSchema), next_cursor: z.string().nullish() }) })
const getReply = z.object({ value: z.object({ items: z.array(detailSchema).min(1) }) })
const retireReply = z.object({ value: z.object({ id: z.string(), retired: z.boolean() }) })

export type ListedAgent = z.infer<typeof listedSchema>
export type AgentDetail = z.infer<typeof detailSchema>

export async function listAgents(
  cursor: string | null,
  signal?: AbortSignal,
): Promise<ServedReply<Page<ListedAgent>>> {
  const params = { limit: 50, ...(cursor === null ? {} : { cursor }) }
  const reply = await callServed('agents.library.list', params, listReply, { signal })
  if (reply.kind !== 'ready') return reply
  const { items, next_cursor } = reply.result.value
  return { kind: 'ready', result: { rows: items, next: next_cursor ?? null } }
}

export async function readAgent(id: string): Promise<ServedReply<AgentDetail>> {
  const reply = await callServed('agents.library.get', { id }, getReply)
  return reply.kind === 'ready' ? { kind: 'ready', result: reply.result.value.items[0] } : reply
}

export const retireAgent = (id: string, revision: number) =>
  callServed('agents.library.delete', { id, expected_revision: revision }, retireReply, {
    idempotencyKey: crypto.randomUUID(),
  })
