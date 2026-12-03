/**
 * Bookmark meaning search, relationships and export through the served `bookmarks.*` operations
 * (OVERSTORY-APPS-R036). The engine owns the semantic index and the relations. Each answer carries
 * a binding of one index generation and one graph snapshot. This module parses the answers, joins
 * a search to its relations only when both read the same binding, and builds exports from the
 * rendered rows alone.
 */
import { z } from 'zod'
import { callServed, type ServedReply } from '@/lib/arbora-api/served'

export const BOOKMARK_SEARCH_OP = 'bookmarks.search'
export const BOOKMARK_RELATIONSHIPS_OP = 'bookmarks.relationships'
export const BOOKMARK_EXPORT_FORMAT_REVISION = 1
/** The engine refusals that mean the semantic index cannot answer this query. */
export const BOOKMARK_INDEX_REFUSALS = [
  'BOOKMARK_INDEX_STALE',
  'BOOKMARK_REVISION_MISMATCH',
  'BOOKMARK_POLICY_INVALID',
  'BOOKMARK_LIMIT_EXCEEDED',
  'BOOKMARK_RESPONSE_TOO_LARGE',
] as const
export const BINDING_MISMATCH = 'BINDING_MISMATCH'

const revision = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER)

export const bookmarkBindingSchema = z
  .object({ index_revision: revision, graph_snapshot_revision: revision, source_ids: z.array(z.string()).optional() })
  .loose()
export type BookmarkBinding = z.infer<typeof bookmarkBindingSchema>

export const bookmarkHitSchema = z
  .object({
    id: z.string().min(1).max(512),
    score: z.number(),
    source_id: z.string().min(1).max(512),
    provenance: z.record(z.string(), z.unknown()).nullish(),
    unknown_keys: z.array(z.string()).nullish(),
    cursor: z.string().nullish(),
  })
  .loose()
export type BookmarkHit = z.infer<typeof bookmarkHitSchema>

export const bookmarkEdgeSchema = z
  .object({
    source_node_id: z.string().min(1),
    target_node_id: z.string().min(1),
    relationship: z.string().min(1),
    provenance: z.record(z.string(), z.unknown()).nullish(),
    cursor: z.string().nullish(),
  })
  .loose()
export type BookmarkEdge = z.infer<typeof bookmarkEdgeSchema>

const searchReadSchema = z.object({
  value: z.object({ hits: z.array(bookmarkHitSchema).max(200), binding: bookmarkBindingSchema }).loose(),
})
const relationsReadSchema = z.object({
  value: z.object({ edges: z.array(bookmarkEdgeSchema).max(1000), binding: bookmarkBindingSchema }).loose(),
})

export interface BookmarkQuery {
  /** The caller supplies the embedding. Arbora embeds nothing. */
  embedding: readonly number[]
  sourceIds: readonly string[]
}

/** What an answer is bound to. Search, relations and export of one answer share it. */
export interface BookmarkEvidence {
  /** The pinned graph snapshot the query read. */
  queryRevision: number
  /** The semantic index generation the query read. */
  indexGeneration: number
  sourceIds: readonly string[]
}

/** Meaning-based hits. Authorized relationships stay a separate field, never merged into a hit. */
export interface BookmarkAnswer {
  hits: BookmarkHit[]
  relationships: BookmarkEdge[] | null
  evidence: BookmarkEvidence
}

export const evidenceOf = (binding: BookmarkBinding, sourceIds: readonly string[] = []): BookmarkEvidence => ({
  queryRevision: binding.graph_snapshot_revision,
  indexGeneration: binding.index_revision,
  sourceIds: binding.source_ids ?? sourceIds,
})

/** Search the named bookmark sources by meaning. */
export const readBookmarkSearch = (query: BookmarkQuery, signal?: AbortSignal): Promise<ServedReply<BookmarkAnswer>> =>
  callServed(BOOKMARK_SEARCH_OP, { query_embedding: query.embedding, source_ids: query.sourceIds }, searchReadSchema, {
    signal,
  }).then((reply) =>
    reply.kind === 'ready'
      ? {
          kind: 'ready',
          result: {
            hits: reply.result.value.hits,
            relationships: null,
            evidence: evidenceOf(reply.result.value.binding, query.sourceIds),
          },
        }
      : reply,
  )

