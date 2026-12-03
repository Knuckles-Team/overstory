import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import HarnessSessionsPanel from '@/components/views/HarnessSessionsPanel'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const envelope = (result: unknown) => json({ ok: true, result, meta: { registry_digest: 'd', api_version: '1' } })
const refusal = (code: string) =>
  json(
    {
      ok: false,
      error: { code, source: 'arbora', message: 'x', retryable: false },
      meta: { registry_digest: 'd', api_version: '1' },
    },
    409,
  )

const COVERAGE = {
  index_revision: 7,
  declared: 3,
  received: 2,
  indexed: 1,
  unavailable: 1,
  pending: 1,
  watermark: 'w',
}
const MANIFEST = {
  schema_version: 1,
  harnesses: [
    { harness_id: 'alpha', server: 'srv-a', sync_state: 'synced', records: 3 },
    { harness_id: 'beta', server: 'srv-b', sync_state: 'denied' },
    { harness_id: 'gamma', server: 'srv-c', sync_state: 'unsupported' },
  ],
}
const DISCOVERY = {
  discovery: [
    { schema_version: 1, harness_id: 'alpha', state: 'completed', indexed_session_revision: 7 },
    { schema_version: 1, harness_id: 'beta', state: 'failed', reason: 'denied source' },
  ],
}
const entry = (harness: string, id: string) => ({
  harness_id: harness,
  source_session_id: id,
  status: 'indexed',
  source_sequence: 1,
})

interface Seam {
  ops: { op: string; body: Record<string, unknown> }[]
}

function serve(overrides: Record<string, (body: Record<string, unknown>) => Response> = {}): Seam {
  const seam: Seam = { ops: [] }
  global.fetch = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    if (url === '/auth/session') return Promise.resolve(json({ authenticated: true, csrf_token: 'c', tenant: 'tn' }))
    const op = url.replace('/api/v1/ops/', '')
    const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>
    seam.ops.push({ op, body })
    if (overrides[op]) return Promise.resolve(overrides[op](body))
    const bodies: Record<string, unknown> = {
      'harnesses.manifest': MANIFEST,
      'harnesses.discovery.status': DISCOVERY,
      'sessions.browse': { summary: COVERAGE, sessions: [entry('alpha', 's1')], next_cursor: 'p2', partial: true },
      'sessions.search': { summary: COVERAGE, sessions: [entry('alpha', 's9')], next_cursor: null, partial: false },
      'sessions.costs': { status: 'unknown', reason: 'no_accounting', unit: 'minor', coverage: COVERAGE },
    }
    return Promise.resolve(envelope(bodies[op]))
  }) as unknown as typeof fetch
  return seam
}

describe('HarnessSessionsPanel', () => {
  // spec: OVERSTORY-APPS-R006.4.2
  it('shows discovery and sync for every declared harness and a cross-session cost', async () => {
    serve()
    render(<HarnessSessionsPanel />)
    const rows = await screen.findAllByTestId('harness-row')
    expect(rows).toHaveLength(3)
    expect(rows[0]).toHaveTextContent(
      'alpha · server srv-a · sync synced · 3 records · discovery completed · index revision 7',
    )
    expect(await screen.findByTestId('session-cost')).toHaveTextContent('Cost not available (no_accounting)')
    expect(await screen.findAllByTestId('harness-session')).toHaveLength(1)
  })

  // spec: OVERSTORY-APPS-R006.4.3
  it('searches through the bounded search operation and follows the cursor', async () => {
    const seam = serve()
    render(<HarnessSessionsPanel />)
    fireEvent.change(await screen.findByRole('searchbox'), { target: { value: ' s9 ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Search' }))
    await screen.findByText(/alpha · s9/)
    expect(seam.ops.find((call) => call.op === 'sessions.search')?.body).toMatchObject({ text: 's9', page_size: 25 })
    // No browser index: the earlier browse page is replaced by the served search page.
    expect(screen.queryByText(/alpha · s1/)).toBeNull()
  })

  // spec: OVERSTORY-APPS-R006.4.3
  it('loads the next page with the served cursor', async () => {
    const seam = serve()
    render(<HarnessSessionsPanel />)
    fireEvent.click(await screen.findByRole('button', { name: 'Load more' }))
    await waitFor(() => {
      expect(seam.ops.some((call) => call.op === 'sessions.browse' && call.body.cursor === 'p2')).toBe(true)
    })
  })

  // spec: OVERSTORY-APPS-R006.4.4
  it('keeps denied, unsupported and partial sources individually visible and claims no completeness', async () => {
    serve()
    render(<HarnessSessionsPanel />)
    const rows = await screen.findAllByTestId('harness-row')
    expect(rows[1]).toHaveTextContent('sync denied')
    expect(rows[1]).toHaveTextContent('discovery failed (denied source)')
    expect(rows[2]).toHaveTextContent('sync unsupported')
    expect(rows[2]).toHaveTextContent('discovery not available')
    expect(rows[2]).toHaveTextContent('records not available')
    expect(document.body).not.toHaveTextContent(/discovery complete\b/i)
    expect(await screen.findByTestId('session-evidence')).toHaveTextContent('partial result')
  })

  // spec: OVERSTORY-APPS-R006.4.4
  it('an expired cursor restarts explicitly and refused reads read not available', async () => {
    serve({
      'sessions.costs': () => refusal('UNAVAILABLE'),
      'harnesses.manifest': () => json({}, 404),
    })
    render(<HarnessSessionsPanel />)
    expect(await screen.findByText('Harness manifest not available')).toBeInTheDocument()
    expect(await screen.findByText('Cost summary not available')).toBeInTheDocument()
    expect(document.body).not.toHaveTextContent(/Cost 0/)
  })

  // spec: OVERSTORY-APPS-R006.4.5
  it('shows coverage, cursor, window and index revision with the page', async () => {
    serve()
    render(<HarnessSessionsPanel />)
    const evidence = await screen.findByTestId('session-evidence')
    expect(evidence).toHaveTextContent(
      'Index revision 7 · declared 3 · received 2 · indexed 1 · unavailable 1 · pending 1 · watermark w',
    )
    expect(evidence).toHaveTextContent('cursor p2')
    expect(evidence).toHaveTextContent('window open to open')
  })

  // spec: OVERSTORY-APPS-R006.4.4
  it('restarts from the first page when the cursor is stale', async () => {
    serve({
      'sessions.browse': (body) =>
        body.cursor
          ? refusal('STALE_CURSOR')
          : envelope({ summary: COVERAGE, sessions: [entry('alpha', 's1')], next_cursor: 'p2', partial: false }),
    })
    render(<HarnessSessionsPanel />)
    fireEvent.click(await screen.findByRole('button', { name: 'Load more' }))
    expect(await screen.findByText('The page cursor expired. Search again to restart.')).toBeInTheDocument()
  })
})
