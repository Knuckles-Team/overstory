/**
 * Viewport bins for large sources through the served `graph.viewport.bins` and
 * `graph.selection.resolve` operations (OVERSTORY-APPS-R001.2, OVERSTORY-APPS-R033).
 *
 * The engine bins and selects against its own index. This module sends one viewport, checks the
 * answer against the owner limits and the request, and keeps scatter bins and line columns as
 * distinct variants. It never downloads a source, never joins across a declared gap and never calls
 * a bin summary an exact point.
 */
import { z } from 'zod'
import { callServed, type ServedReply } from '@/lib/arbora-api/served'

export const VIEWPORT_BINS_OP = 'graph.viewport.bins'
export const SELECTION_RESOLVE_OP = 'graph.selection.resolve'
export const LIMITS_UNAVAILABLE = 'No owner bin and byte limits are published, so the chart is not drawn.'
export const STALE_VIEWPORT = 'STALE_VIEWPORT'
export const LIMIT_EXCEEDED = 'LIMIT_EXCEEDED'

const uint = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER)
const positiveInt = z.number().int().positive().max(Number.MAX_SAFE_INTEGER)

export const viewportRequestSchema = z
  .object({
    source_id: z.string().min(1).max(256),
    source_revision: uint.nullish(),
    kind: z.enum(['scatter', 'line']),
    x_axis: z.string().min(1).max(128),
    y_axis: z.string().min(1).max(128),
    units: z.string().max(64).default(''),
    filter_digest: z.string().max(128).default(''),
    domain: z.object({ x_min: z.number(), x_max: z.number(), y_min: z.number(), y_max: z.number() }).strict(),
    pixel_width: positiveInt.max(16384),
    pixel_height: positiveInt.max(16384),
    binning_revision: uint,
    byte_ceiling: positiveInt,
  })
  .strict()
export type ViewportRequest = z.infer<typeof viewportRequestSchema>

const scatterBin = z
  .object({ id: uint, count: uint, x_min: z.number(), x_max: z.number(), y_min: z.number(), y_max: z.number() })
  .loose()
const lineBin = z
  .object({
    col: uint,
    first: z.number(),
    last: z.number(),
    min: z.number(),
    max: z.number(),
    count: uint,
    gap_before: z.boolean(),
  })
  .loose()

const binsSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('scatter'), bins: z.array(scatterBin) }),
  z.object({ kind: z.literal('line'), bins: z.array(lineBin) }),
])

const resultSchema = z.object({
  value: z
    .object({
      bins: binsSchema,
      source_revision: uint,
      viewport: z
        .object({
          domain: z.object({ x_min: z.number(), x_max: z.number(), y_min: z.number(), y_max: z.number() }),
          pixel_width: uint,
          pixel_height: uint,
        })
        .loose(),
      binning_revision: uint,
      source_cardinality: uint,
      query_digest: z.string().min(1),
    })
    .loose(),
})

export type ScatterBin = z.infer<typeof scatterBin>
export type LineBin = z.infer<typeof lineBin>

/** The owner limits and the formula revision they come from. Absent means no chart. */
export interface OwnerLimits {
  formulaRevision: string
  maxBins: number
  maxBytes: number
}

export function readOwnerLimits(input: unknown): OwnerLimits | null {
  const parsed = z
    .object({
      formulaRevision: z.string().min(1),
      maxBins: z.number().int().positive(),
      maxBytes: z.number().int().positive(),
    })
    .strict()
    .safeParse(input)
  return parsed.success ? parsed.data : null
}

export interface ViewportEvidence {
  formulaRevision: string
  binningRevision: number
  pixelWidth: number
  pixelHeight: number
  sourceCardinality: number
  sourceRevision: number
  bins: number
  bytes: number
  queryDigest: string
}

export type ViewportBins =
  | { kind: 'scatter'; bins: ScatterBin[]; evidence: ViewportEvidence }
  | { kind: 'line'; bins: LineBin[]; evidence: ViewportEvidence }

const sameDomain = (a: ViewportRequest['domain'], b: ViewportRequest['domain']) =>
  a.x_min === b.x_min && a.x_max === b.x_max && a.y_min === b.y_min && a.y_max === b.y_max