const sameScope = (a: BookmarkEvidence, binding: BookmarkBinding): boolean =>
  a.queryRevision === binding.graph_snapshot_revision && a.indexGeneration === binding.index_revision

/** Read the relations of the hits and attach them only when they read the answer's own binding. */
export async function readBookmarkRelationships(
  answer: BookmarkAnswer,
  signal?: AbortSignal,
): Promise<ServedReply<BookmarkAnswer>> {
  const reply = await callServed(
    BOOKMARK_RELATIONSHIPS_OP,
    { node_ids: answer.hits.map((hit) => hit.id) },
    relationsReadSchema,
    { signal },
  )
  if (reply.kind !== 'ready') return reply
  if (!sameScope(answer.evidence, reply.result.value.binding)) return { kind: 'error', code: BINDING_MISMATCH }
  return { kind: 'ready', result: { ...answer, relationships: reply.result.value.edges } }
}

export interface BookmarkRefusal {
  status: 'unavailable' | 'blocked'
  reason: string
}

/** The reason a non-ready reply shows. A refusal never carries a hit count or a relation. */
export function bookmarkRefusal(reply: Exclude<ServedReply<unknown>, { kind: 'ready' }>): BookmarkRefusal {
  if (reply.kind === 'denied') return { status: 'blocked', reason: 'You may not read these bookmarks.' }
  if (reply.kind === 'unavailable')
    return { status: 'unavailable', reason: 'The semantic index is not served, so nothing is shown.' }
  if ((BOOKMARK_INDEX_REFUSALS as readonly string[]).includes(reply.code))
    return { status: 'unavailable', reason: `The semantic index cannot answer this query (${reply.code}).` }
  if (reply.kind === 'error' && reply.code === BINDING_MISMATCH)
    return { status: 'unavailable', reason: 'Relations and hits read different index generations, so none are shown.' }
  return { status: 'unavailable', reason: 'The bookmark read did not complete.' }
}

export type BookmarkExportFormat = 'csv' | 'json'

export interface BookmarkExport {
  format: BookmarkExportFormat
  mime: string
  filename: string
  content: string
  rows: number
  evidence: BookmarkEvidence & { formatRevision: number; contentDigest: string }
}

const FORMULA_START = /^[=+\-@\t\r]/
const CSV_COLUMNS = ['id', 'score', 'source_id', 'provenance_json', 'metadata_json'] as const

/** One CSV cell. A formula-like start gets a quote, and delimiters are quoted. */
export function csvCell(value: string | number): string {
  const raw = String(value)
  const text = FORMULA_START.test(raw) ? `'${raw}` : raw
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

const hitRow = (hit: BookmarkHit): string =>
  [
    hit.id,
    hit.score,
    hit.source_id,
    JSON.stringify(hit.provenance ?? {}),
    JSON.stringify({ unknown_keys: hit.unknown_keys ?? [], cursor: hit.cursor ?? null }),
  ]
    .map(csvCell)
    .join(',')

export const hitsToCsv = (hits: readonly BookmarkHit[]): string =>
  [CSV_COLUMNS.join(','), ...hits.map(hitRow)].join('\n') + '\n'

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

/**
 * Build a download from the rows the person sees. It takes no query, so it cannot read or widen the
 * scope. The evidence names the snapshot, the index generation, the format and the content digest.
 */
export async function buildBookmarkExport(
  rendered: readonly BookmarkHit[],
  format: BookmarkExportFormat,
  evidence: BookmarkEvidence,
): Promise<BookmarkExport> {
  const content = format === 'csv' ? hitsToCsv(rendered) : JSON.stringify(rendered, null, 2)
  return {
    format,
    mime: format === 'csv' ? 'text/csv' : 'application/json',
    filename: `bookmarks-r${evidence.queryRevision}-i${evidence.indexGeneration}.${format}`,
    content,
    rows: rendered.length,
    evidence: {
      ...evidence,
      formatRevision: BOOKMARK_EXPORT_FORMAT_REVISION,
      contentDigest: await sha256Hex(content),
    },
  }
}
