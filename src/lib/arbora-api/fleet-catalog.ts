/**
 * Browser adapter for the Arbora fleet operations the tools page uses: the
 * connected servers, one server's tools, the skills and workflows of the
 * catalog, and registering, changing or removing a server.
 */
import { z } from 'zod'
import type { Page } from '@/components/served/PagedList'
import { callServed, type ServedReply } from './served'

const PAGE = 100

const serverSchema = z.object({
  name: z.string(),
  reachable: z.boolean(),
  tool_count: z.number(),
  description: z.string().default(''),
  probe_error: z.string().nullish(),
})
const toolSchema = z.object({ name: z.string(), description: z.string().default(''), verb: z.string().nullish() })
const itemSchema = z.object({
  id: z.string(),
  kind: z.string(),
  name: z.string(),
  description: z.string().default(''),
  server: z.string().nullish(),
})
const serversReply = z.object({
  value: z.object({ servers: z.array(serverSchema), total: z.number(), next_cursor: z.string().nullish() }),
})
const toolsReply = z.object({ value: z.object({ tools: z.array(toolSchema), next_cursor: z.string().nullish() }) })
const itemsReply = z.object({ value: z.object({ items: z.array(itemSchema), next_cursor: z.string().nullish() }) })
const configReply = z.object({ value: z.looseObject({ url: z.string(), transport: z.string().nullish() }) })
const writeReply = z.object({ value: z.looseObject({ name: z.string() }) })

export type FleetServer = z.infer<typeof serverSchema>
export type FleetTool = z.infer<typeof toolSchema>
export type CatalogItem = z.infer<typeof itemSchema>
function paged<V, T>(
  reply: ServedReply<{ value: V }>,
  rows: (value: V) => T[],
  next: (value: V) => string | null,
): ServedReply<Page<T>> {
  if (reply.kind !== 'ready') return reply
  return { kind: 'ready', result: { rows: rows(reply.result.value), next: next(reply.result.value) } }
}

const at = (cursor: string | null) => (cursor === null ? {} : { cursor })

export async function listServers(query: string, cursor: string | null, signal?: AbortSignal) {
  const reply = await callServed('fleet.servers', { query, limit: PAGE, ...at(cursor) }, serversReply, { signal })
  return paged(
    reply,
    (value) => value.servers,
    (value) => value.next_cursor ?? null,
  )
}

export async function listServerTools(server: string, cursor: string | null) {
  const reply = await callServed('fleet.tools', { server, limit: PAGE, ...at(cursor) }, toolsReply)
  return paged(
    reply,
    (value) => value.tools,
    (value) => value.next_cursor ?? null,
  )
}

export async function listSkillsAndWorkflows(query: string, cursor: string | null, signal?: AbortSignal) {
  const params = { kinds: ['skill', 'workflow'], query, limit: PAGE, ...at(cursor) }
  const reply = await callServed('fleet.catalog.list', params, itemsReply, { signal })
  return paged(
    reply,
    (value) => value.items,
    (value) => value.next_cursor ?? null,
  )
}

export interface ServerConfig {
  url: string
  transport?: string
}

export async function readServerConfig(name: string): Promise<ServedReply<ServerConfig>> {
  const reply = await callServed('fleet.servers.config.get', { name }, configReply)
  if (reply.kind !== 'ready') return reply
  const { url, transport } = reply.result.value
  return { kind: 'ready', result: { url, ...(transport ? { transport } : {}) } }
}

const write = (op: string, params: Record<string, unknown>) =>
  callServed(op, params, writeReply, { idempotencyKey: crypto.randomUUID() })

export const registerServer = (name: string, config: ServerConfig) => write('fleet.servers.register', { name, config })
export const updateServer = (name: string, config: ServerConfig) => write('fleet.servers.update', { name, config })
export const removeServer = (name: string) => write('fleet.servers.remove', { name })

/** Why a write did not happen, in words. */
export function writeFailure(reply: ServedReply<unknown>): string {
  if (reply.kind === 'pending')
    return 'This needs your confirmation, and this page cannot ask for it yet. Nothing was changed.'
  if (reply.kind === 'denied') return 'You may not change the servers. Nothing was changed.'
  if (reply.kind === 'unavailable') return 'Changing servers is not served here yet. Nothing was changed.'
  return reply.kind === 'error' ? `Nothing was changed (${reply.code}).` : ''
}

/** How many servers are configured. */
export async function countServers(signal?: AbortSignal): Promise<ServedReply<number>> {
  const reply = await callServed('fleet.servers', { limit: 1 }, serversReply, { signal })
  return reply.kind === 'ready' ? { kind: 'ready', result: reply.result.value.total } : reply
}
