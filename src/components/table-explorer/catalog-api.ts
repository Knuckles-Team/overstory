/**
 * @file catalog-api.ts
 * @description The column statistics and the search texts of the table explorer, run through
 * `query.sql` (OVERSTORY-API-R012.15). Every identifier comes from the catalog and is quoted; a person's
 * text enters only as an escaped string literal.
 */
import { runSql, sqlName, sqlText } from '@/lib/arbora-api/sql'
import type { ColumnStats, LengthBucket, RelationRef } from './types'

function firstNumber(rows: Record<string, unknown>[], key: string): number | null {
  const raw = rows[0]?.[key]
  if (typeof raw === 'number') return raw
  if (typeof raw === 'string' && raw.trim() !== '') {
    const parsed = Number(raw)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

/** `CASE WHEN length("col") < 8 THEN '<8' ... ELSE '128+' END` over a validated,
 * already-quoted column reference. */
function lengthBucketExpr(quotedCol: string): string {
  const whens = [
    `WHEN length(${quotedCol}) < 8 THEN '<8'`,
    `WHEN length(${quotedCol}) < 32 THEN '8-32'`,
    `WHEN length(${quotedCol}) < 128 THEN '32-128'`,
  ].join(' ')
  return `CASE ${whens} ELSE '128+' END`
}

/** Row count + distinct-count/ratio for one column, via one `COUNT`/`COUNT(DISTINCT)`
 * query over the validated relation+column. */
async function fetchCountStats(
  relation: string,
  quotedCol: string,
): Promise<{ rowCount: number | null; distinctCount: number | null }> {
  const rows = await runSql(
    `SELECT COUNT(*) AS row_count, COUNT(DISTINCT ${quotedCol}) AS distinct_count FROM ${relation}`,
  )
  return { rowCount: firstNumber(rows, 'row_count'), distinctCount: firstNumber(rows, 'distinct_count') }
}

/** Render one sampled cell value as display text — safe for any JSON-scalar-ish value
 * the engine's SQL surface can return, without relying on `String()`'s ambient
 * `[object Object]` fallback for a non-primitive (`@typescript-eslint/no-base-to-string`). */
function sampleValueText(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') return String(value)
  return JSON.stringify(value)
}

/** Up to 5 distinct non-null sample values for one column. */
async function fetchSampleValues(relation: string, quotedCol: string): Promise<string[]> {
  const sql = `SELECT DISTINCT ${quotedCol} AS sample FROM ${relation} WHERE ${quotedCol} IS NOT NULL LIMIT 5`
  const rows = await runSql(sql)
  return rows.map((row) => sampleValueText(row.sample)).filter((v) => v !== '')
}

function adaptHistogram(rows: Record<string, unknown>[]): LengthBucket[] {
  return rows
    .map((row) => ({
      bucket: typeof row.bucket === 'string' ? row.bucket : '',
      count: typeof row.bucket_count === 'number' ? row.bucket_count : Number(row.bucket_count) || 0,
    }))
    .filter((b) => b.bucket !== '')
}

/** A length-histogram over one column's non-null values, bucketed `<8 / 8-32 / 32-128 / 128+`. */
async function fetchLengthHistogram(relation: string, quotedCol: string): Promise<LengthBucket[]> {
  const bucketExpr = lengthBucketExpr(quotedCol)
  const sql =
    `SELECT ${bucketExpr} AS bucket, COUNT(*) AS bucket_count FROM ${relation} ` +
    `WHERE ${quotedCol} IS NOT NULL GROUP BY ${bucketExpr}`
  return adaptHistogram(await runSql(sql))
}

/** Row count, distinct ratio, a length histogram and up to 5 sample values of one column. */
export async function fetchColumnStats(ref: RelationRef, column: string): Promise<ColumnStats> {
  const relation = sqlName(ref.schema, ref.table)
  const quotedCol = sqlName(column)
  const [counts, sampleValues, lengthHistogram] = await Promise.all([
    fetchCountStats(relation, quotedCol),
    fetchSampleValues(relation, quotedCol),
    fetchLengthHistogram(relation, quotedCol),
  ])
  const distinctRatio =
    counts.rowCount && counts.rowCount > 0 && counts.distinctCount !== null
      ? counts.distinctCount / counts.rowCount
      : null
  return {
    rowCount: counts.rowCount,
    distinctCount: counts.distinctCount,
    distinctRatio,
    sampleValues,
    lengthHistogram,
  }
}

/** One "try it" search request: which relation/column to search, the free-form query
 * text, and an optional result-count cap. A typed request object rather than a
 * positional parameter list, since {@link buildVectorSearchSql} and
 * {@link buildBm25SearchSql} share this exact shape and a 4th/5th positional arg is
 * where a caller starts transposing them by mistake. */
export interface SearchQueryRequest {
  relation: RelationRef
  column: string
  queryText: string
  limit?: number
}

function boundedResultLimit(limit: number | undefined): number {
  return Math.max(1, Math.min(50, Math.trunc(limit ?? 10)))
}

/** Build the "try it" pane's vector-search SQL: `ORDER BY col <=> medulla_embed($q) LIMIT n`
 * over a validated relation/column, with the free-form search text as an escaped SQL
 * string literal (never identifier position — see `./identifiers`). */
export function buildVectorSearchSql(request: SearchQueryRequest): string {
  const relation = sqlName(request.relation.schema, request.relation.table)
  const quotedCol = sqlName(request.column)
  const literal = sqlText(request.queryText)
  const boundedLimit = boundedResultLimit(request.limit)
  return (
    `SELECT *, ${quotedCol} <=> medulla_embed(${literal}) AS distance FROM ${relation} ` +
    `ORDER BY distance LIMIT ${String(boundedLimit)}`
  )
}

/** Build the "try it" pane's BM25 lexical-search SQL with the engine's per-row `bm25_score`. */
export function buildBm25SearchSql(request: SearchQueryRequest): string {
  const relation = sqlName(request.relation.schema, request.relation.table)
  const quotedCol = sqlName(request.column)
  const literal = sqlText(request.queryText)
  const boundedLimit = boundedResultLimit(request.limit)
  return (
    `SELECT *, bm25_score(${quotedCol}, ${literal}) AS score FROM ${relation} ` +
    `ORDER BY score DESC LIMIT ${String(boundedLimit)}`
  )
}

export interface FusedHit {
  row: Record<string, unknown>
  rrfScore: number
  inVector: boolean
  inBm25: boolean
}

/** A stable identity key for one result row, so the same underlying record from the
 * vector leg and the BM25 leg fuses into one hit instead of two. Prefers `pkColumn`'s
 * value (a real primary key, when the catalog reports one); falls back to the row's
 * JSON shape minus the per-leg computed `distance`/`score` columns, which is only an
 * approximation when there is no known PK — documented in `TryItPanel.tsx`. */
function hitIdentity(row: Record<string, unknown>, pkColumn: string | null): string {
  if (pkColumn && pkColumn in row) return `pk:${JSON.stringify(row[pkColumn])}`
  const { distance: _distance, score: _score, ...rest } = row
  return `row:${JSON.stringify(rest)}`
}

/** One ranked leg's contribution to the fused RRF map: which rows, in what order,
 * from which leg ('vector' | 'bm25'), under which identity key and constant `k`.
 * Bundled into one object because this is an internal accumulation step called twice
 * (once per leg) from {@link rrfFuse} — a 5-positional-argument call at each site is
 * exactly the shape that gets two arguments swapped silently. */
interface RrfLegContribution {
  scores: Map<string, FusedHit>
  rows: Record<string, unknown>[]
  pkColumn: string | null
  leg: 'vector' | 'bm25'
  k: number
}

function accumulateRrfLeg(contribution: RrfLegContribution): void {
  const { scores, rows, pkColumn, leg, k } = contribution
  rows.forEach((row, index) => {
    const key = hitIdentity(row, pkColumn)
    const entry = scores.get(key) ?? { row, rrfScore: 0, inVector: false, inBm25: false }
    entry.rrfScore += 1 / (k + index + 1)
    if (leg === 'vector') entry.inVector = true
    else entry.inBm25 = true
    scores.set(key, entry)
  })
}

/** The two ranked leg results plus fusion parameters {@link rrfFuse} needs. */
export interface RrfFuseRequest {
  vectorRows: Record<string, unknown>[]
  bm25Rows: Record<string, unknown>[]
  pkColumn: string | null
  /** RRF's rank-damping constant; 60 is the conventional default (design §6). */
  k?: number
}

/** Reciprocal-rank fusion of the vector and BM25 result lists (design §6: `Σ 1/(k+rank)`
 * across branches, `k=60` by convention, matching `eg-plan`'s `FuseRrf`/`crates/eg-plan/
 * src/text_tests.rs`) — computed client-side over two already-fetched, already-ranked
 * result sets, since there is no combined server-side fusion route on this path today. */
export function rrfFuse(request: RrfFuseRequest): FusedHit[] {
  const { vectorRows, bm25Rows, pkColumn, k = 60 } = request
  const scores = new Map<string, FusedHit>()
  accumulateRrfLeg({ scores, rows: vectorRows, pkColumn, leg: 'vector', k })
  accumulateRrfLeg({ scores, rows: bm25Rows, pkColumn, leg: 'bm25', k })
  return Array.from(scores.values()).sort((a, b) => b.rrfScore - a.rrfScore)
}
