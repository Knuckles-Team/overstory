/**
 * Versioned memory files over the Arbora `memory.files.*` operations
 * (OVERSTORY-APPS-R031). The engine owns content, revisions, conflicts and the
 * sync evidence. This module maps the served replies and decides nothing: a
 * missing sync state stays missing, and a refused save carries no head facts.
 */
import { z } from 'zod'
import { ArboraApiError, invoke } from '@/lib/arbora-api/invoke'

export const MEMORY_FILE_KINDS = ['observations', 'reflections', 'profile', 'active_context'] as const
export type MemoryFileKind = (typeof MEMORY_FILE_KINDS)[number]

export const MEMORY_SYNC_STATES = ['in_sync', 'graph_ahead', 'file_ahead', 'conflict', 'unavailable'] as const
export type MemorySyncState = (typeof MEMORY_SYNC_STATES)[number]

/** One distinct label per served state. A missing state is never shown as in sync. */
export const SYNC_STATE_LABELS: Readonly<Record<MemorySyncState, string>> = {
  in_sync: 'In sync',
  graph_ahead: 'Graph ahead',
  file_ahead: 'File ahead',
  conflict: 'Conflict',
  unavailable: 'Unavailable',
}

export const SYNC_STATE_MISSING_LABEL = 'not available'

export function syncStateLabel(state: MemorySyncState | null): string {
  return state === null ? SYNC_STATE_MISSING_LABEL : SYNC_STATE_LABELS[state]
}

const digestSchema = z.string().regex(/^[0-9a-f]{64}$/)
const headSchema = z
  .object({
    doc_id: z.string().min(1).max(512),
    revision: z.number().int().min(0),
    parent_revision: z.number().int().min(0).nullish(),
    content_digest: digestSchema,
    content_len: z.number().int().min(0).optional(),
    sync_state: z.enum(MEMORY_SYNC_STATES).optional(),
    committed_at: z.string().min(1).max(64).optional(),
  })
  .loose()
type Head = z.infer<typeof headSchema>

/** One authorized document head, mapped from the served snapshot. */
export interface MemoryFile {
  docId: string
  logicalPath: string
  kind: MemoryFileKind | null
  revision: number
  digest: string
  contentLength: number | null
  /** Only the engine's served evidence sets this; absent means not available. */
  syncState: MemorySyncState | null
  /** The commit time the engine returned, or null when it returned none. */
  committedAt: string | null
}

function kindOf(docId: string): MemoryFileKind | null {
  const first = docId.split('/')[0]
  return MEMORY_FILE_KINDS.find((kind) => kind === first) ?? null
}

function fileFromHead(head: Head): MemoryFile {
  return {
    docId: head.doc_id,
    logicalPath: head.doc_id,
    kind: kindOf(head.doc_id),
    revision: head.revision,
    digest: head.content_digest,
    contentLength: head.content_len ?? null,
    syncState: head.sync_state ?? null,
    committedAt: head.committed_at ?? null,
  }
}

const listSchema = z.object({
  value: z.object({ heads: z.array(headSchema), next_cursor: z.string().nullish() }).loose(),
})
const readSchema = z.object({ value: z.object({ content: z.string(), head: headSchema }).loose() })
const outcomeSchema = z.discriminatedUnion('outcome', [
  z.object({ outcome: z.literal('accepted'), head: headSchema, materialized: z.boolean().optional() }).loose(),
  z.object({ outcome: z.literal('resolved'), head: headSchema, materialized: z.boolean().optional() }).loose(),
  z
    .object({ outcome: z.literal('conflict_retained'), candidate_revision: z.number().int().min(0), head: headSchema })
    .loose(),
  z.object({ outcome: z.literal('refused') }).strict(),
])
const saveSchema = z.object({ value: outcomeSchema })

export interface MemoryFilePage {
  files: MemoryFile[]
  nextCursor: string | null
}

