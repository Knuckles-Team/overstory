import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { BookmarkSearchPanel } from '@/components/knowledge/BookmarkSearchPanel'
import { renderWithProviders } from '@/__tests__/fixtures'
import {
  BINDING_MISMATCH,
  buildBookmarkExport,
  csvCell,
  readBookmarkRelationships,
  readBookmarkSearch,
  type BookmarkHit,
} from '@/lib/bookmarks-served'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const ok = (result: unknown) => json({ ok: true, result, meta: { registry_digest: 'd', api_version: '1' } })
const refused = (code: string, status = 409) =>
  json(
    {
      ok: false,
      error: { code, source: 'engine', message: code, retryable: false },
      meta: { registry_digest: 'd', api_version: '1' },
    },
    status,
  )

const BINDING = { index_revision: 7, graph_snapshot_revision: 9, source_ids: ['import:1'] }
const HITS = [
  { id: 'bm:1', score: 0.9, source_id: 'import:1', provenance: { importer: 'offline' }, unknown_keys: ['vendor_x'] },
  { id: '=HYPERLINK(1)', score: 0.5, source_id: 'import:1' },
]
const EDGES = [{ source_node_id: 'bm:1', target_node_id: 'bm:2', relationship: 'relatedTo' }]
const QUERY = { embedding: [0.1, 0.2], sourceIds: ['import:1'] }

function serve(handlers: Record<string, () => Response>) {
  const calls: { op: string; body: Record<string, unknown> }[] = []
  global.fetch = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    if (url === '/auth/session') return Promise.resolve(json({ authenticated: true, csrf_token: 'c' }))
    const op = url.replace('/api/v1/ops/', '')
    calls.push({ op, body: JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown> })
    const handler = handlers[op]
    return Promise.resolve(handler ? handler() : json({}, 404))
  }) as unknown as typeof fetch
  return calls
}

const engine = {
  'bookmarks.search': () => ok({ value: { hits: HITS, binding: BINDING } }),
  'bookmarks.relationships': () => ok({ value: { edges: EDGES, binding: BINDING } }),
}

describe('bookmark search model', () => {
  // spec: OVERSTORY-APPS-R036.1
  it('keeps meaning-based hits and authorized relationships in separate fields', async () => {
    const calls = serve(engine)
    const search = await readBookmarkSearch(QUERY)
    if (search.kind !== 'ready') throw new Error('expected ready')
    expect(search.result.relationships).toBeNull()
    expect(calls[0]?.body).toEqual({ query_embedding: [0.1, 0.2], source_ids: ['import:1'] })
    const joined = await readBookmarkRelationships(search.result)
    if (joined.kind !== 'ready') throw new Error('expected ready')
    expect(joined.result.hits.map((hit) => hit.id)).toEqual(['bm:1', '=HYPERLINK(1)'])
    expect(joined.result.hits[0]).not.toHaveProperty('relationships')
    expect(joined.result.relationships).toEqual(EDGES)
    expect(calls[1]?.body).toEqual({ node_ids: ['bm:1', '=HYPERLINK(1)'] })
  })

  // spec: OVERSTORY-APPS-R036.1
  it('refuses a hit without an identity or a finite score', async () => {
    serve({
      'bookmarks.search': () => ok({ value: { hits: [{ id: '', score: 1, source_id: 's' }], binding: BINDING } }),
    })
    expect((await readBookmarkSearch(QUERY)).kind).toBe('error')
  })
})