function staleReason(request: ViewportRequest, value: z.infer<typeof resultSchema>['value']): boolean {
  const { viewport } = value
  return (
    (request.source_revision != null && value.source_revision !== request.source_revision) ||
    value.binning_revision !== request.binning_revision ||
    value.bins.kind !== request.kind ||
    viewport.pixel_width !== request.pixel_width ||
    viewport.pixel_height !== request.pixel_height ||
    !sameDomain(viewport.domain, request.domain)
  )
}

const byteLength = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).length

/**
 * Read one viewport. The request is refused before transport when its ceiling is above the owner's.
 * A reply for another viewport, revision or kind is stale. A reply above a limit is not drawn.
 */
export async function readViewportBins(
  request: ViewportRequest,
  limits: OwnerLimits | null,
  signal?: AbortSignal,
): Promise<ServedReply<ViewportBins>> {
  const valid = viewportRequestSchema.safeParse(request)
  if (limits === null || !valid.success || request.byte_ceiling > limits.maxBytes)
    return { kind: 'error', code: limits === null ? 'LIMITS_ABSENT' : 'INVALID_REQUEST' }
  const reply = await callServed(VIEWPORT_BINS_OP, { request, max_bins: limits.maxBins }, resultSchema, { signal })
  if (reply.kind !== 'ready') return reply
  const value = reply.result.value
  if (staleReason(request, value)) return { kind: 'error', code: STALE_VIEWPORT }
  const bytes = byteLength(reply.result)
  if (value.bins.bins.length > limits.maxBins || bytes > limits.maxBytes)
    return { kind: 'error', code: LIMIT_EXCEEDED }
  const evidence: ViewportEvidence = {
    formulaRevision: limits.formulaRevision,
    binningRevision: value.binning_revision,
    pixelWidth: value.viewport.pixel_width,
    pixelHeight: value.viewport.pixel_height,
    sourceCardinality: value.source_cardinality,
    sourceRevision: value.source_revision,
    bins: value.bins.bins.length,
    bytes,
    queryDigest: value.query_digest,
  }
  return value.bins.kind === 'scatter'
    ? { kind: 'ready', result: { kind: 'scatter', bins: value.bins.bins, evidence } }
    : { kind: 'ready', result: { kind: 'line', bins: value.bins.bins, evidence } }
}

/** Line columns as runs. A declared gap always starts a new run, so no segment crosses it. */
export function lineRuns(bins: readonly LineBin[]): LineBin[][] {
  const runs: LineBin[][] = []
  for (const bin of bins) {
    const run = runs.at(-1)
    if (run === undefined || bin.gap_before) runs.push([bin])
    else run.push(bin)
  }
  return runs
}

/** The selection token of one rendered bin. It names a bin, never a raw point. */
export function binToken(result: ViewportBins, index: number): Record<string, unknown> | null {
  if (index < 0 || index >= result.bins.length) return null
  const bin = result.bins[index]
  return {
    kind: 'aggregate_bin',
    bin_id: 'id' in bin ? bin.id : bin.col,
    source_revision: result.evidence.sourceRevision,
    index_revision: result.evidence.binningRevision,
    viewport_digest: result.evidence.queryDigest,
  }
}

const selectionSchema = z.object({
  value: z
    .object({
      points: z.array(z.object({ ts: z.number(), values: z.array(z.number()) }).loose()),
      total_count: uint,
      truncated: z.boolean(),
      source_revision: uint,
    })
    .loose(),
})

export interface ResolvedBinSelection {
  /** A bin summary is aggregate. Exact points are only those the producer resolved. */
  precision: 'aggregate'
  points: { ts: number; values: number[] }[]
  totalCount: number
  truncated: boolean
}

/** Resolve a bin token. A reply for another source revision is stale. */
export async function resolveBinSelection(
  request: ViewportRequest,
  token: Record<string, unknown>,
  expectedRevision: number,
  signal?: AbortSignal,
): Promise<ServedReply<ResolvedBinSelection>> {
  const reply = await callServed(SELECTION_RESOLVE_OP, { request, token }, selectionSchema, { signal })
  if (reply.kind !== 'ready') return reply
  const value = reply.result.value
  if (value.source_revision !== expectedRevision) return { kind: 'error', code: STALE_VIEWPORT }
  return {
    kind: 'ready',
    result: {
      precision: 'aggregate',
      points: value.points,
      totalCount: value.total_count,
      truncated: value.truncated,
    },
  }
}
