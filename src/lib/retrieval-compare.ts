/**
 * Retrieval quality comparison through the served `retrieval.evaluation.compare` and
 * `retrieval.context.search` operations (OVERSTORY-APPS-R001.1). The engine computes every number.
 * This module checks the input before it leaves the browser, parses the answer strictly and turns
 * byte offsets into text segments. It never computes quality from rank alone.
 */
import { z } from 'zod'
import { callServed, type ServedReply } from '@/lib/arbora-api/served'

export const RETRIEVAL_COMPARE_OP = 'retrieval.evaluation.compare'
export const RETRIEVAL_CONTEXT_OP = 'retrieval.context.search'
export const MAX_SPAN_BYTES = 8192
export const MAX_SPANS = 100

export interface PinnedInput {
  id: string
  revision: number
  digest: string
}

/** One ranking per query. Relevance labels are a separate field of the input. */
export interface AlgorithmRun {
  algorithm_id: string
  version: string
  settings_digest: string
  corpus_digest: string
  input_digest: string
  rankings: { query_id: string; document_ids: string[] }[]
}

export interface EvaluationInput {
  corpus: PinnedInput
  labels: PinnedInput
  label_pairs: { query_id: string; document_id: string }[]
  queries: PinnedInput
  query_ids: string[]
  k: number
  evaluator_revision: number
  algorithms: AlgorithmRun[]
}

export type EvaluationRefusal =
  'LABELS_MISSING' | 'ALGORITHMS_INVALID' | 'REVISION_INCOMPATIBLE' | 'RANKINGS_INCOMPLETE'

/** Refuse inputs that disagree, before any request. Returns null when the input is consistent. */
export function checkEvaluationInput(input: EvaluationInput): EvaluationRefusal | null {
  const labelled = new Set(input.label_pairs.map((pair) => pair.query_id))
  if (input.query_ids.length === 0 || !input.query_ids.every((id) => labelled.has(id))) return 'LABELS_MISSING'
  const ids = input.algorithms.map((run) => run.algorithm_id)
  if (input.algorithms.length < 2 || new Set(ids).size !== ids.length) return 'ALGORITHMS_INVALID'
  if (input.algorithms.some((run) => run.corpus_digest !== input.corpus.digest)) return 'REVISION_INCOMPATIBLE'
  const wanted = [...input.query_ids].sort().join('\u0000')
  const complete = input.algorithms.every(
    (run) =>
      run.rankings
        .map((row) => row.query_id)
        .sort()
        .join('\u0000') === wanted,
  )
  return complete ? null : 'RANKINGS_INCOMPLETE'
}

const count = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER)

export const algorithmScoreSchema = z
  .object({ algorithm_id: z.string().min(1), numerator: count, denominator: count })
  .loose()
  .refine((score) => score.numerator <= score.denominator, { message: 'numerator exceeds denominator' })
export type AlgorithmScore = z.infer<typeof algorithmScoreSchema>

const compareReadSchema = z.object({
  value: z.object({ scores: z.array(algorithmScoreSchema).min(1).max(16) }).loose(),
})

/** What a comparison shows: the owner's numbers with the inputs they were computed from. */
export interface RetrievalComparison {
  k: number
  corpus: PinnedInput
  labels: PinnedInput
  queryId: string
  evaluatorRevision: number
  rows: {
    algorithmId: string
    version: string
    settingsDigest: string
    numerator: number
    denominator: number
  }[]
}

export type ComparisonReply = ServedReply<RetrievalComparison> | { kind: 'refused'; code: EvaluationRefusal }

/** Read hits-at-k for every algorithm. A reply that scores an unknown or missing algorithm is an error. */
export async function readRetrievalComparison(input: EvaluationInput, signal?: AbortSignal): Promise<ComparisonReply> {
  const refusal = checkEvaluationInput(input)
  if (refusal) return { kind: 'refused', code: refusal }
  const reply = await callServed(RETRIEVAL_COMPARE_OP, { ...input }, compareReadSchema, { signal })
  if (reply.kind !== 'ready') return reply
  const scores = new Map(reply.result.value.scores.map((score) => [score.algorithm_id, score]))
  const rows = input.algorithms.map((run) => ({ run, score: scores.get(run.algorithm_id) }))
  if (rows.some((row) => row.score === undefined) || scores.size !== input.algorithms.length)
    return { kind: 'error', code: 'SCORES_MISMATCH' }
  return {
    kind: 'ready',
    result: {
      k: input.k,
      corpus: input.corpus,
      labels: input.labels,
      queryId: input.queries.id,
      evaluatorRevision: input.evaluator_revision,
      rows: rows.map(({ run, score }) => ({
        algorithmId: run.algorithm_id,
        version: run.version,
        settingsDigest: run.settings_digest,
        numerator: score?.numerator ?? 0,
        denominator: score?.denominator ?? 0,
      })),
    },
  }
}

export const contextSpanSchema = z
  .object({
    context_start: count,
    context_end: count,
    context_text: z.string(),
    match_start: count,
    match_end: count,
    document_id: z.string().min(1),
    document_revision: count,
    text_digest: z.string().min(1),
  })
  .loose()
  .refine(
    (span) =>
      span.context_start <= span.match_start &&
      span.match_start <= span.match_end &&
      span.match_end <= span.context_end &&
      span.context_end - span.context_start === new TextEncoder().encode(span.context_text).length &&
      span.context_end - span.context_start <= MAX_SPAN_BYTES,
    { message: 'invalid byte map' },
  )
export type ContextSpan = z.infer<typeof contextSpanSchema>

const contextReadSchema = z.object({
  value: z.object({ spans: z.array(contextSpanSchema).max(MAX_SPANS) }).loose(),
})

/** Authorized context spans for a typed query. A page with one bad byte map is refused whole. */
export const readContextSpans = (query: string, signal?: AbortSignal): Promise<ServedReply<ContextSpan[]>> =>
  callServed(RETRIEVAL_CONTEXT_OP, { query, ngram_n: 3, max_spans: 20 }, contextReadSchema, { signal }).then(
    (reply) => (reply.kind === 'ready' ? { kind: 'ready', result: reply.result.value.spans } : reply),
  )

export interface HighlightSegment {
  text: string
  match: boolean
}

/** Split a span into before, match and after. The offsets are UTF-8 bytes of the original text. */
export function highlightSegments(span: ContextSpan): HighlightSegment[] {
  const bytes = new TextEncoder().encode(span.context_text)
  const decode = (from: number, to: number) => new TextDecoder().decode(bytes.slice(from, to))
  const start = span.match_start - span.context_start
  const end = span.match_end - span.context_start
  return [
    { text: decode(0, start), match: false },
    { text: decode(start, end), match: true },
    { text: decode(end, bytes.length), match: false },
  ].filter((segment) => segment.text !== '')
}

export const refusalReason: Record<EvaluationRefusal, string> = {
  LABELS_MISSING: 'Relevance labels are missing for at least one query, so no quality is shown.',
  ALGORITHMS_INVALID: 'A comparison needs two or more distinct algorithms.',
  REVISION_INCOMPATIBLE: 'An algorithm ran on another corpus revision, so the runs are not comparable.',
  RANKINGS_INCOMPLETE: 'An algorithm did not rank every query, so no quality is shown.',
}
