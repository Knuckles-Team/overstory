/**
 * Browser adapter for the Arbora memory operations (`memory.list`,
 * `memory.write`, `memory.delete`). OVERSTORY-API-R012: replaces the host's
 * `/api/enhanced/graph/memory` routes, which only forwarded to these
 * operations.
 */
import { z } from 'zod'
import { invoke } from './invoke'

const memoryResultSchema = z.object({}).loose()

/** Create or replace one memory entry under the caller's own principal. */
export async function writeMemory(key: string, value: Record<string, unknown>): Promise<void> {
  await invoke('memory.write', { key, value }, memoryResultSchema, { idempotencyKey: crypto.randomUUID() })
}

/** Delete one memory entry under the caller's own principal. */
export async function deleteMemory(key: string): Promise<void> {
  await invoke('memory.delete', { key }, memoryResultSchema, { idempotencyKey: crypto.randomUUID() })
}

const PAGE = 200
const MAX_PAGES = 25
const listSchema = z.object({
  value: z.object({
    entries: z.array(z.object({ key: z.string(), value: z.unknown() }).loose()),
    next_cursor: z.string().nullish(),
  }),
})

export interface MemoryEntry {
  id: string
  content: string
  importance: number
  tags: string[]
  /** An ISO time, or null when the writer stored none. */
  created_at: string | null
  /** Everything the entry holds, so that an edit keeps what this page does not show. */
  stored: Record<string, unknown>
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Other programs write entries too; what they left out has a stated default, and no entry hides another. */
function memoryEntry(key: string, value: unknown): MemoryEntry {
  const stored = isRecord(value) ? value : { content: value }
  const { content, importance, tags, created_at: created } = stored
  return {
    id: key,
    content: typeof content === 'string' ? content : JSON.stringify(isRecord(value) ? value : (content ?? '')),
    importance: typeof importance === 'number' && importance >= 0 && importance <= 1 ? importance : 0.5,
    tags: Array.isArray(tags) ? tags.filter((tag) => typeof tag === 'string') : [],
    created_at: typeof created === 'string' && !Number.isNaN(Date.parse(created)) ? created : null,
    stored,
  }
}

/** The caller's own memory entries. */
export async function listMemories(signal?: AbortSignal): Promise<MemoryEntry[]> {
  const entries: MemoryEntry[] = []
  let cursor: string | null | undefined
  for (let page = 0; page < MAX_PAGES; page++) {
    const { value } = await invoke('memory.list', { limit: PAGE, ...(cursor ? { cursor } : {}) }, listSchema, {
      signal,
    })
    entries.push(...value.entries.map((entry) => memoryEntry(entry.key, entry.value)))
    cursor = value.next_cursor
    if (!cursor) break
  }
  return entries
}
