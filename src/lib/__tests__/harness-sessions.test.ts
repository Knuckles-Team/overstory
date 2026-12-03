import { describe, expect, it, vi } from 'vitest'
import { readDiscovery, readHarnessManifest, readSessionCost, readSessionPage } from '@/lib/harness-sessions'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const envelope = (result: unknown) => json({ ok: true, result, meta: { registry_digest: 'd', api_version: '1' } })

const COVERAGE = {
  index_revision: 7,
  declared: 4,
  received: 3,
  indexed: 2,
  unavailable: 1,
  pending: 1,
  watermark: 'w1',
}

function serve(bodies: Record<string, unknown>) {
  const requests: { op: string; body: Record<string, unknown> }[] = []
  global.fetch = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    if (url === '/auth/session') return Promise.resolve(json({ authenticated: true, csrf_token: 'c' }))
    const op = url.replace('/api/v1/ops/', '')
    requests.push({ op, body: JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown> })
    return Promise.resolve(envelope(bodies[op]))
  }) as unknown as typeof fetch
  return requests
}

describe('harness session model', () => {
  // spec: OVERSTORY-APPS-R006.4.1
  it('maps every manifest entry and carries session identity with tenant and index revision', async () => {
    serve({
      'harnesses.manifest': {
        schema_version: 1,
        harnesses: [
          { harness_id: 'alpha', server: 'srv-a', sync_state: 'synced', records: 3 },
          { harness_id: 'beta', server: 'srv-b', sync_state: 'not_started' },
        ],
      },
      'harnesses.discovery.status': {
        discovery: [{ schema_version: 1, harness_id: 'alpha', state: 'completed', indexed_session_revision: 7 }],
      },
      'sessions.browse': {
        summary: COVERAGE,
        sessions: [{ harness_id: 'alpha', source_session_id: 's1', status: 'indexed', source_sequence: 4 }],
        next_cursor: null,
        partial: true,
      },
    })
    const manifest = await readHarnessManifest()
    expect(manifest).toEqual([
      { harnessId: 'alpha', server: 'srv-a', syncState: 'synced', records: 3 },
      { harnessId: 'beta', server: 'srv-b', syncState: 'not_started', records: null },
    ])
    expect(await readDiscovery()).toEqual([
      { harnessId: 'alpha', state: 'completed', reason: null, indexedRevision: 7 },
    ])
    const page = await readSessionPage({}, 'tenant-1')
    expect(page.sessions[0].id).toEqual({
      harnessId: 'alpha',
      sourceSessionId: 's1',
      tenant: 'tenant-1',
      indexRevision: 7,
    })
  })

  // spec: OVERSTORY-APPS-R006.4.1
  it('rejects a discovery state outside the served set', async () => {
    serve({ 'harnesses.discovery.status': { discovery: [{ schema_version: 1, harness_id: 'a', state: 'done?' }] } })
    await expect(readDiscovery()).rejects.toThrow()
  })
})

describe('harness session evidence', () => {
  // spec: OVERSTORY-APPS-R006.4.5
  it('keeps coverage, cursor, revision, window and partial flag with the page', async () => {
    const requests = serve({
      'sessions.search': {
        summary: COVERAGE,
        sessions: [],
        next_cursor: 'c2',
        partial: true,
      },
    })
    const page = await readSessionPage({ text: 'abc', fromMs: 10, toMs: 20, harnessId: 'alpha' }, null)
    expect(requests[0]).toEqual({
      op: 'sessions.search',
      body: { harness_id: 'alpha', from_ms: 10, to_ms: 20, page_size: 25, text: 'abc' },
    })
    expect(page).toMatchObject({
      nextCursor: 'c2',
      partial: true,
      window: { fromMs: 10, toMs: 20 },
      coverage: { indexRevision: 7, declared: 4, unavailable: 1, pending: 1, watermark: 'w1' },
    })
  })

  // spec: OVERSTORY-APPS-R006.4.5
  it('a page without a summary has no coverage and no invented revision', async () => {
    serve({
      'sessions.browse': {
        sessions: [{ harness_id: 'a', source_session_id: 's', status: 'indexed', source_sequence: 1 }],
        partial: false,
      },
    })
    const page = await readSessionPage({ cursor: 'next' }, 't')
    expect(page.coverage).toBeNull()
    expect(page.sessions[0].id.indexRevision).toBeNull()
  })

  // spec: OVERSTORY-APPS-R006.4.4
  it('an unmeasured cost stays unknown and never becomes zero', async () => {
    serve({ 'sessions.costs': { status: 'unknown', reason: 'no_accounting', unit: 'minor', coverage: COVERAGE } })
    const cost = await readSessionCost({})
    expect(cost).toEqual({
      status: 'unknown',
      reason: 'no_accounting',
      coverage: expect.objectContaining({ indexRevision: 7 }),
    })
    expect(JSON.stringify(cost)).not.toMatch(/amount/)
  })
})
