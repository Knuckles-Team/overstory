/** The engine side of the admin console: graphs, node counts and backups (OVERSTORY-API-R012.12). */
import { z } from 'zod'
import { invoke } from './invoke'

const graphPageSchema = z.object({
  value: z.object({
    graphs: z.array(
      z.object({ graph_iri: z.string(), tenant_id: z.string(), commons: z.boolean(), lifecycle: z.string() }),
    ),
    next_cursor: z.string().nullish(),
  }),
})
export type ReadableGraph = z.infer<typeof graphPageSchema>['value']['graphs'][number]

/** The graphs this person may read, one page at a time. */
export async function readableGraphs(cursor: string | null, signal?: AbortSignal) {
  const { value } = await invoke('tenants.graphs.list', cursor ? { cursor } : {}, graphPageSchema, { signal })
  return { graphs: value.graphs, next: value.next_cursor ?? null }
}

const statsSchema = z.object({
  value: z.object({
    node_count: z.number(),
    by_source: z.array(z.object({ source: z.string(), node_count: z.number() })),
  }),
})
export type NodeCounts = z.infer<typeof statsSchema>['value']

export async function nodeCounts(signal?: AbortSignal): Promise<NodeCounts> {
  return (await invoke('graph.stats.read', {}, statsSchema, { signal })).value
}

const backupSchema = z.object({ value: z.object({ backup_id: z.string(), status: z.string() }) })
export type BackupReceipt = z.infer<typeof backupSchema>['value']

export async function startBackup(label: string): Promise<BackupReceipt> {
  return (await invoke('ops.backup', { label }, backupSchema, { idempotencyKey: crypto.randomUUID() })).value
}
