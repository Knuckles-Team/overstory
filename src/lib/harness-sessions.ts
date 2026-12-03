/**
 * Unified harness sessions over the Arbora session operations
 * (OVERSTORY-APPS-R006.4). Arbora serves the host manifest, discovery progress,
 * bounded browse and search, and the cost total. The engine owns the index.
 * This module keeps the served evidence with every page and builds no index and
 * no metric of its own: a missing cost stays missing and never becomes zero.
 */
import { z } from 'zod'
import { invoke } from '@/lib/arbora-api/invoke'

const SYNC_STATES = z.string().min(1)

const manifestSchema = z.object({
  schema_version: z.number().int().min(1),
  harnesses: z.array(
    z.object({
      harness_id: z.string().min(1),
      server: z.string().min(1),
      sync_state: SYNC_STATES,
      records: z.number().int().min(0).nullish(),
      last_job_id: z.string().nullish(),
    }),
  ),
})

const discoverySchema = z.object({
  discovery: z.array(
    z.object({
      schema_version: z.number().int().min(1),
      harness_id: z.string().min(1),
      state: z.enum(['not_started', 'queued', 'running', 'completed', 'failed']),
      reason: z.string().nullish(),
      indexed_session_revision: z.number().int().min(0).nullish(),
    }),
  ),
})

const coverageSchema = z.object({
  index_revision: z.number().int().min(0),
  declared: z.number().int().min(0),
  received: z.number().int().min(0),
  indexed: z.number().int().min(0),
  unavailable: z.number().int().min(0),
  pending: z.number().int().min(0),
  watermark: z.string(),
})

const pageSchema = z.object({
  summary: coverageSchema.nullish(),
  sessions: z.array(
    z.object({
      harness_id: z.string().min(1),
      source_session_id: z.string().min(1),
      status: z.string(),
      reason: z.string().nullish(),
      run_trace_id: z.string().nullish(),
      end_ms: z.number().int().min(0).nullish(),
      source_sequence: z.number().int().min(0),
    }),
  ),
  next_cursor: z.string().nullish(),
  partial: z.boolean(),
})

const costSchema = z.object({
  status: z.enum(['measured', 'unknown']),
  reason: z.string().nullish(),
  amount_minor: z.number().int().min(0).nullish(),
  currency: z.string().nullish(),
  unit: z.literal('minor'),
  accounting_revision: z.string().nullish(),
  coverage: coverageSchema,
})

/** One harness the host declares, with its connector sync state. */
export interface HarnessManifestEntry {
  harnessId: string
  server: string
  syncState: string
  records: number | null
}

/** Source harness, source session, tenant and the authoritative indexed revision. */
export interface HarnessSessionId {
  harnessId: string
  sourceSessionId: string
  tenant: string | null
  indexRevision: number | null
}

export interface DiscoveryEntry {
  harnessId: string
  state: 'not_started' | 'queued' | 'running' | 'completed' | 'failed'
  reason: string | null
  indexedRevision: number | null
}

export interface SessionCoverage {
  indexRevision: number
  declared: number
  received: number
  indexed: number
  unavailable: number
  pending: number
  watermark: string
}

export interface HarnessSession {
  id: HarnessSessionId
  status: string
  reason: string | null
  runTraceId: string | null
  endMs: number | null
}

/** A result page with the evidence the read returned. */
export interface SessionPage {
  sessions: HarnessSession[]
  /** Absent on a page after the first: the read gives no summary there. */
  coverage: SessionCoverage | null
  nextCursor: string | null
  partial: boolean
  window: { fromMs: number | null; toMs: number | null }
}

export type SessionCost =
  | {
      status: 'measured'
      amountMinor: number | null
      currency: string | null
      unit: 'minor'
      coverage: SessionCoverage
    }
  | { status: 'unknown'; reason: string; coverage: SessionCoverage }

export interface SessionQuery {
  text?: string
  harnessId?: string
  fromMs?: number
  toMs?: number
  cursor?: string
  pageSize?: number
}

function toCoverage(c: z.infer<typeof coverageSchema>): SessionCoverage {
  return {
    indexRevision: c.index_revision,
    declared: c.declared,
    received: c.received,
    indexed: c.indexed,
    unavailable: c.unavailable,
    pending: c.pending,
    watermark: c.watermark,
  }
}

export async function readHarnessManifest(signal?: AbortSignal): Promise<HarnessManifestEntry[]> {
  const manifest = await invoke('harnesses.manifest', {}, manifestSchema, { signal })
  return manifest.harnesses.map((h) => ({
    harnessId: h.harness_id,
    server: h.server,
    syncState: h.sync_state,
    records: h.records ?? null,
  }))
}

export async function readDiscovery(signal?: AbortSignal): Promise<DiscoveryEntry[]> {
  const status = await invoke('harnesses.discovery.status', {}, discoverySchema, { signal })
  return status.discovery.map((d) => ({
    harnessId: d.harness_id,
    state: d.state,
    reason: d.reason ?? null,
    indexedRevision: d.indexed_session_revision ?? null,
  }))
}

function filterParams(query: SessionQuery): Record<string, unknown> {
  const params: Record<string, unknown> = {}
  if (query.harnessId) params.harness_id = query.harnessId
  if (query.fromMs !== undefined) params.from_ms = query.fromMs
  if (query.toMs !== undefined) params.to_ms = query.toMs
  return params
}

/** Browse, or search when `text` is given. `tenant` is the signed-in session's tenant. */
export async function readSessionPage(
  query: SessionQuery,
  tenant: string | null,
  signal?: AbortSignal,
): Promise<SessionPage> {
  const params: Record<string, unknown> = { ...filterParams(query), page_size: query.pageSize ?? 25 }
  if (query.cursor) params.cursor = query.cursor
  const text = query.text?.trim()
  if (text) params.text = text
  const page = await invoke(text ? 'sessions.search' : 'sessions.browse', params, pageSchema, { signal })
  const coverage = page.summary ? toCoverage(page.summary) : null
  return {
    sessions: page.sessions.map((s) => ({
      id: {
        harnessId: s.harness_id,
        sourceSessionId: s.source_session_id,
        tenant,
        indexRevision: coverage?.indexRevision ?? null,
      },
      status: s.status,
      reason: s.reason ?? null,
      runTraceId: s.run_trace_id ?? null,
      endMs: s.end_ms ?? null,
    })),
    coverage,
    nextCursor: page.next_cursor ?? null,
    partial: page.partial,
    window: { fromMs: query.fromMs ?? null, toMs: query.toMs ?? null },
  }
}

/** The cross-session cost total. A cost the engine did not measure is `unknown`, never zero. */
export async function readSessionCost(query: SessionQuery, signal?: AbortSignal): Promise<SessionCost> {
  const cost = await invoke('sessions.costs', filterParams(query), costSchema, { signal })
  const coverage = toCoverage(cost.coverage)
  if (cost.status === 'unknown') return { status: 'unknown', reason: cost.reason ?? 'unknown', coverage }
  return {
    status: 'measured',
    amountMinor: cost.amount_minor ?? null,
    currency: cost.currency ?? null,
    unit: cost.unit,
    coverage,
  }
}