export async function listMemoryFiles(
  options: { prefix?: string; cursor?: string; limit?: number; signal?: AbortSignal } = {},
): Promise<MemoryFilePage> {
  const params: Record<string, unknown> = { prefix: options.prefix ?? '', limit: options.limit ?? 50 }
  if (options.cursor !== undefined) params.cursor = options.cursor
  const reply = await invoke('memory.files.list', params, listSchema, { signal: options.signal })
  return { files: reply.value.heads.map(fileFromHead), nextCursor: reply.value.next_cursor ?? null }
}

export interface MemoryFileContent {
  file: MemoryFile
  content: string
}

/** Read the head, or one retained revision when `revision` is given. */
export async function readMemoryFile(
  docId: string,
  options: { revision?: number; signal?: AbortSignal } = {},
): Promise<MemoryFileContent> {
  const params: Record<string, unknown> = { doc_id: docId }
  if (options.revision !== undefined) params.revision = options.revision
  const reply = await invoke('memory.files.read', params, readSchema, { signal: options.signal })
  return { file: fileFromHead(reply.value.head), content: reply.value.content }
}

/** The precondition of a save. Creating where no head exists is explicit. */
export type SavePrecondition = { kind: 'create_absent' } | { kind: 'revision'; revision: number }

export type ResolveChoice = 'keep_head' | 'take_candidate' | 'merged'

export type MemoryFileRequest =
  | { action: 'submit'; docId: string; content: string; precondition: SavePrecondition }
  | {
      action: 'resolve'
      docId: string
      candidateRevision: number
      expectedHeadRevision: number
      resolution: ResolveChoice
      mergedContent?: string
    }

/** What a save returned. `refused` is head-free by construction. */
export type SaveResult =
  | { outcome: 'accepted' | 'resolved'; file: MemoryFile; materialized: boolean | null }
  | { outcome: 'conflict_retained'; file: MemoryFile; candidateRevision: number }
  | { outcome: 'refused' }

export async function sha256Hex(text: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function requestParams(request: MemoryFileRequest): Promise<Record<string, unknown>> {
  if (request.action === 'submit') {
    const params: Record<string, unknown> = {
      action: 'submit',
      doc_id: request.docId,
      content: request.content,
      content_digest: await sha256Hex(request.content),
    }
    if (request.precondition.kind === 'revision') params.expected_revision = request.precondition.revision
    return params
  }
  const params: Record<string, unknown> = {
    action: 'resolve',
    doc_id: request.docId,
    candidate_revision: request.candidateRevision,
    expected_head_revision: request.expectedHeadRevision,
    resolution: request.resolution,
  }
  if (request.resolution === 'merged') {
    const merged = request.mergedContent ?? ''
    params.content = merged
    params.content_digest = await sha256Hex(merged)
  }
  return params
}

/** The idempotency identity is the digest of the exact request, so a retry replays. */
async function idempotencyKeyFor(params: Record<string, unknown>): Promise<string> {
  const sorted = Object.keys(params)
    .sort()
    .map((key) => [key, params[key]])
  return `memfiles-${(await sha256Hex(JSON.stringify(sorted))).slice(0, 48)}`
}

export async function saveMemoryFile(request: MemoryFileRequest): Promise<SaveResult> {
  const params = await requestParams(request)
  const reply = await invoke('memory.files.save', params, saveSchema, {
    idempotencyKey: await idempotencyKeyFor(params),
  })
  const outcome = reply.value
  if (outcome.outcome === 'refused') return { outcome: 'refused' }
  const file = fileFromHead(outcome.head)
  if (outcome.outcome === 'conflict_retained') {
    return { outcome: 'conflict_retained', file, candidateRevision: outcome.candidate_revision }
  }
  return { outcome: outcome.outcome, file, materialized: outcome.materialized ?? null }
}

/** Registered error code and request-local correlation, and nothing else. */
export interface RefusalFacts {
  code: string
  correlation: string | null
}

export function refusalFacts(error: unknown): RefusalFacts | null {
  if (!(error instanceof ArboraApiError)) return null
  const correlation = error.details.correlation_id ?? error.details.request_id
  return { code: error.code, correlation: typeof correlation === 'string' ? correlation : null }
}
