import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { RetrievalComparison } from '@/components/views/RetrievalComparison'
import { renderWithProviders } from '@/__tests__/fixtures'
import {
  checkEvaluationInput,
  highlightSegments,
  readContextSpans,
  readRetrievalComparison,
  type EvaluationInput,
} from '@/lib/retrieval-compare'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const meta = { registry_digest: 'd', api_version: '1' }
const ok = (result: unknown) => json({ ok: true, result, meta })

const run = (id: string, ranked: Record<string, string[]>, corpus = 'cd') => ({
  algorithm_id: id,
  version: '1',
  settings_digest: `s-${id}`,
  corpus_digest: corpus,
  input_digest: 'in',
  rankings: Object.entries(ranked).map(([query_id, document_ids]) => ({ query_id, document_ids })),
})
const input = (over: Partial<EvaluationInput> = {}): EvaluationInput => ({
  corpus: { id: 'corp', revision: 4, digest: 'cd' },
  labels: { id: 'lab', revision: 2, digest: 'ld' },
  label_pairs: [
    { query_id: 'q1', document_id: 'd1' },
    { query_id: 'q2', document_id: 'd2' },
  ],
  queries: { id: 'qs', revision: 1, digest: 'qd' },
  query_ids: ['q1', 'q2'],
  k: 1,
  evaluator_revision: 3,
  algorithms: [run('bm25', { q1: ['d1'], q2: ['x'] }), run('vector', { q1: ['d1'], q2: ['d2'] })],
  ...over,
})
const SCORES = {
  value: {
    scores: [
      { algorithm_id: 'bm25', numerator: 1, denominator: 2 },
      { algorithm_id: 'vector', numerator: 2, denominator: 2 },
    ],
  },
}

function serve(handlers: Record<string, () => Response>) {
  const calls: { op: string; body: Record<string, unknown> }[] = []
  global.fetch = vi.fn((url: RequestInfo | URL, init?: RequestInit) => {
    if (String(url) === '/auth/session') return Promise.resolve(json({ authenticated: true, csrf_token: 'c' }))
    const op = String(url).replace('/api/v1/ops/', '')
    calls.push({ op, body: JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown> })
    return Promise.resolve(handlers[op]?.() ?? json({}, 404))
  }) as unknown as typeof fetch
  return calls
}

const span = (over: Record<string, unknown> = {}) => ({
  context_start: 10,
  context_end: 10 + new TextEncoder().encode('café <b>x</b> ok').length,
  context_text: 'café <b>x</b> ok',
  match_start: 10,
  match_end: 15,
  document_id: 'doc',
  document_revision: 1,
  text_digest: 'td',
  ...over,
})

describe('retrieval comparison model', () => {
  // spec: OVERSTORY-APPS-R001.1.1
  it('sends rankings and labels as separate fields and returns the owner numbers', async () => {
    const calls = serve({ 'retrieval.evaluation.compare': () => ok(SCORES) })
    const reply = await readRetrievalComparison(input())
    if (reply.kind !== 'ready') throw new Error('expected ready')
    const sent = calls[0]?.body as { label_pairs: unknown; algorithms: { rankings: unknown }[] }
    expect(sent.label_pairs).toEqual(input().label_pairs)
    expect(sent.algorithms[0]?.rankings).toEqual(input().algorithms[0]?.rankings)
    expect(reply.result.rows.map((row) => [row.algorithmId, row.numerator, row.denominator])).toEqual([
      ['bm25', 1, 2],
      ['vector', 2, 2],
    ])
    expect(reply.result.corpus.revision).toBe(4)
    expect(reply.result.labels.revision).toBe(2)
  })

  // spec: OVERSTORY-APPS-R001.1.1
  it('rejects a score whose numerator exceeds its denominator or that omits an algorithm', async () => {
    serve({
      'retrieval.evaluation.compare': () =>
        ok({ value: { scores: [{ algorithm_id: 'bm25', numerator: 3, denominator: 2 }] } }),
    })
    expect((await readRetrievalComparison(input())).kind).toBe('error')
    serve({
      'retrieval.evaluation.compare': () =>
        ok({ value: { scores: [{ algorithm_id: 'bm25', numerator: 1, denominator: 2 }] } }),
    })
    expect(await readRetrievalComparison(input())).toEqual({ kind: 'error', code: 'SCORES_MISMATCH' })
  })
})