describe('bookmark refusal and export scope', () => {
  // spec: OVERSTORY-APPS-R036.4
  it('shows an unavailable index with no hit and no count', async () => {
    serve({ 'bookmarks.search': () => refused('BOOKMARK_INDEX_STALE') })
    renderWithProviders(<BookmarkSearchPanel query={QUERY} />)
    expect(await screen.findByText(/cannot answer this query \(BOOKMARK_INDEX_STALE\)/)).toBeTruthy()
    expect(screen.queryByLabelText('Bookmark hits')).toBeNull()
    expect(screen.queryByText(/relationships/)).toBeNull()
  })

  // spec: OVERSTORY-APPS-R036.4
  it('shows a denied read as blocked and makes no relations call', async () => {
    const calls = serve({ 'bookmarks.search': () => refused('SUBJECT_ACCESS_DENIED', 403) })
    renderWithProviders(<BookmarkSearchPanel query={QUERY} />)
    expect(await screen.findByText('You may not read these bookmarks.')).toBeTruthy()
    expect(calls.map((call) => call.op)).toEqual(['bookmarks.search'])
  })

  // spec: OVERSTORY-APPS-R036.4
  it('shows no search and sends no request without a served embedding', () => {
    const calls = serve(engine)
    renderWithProviders(<BookmarkSearchPanel query={null} />)
    expect(screen.getByText(/No served operation turns a typed query into an embedding/)).toBeTruthy()
    expect(calls).toEqual([])
  })

  // spec: OVERSTORY-APPS-R036.4
  it('refuses relations read at another index generation', async () => {
    serve({
      ...engine,
      'bookmarks.relationships': () => ok({ value: { edges: EDGES, binding: { ...BINDING, index_revision: 8 } } }),
    })
    const search = await readBookmarkSearch(QUERY)
    if (search.kind !== 'ready') throw new Error('expected ready')
    expect(await readBookmarkRelationships(search.result)).toEqual({ kind: 'error', code: BINDING_MISMATCH })
  })

  // spec: OVERSTORY-APPS-R036.4
  it('exports only the rows it is given and quotes formula cells', async () => {
    const evidence = { queryRevision: 9, indexGeneration: 7, sourceIds: ['import:1'] }
    const file = await buildBookmarkExport(HITS as BookmarkHit[], 'csv', evidence)
    const lines = file.content.trim().split('\n')
    expect(lines).toHaveLength(3)
    expect(lines[2]?.startsWith("'=HYPERLINK(1),")).toBe(true)
    const subset = await buildBookmarkExport([HITS[0] as BookmarkHit], 'json', evidence)
    expect(JSON.parse(subset.content)).toHaveLength(1)
    expect(subset.rows).toBe(1)
    expect(csvCell('a,"b"')).toBe('"a,""b"""')
  })
})

describe('bookmark evidence', () => {
  // spec: OVERSTORY-APPS-R036.5
  it('binds an export to the snapshot, the index generation, the format and the content digest', async () => {
    const evidence = { queryRevision: 9, indexGeneration: 7, sourceIds: ['import:1'] }
    const first = await buildBookmarkExport(HITS as BookmarkHit[], 'json', evidence)
    const again = await buildBookmarkExport(HITS as BookmarkHit[], 'json', evidence)
    expect(first.evidence).toMatchObject({ queryRevision: 9, indexGeneration: 7, formatRevision: 1 })
    expect(first.evidence.contentDigest).toMatch(/^[0-9a-f]{64}$/)
    expect(first.evidence.contentDigest).toBe(again.evidence.contentDigest)
    const other = await buildBookmarkExport(HITS.slice(0, 1) as BookmarkHit[], 'json', evidence)
    expect(other.evidence.contentDigest).not.toBe(first.evidence.contentDigest)
    expect(first.filename).toBe('bookmarks-r9-i7.json')
  })

  // spec: OVERSTORY-APPS-R036.5
  it('shows the revision and generation the hits were read at, and the export digest', async () => {
    serve(engine)
    global.URL.createObjectURL = vi.fn(() => 'blob:x')
    global.URL.revokeObjectURL = vi.fn()
    renderWithProviders(<BookmarkSearchPanel query={QUERY} />)
    expect((await screen.findByTestId('bookmark-evidence')).textContent).toBe(
      'Snapshot revision 9, index generation 7',
    )
    expect(screen.getByText('1 authorized relationships.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Export JSON' }))
    await waitFor(() => {
      expect(screen.getByText(/Export digest [0-9a-f]{12}/)).toBeTruthy()
    })
  })
})