describe('retrieval comparison behavior', () => {
  // spec: OVERSTORY-APPS-R001.1.2
  it('shows two algorithms side by side with hits at k and highlights as text nodes only', async () => {
    serve({
      'retrieval.evaluation.compare': () => ok(SCORES),
      'retrieval.context.search': () => ok({ value: { spans: [span()] } }),
    })
    renderWithProviders(<RetrievalComparison evaluation={input()} />)
    expect(await screen.findByText('1 of 2')).toBeTruthy()
    expect(screen.getByText('2 of 2')).toBeTruthy()
    expect(screen.getByRole('columnheader', { name: 'Hits at 1' })).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Context query'), { target: { value: 'caf' } })
    fireEvent.click(screen.getByRole('button', { name: 'Search context' }))
    const list = await screen.findByLabelText('Context spans')
    expect(list.querySelector('mark')?.textContent).toBe('café')
    expect(list.textContent).toContain('<b>x</b>')
    expect(list.querySelector('b')).toBeNull()
  })
})

describe('retrieval comparison refusal', () => {
  // spec: OVERSTORY-APPS-R001.1.4
  it('refuses unlabeled and cross-revision input before any request', async () => {
    const calls = serve({ 'retrieval.evaluation.compare': () => ok(SCORES) })
    expect(checkEvaluationInput(input({ label_pairs: [{ query_id: 'q1', document_id: 'd1' }] }))).toBe(
      'LABELS_MISSING',
    )
    expect(await readRetrievalComparison(input({ label_pairs: [{ query_id: 'q1', document_id: 'd1' }] }))).toEqual({
      kind: 'refused',
      code: 'LABELS_MISSING',
    })
    const stale = input({
      algorithms: [run('a', { q1: ['d1'], q2: ['d2'] }, 'old'), run('b', { q1: ['d1'], q2: ['d2'] })],
    })
    expect(checkEvaluationInput(stale)).toBe('REVISION_INCOMPATIBLE')
    expect(
      checkEvaluationInput(input({ algorithms: [run('a', { q1: ['d1'] }), run('b', { q1: ['d1'], q2: ['d2'] })] })),
    ).toBe('RANKINGS_INCOMPLETE')
    expect(calls).toEqual([])
  })

  // spec: OVERSTORY-APPS-R001.1.4
  it('shows unavailable, with no number, for a refused input, no input and a denied read', async () => {
    serve({ 'retrieval.evaluation.compare': () => ok(SCORES) })
    const { unmount } = renderWithProviders(
      <RetrievalComparison evaluation={input({ label_pairs: [] })} withContext={false} />,
    )
    expect(await screen.findByText(/Relevance labels are missing/)).toBeTruthy()
    expect(screen.queryByText(/ of /)).toBeNull()
    unmount()
    renderWithProviders(<RetrievalComparison evaluation={null} withContext={false} />)
    expect(screen.getByText(/No labeled evaluation input is loaded/)).toBeTruthy()
  })

  // spec: OVERSTORY-APPS-R001.1.4
  it('refuses a context page whose byte map is invalid and shows a denied read', async () => {
    serve({ 'retrieval.context.search': () => ok({ value: { spans: [span({ context_end: 11 })] } }) })
    expect((await readContextSpans('q')).kind).toBe('error')
    serve({
      'retrieval.context.search': () =>
        json(
          {
            ok: false,
            error: { code: 'SUBJECT_ACCESS_DENIED', source: 'arbora', message: 'no', retryable: false },
            meta,
          },
          403,
        ),
    })
    expect((await readContextSpans('q')).kind).toBe('denied')
  })
})

describe('retrieval comparison evidence', () => {
  // spec: OVERSTORY-APPS-R001.1.5
  it('shows numerator, denominator, k, revisions, settings and query identity', async () => {
    serve({ 'retrieval.evaluation.compare': () => ok(SCORES) })
    renderWithProviders(<RetrievalComparison evaluation={input()} withContext={false} />)
    expect((await screen.findByTestId('retrieval-evidence')).textContent).toBe(
      'k 1, corpus corp r4, labels lab r2, queries qs, evaluator r3',
    )
    expect(screen.getByText('s-bm25')).toBeTruthy()
    expect(screen.getByText('1 of 2')).toBeTruthy()
  })

  // spec: OVERSTORY-APPS-R001.1.5
  it('maps byte offsets of multibyte text onto the original characters', () => {
    const text = 'café 世界 ok'
    const bytes = new TextEncoder()
    const start = bytes.encode('café ').length
    const end = start + bytes.encode('世界').length
    const segments = highlightSegments({
      ...span(),
      context_text: text,
      context_start: 100,
      context_end: 100 + bytes.encode(text).length,
      match_start: 100 + start,
      match_end: 100 + end,
    } as never)
    expect(segments).toEqual([
      { text: 'café ', match: false },
      { text: '世界', match: true },
      { text: ' ok', match: false },
    ])
  })
})
