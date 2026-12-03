// spec: OVERSTORY-APPS-R030.8.5
// spec: OVERSTORY-APPS-R030.9.5
import { act, render, renderHook, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LiveFeedStatus } from '@/components/knowledge-graph/LiveFeedStatus'
import { useGraphChanges } from '@/hooks/useGraphChanges'
import { usePublishedLiveLimits } from '@/hooks/usePublishedLiveLimits'
import { readLiveLimits, readPublishedLimits, type FeedState } from '@/lib/graph-changes'
import { servedMeta } from '@/lib/arbora-api/__tests__/served-fixtures'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const ok = (result: unknown) => json({ ok: true, result, meta: servedMeta })

const PUBLISHED = {
  profile_revision: 2,
  contract_revision: 'rev-9',
  workload: 'ten thousand nodes',
  commit_to_visible_p95_ms: 500,
  frame_p95_ms: 16.7,
  layout_settle_ms: 3000,
}

function serve(limits: () => Response) {
  const ops: string[] = []
  global.fetch = vi.fn((input: RequestInfo | URL) => {
    const url = String(input)
    if (url === '/auth/session') return Promise.resolve(json({ authenticated: true, csrf_token: 'c' }))
    ops.push(url.replace('/api/v1/ops/', ''))
    if (url.endsWith('graph.limits.read')) return Promise.resolve(limits())
    return Promise.resolve(json({}, 404))
  }) as unknown as typeof fetch
  return ops
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('owner-published live limits', () => {
  it('maps the served limits with their profile, contract revision and workload', async () => {
    serve(() => ok({ value: PUBLISHED }))
    expect(await readPublishedLimits()).toEqual({
      status: 'ready',
      limits: {
        commitToVisibleMs: 500,
        frameP95Ms: 16.7,
        layoutSettleMs: 3000,
        profileRevision: 2,
        contractRevision: 'rev-9',
        workload: 'ten thousand nodes',
      },
    })
  })

  it('leaves live mode unavailable for a refused, absent, nonpositive or nonfinite bound', async () => {
    serve(() => json({}, 404))
    expect((await readPublishedLimits()).status).toBe('unavailable')
    serve(() => ok({ value: { ...PUBLISHED, frame_p95_ms: 0 } }))
    const zero = await readPublishedLimits()
    expect(zero).toMatchObject({ status: 'unavailable', missing: ['frameP95Ms'] })
    serve(() => ok({ value: { ...PUBLISHED, layout_settle_ms: -3 } }))
    expect((await readPublishedLimits()).status).toBe('unavailable')
  })

  it('the hook publishes the limits while active and withdraws them when inactive', async () => {
    const ops = serve(() => ok({ value: PUBLISHED }))
    const { result, rerender } = renderHook(({ active }) => usePublishedLiveLimits(active), {
      initialProps: { active: true },
    })
    expect(result.current.status).toBe('unavailable')
    await waitFor(() => {
      expect(result.current.status).toBe('ready')
    })
    expect(ops).toEqual(['graph.limits.read'])
    rerender({ active: false })
    await waitFor(() => {
      expect(result.current.status).toBe('unavailable')
    })
  })

  it('no change feed request is made until the limits are published', async () => {
    const ops = serve(() => json({}, 503))
    const { result } = renderHook(() => {
      const limits = usePublishedLiveLimits(true)
      return useGraphChanges({ active: true, limits, onEffect: () => undefined, onRevoked: () => undefined })
    })
    await act(async () => {
      await Promise.resolve()
    })
    await waitFor(() => {
      expect(result.current.phase).toBe('unavailable')
    })
    expect(ops.filter((op) => op.startsWith('eg.graph.'))).toEqual([])
  })
})

describe('live feed status', () => {
  const snapshot = {
    schema_version: 1,
    incarnation: 3,
    committed_revision: 7,
    snapshot_digest: 'a'.repeat(64),
    visibility_revision: 1,
    high_water_cursor: 'cur-0',
  }

  it('shows the snapshot revision, cursor and measured latency against the limit', () => {
    const feed: FeedState = {
      phase: 'live',
      snapshot,
      cursor: 'cur-5',
      lastOrdinal: 4,
      seen: [],
      tombstoned: [],
      evidence: {
        snapshotRevision: 7,
        snapshotIncarnation: 3,
        lastEventOrdinal: 4,
        applied: 4,
        duplicates: 0,
        regressions: 0,
        maxCommitToVisibleMs: 120,
        exceededLimit: 1,
        profileMismatch: 0,
      },
    }
    render(<LiveFeedStatus feed={feed} />)
    const evidence = screen.getByTestId('live-evidence')
    expect(evidence).toHaveTextContent('snapshot revision 7, incarnation 3')
    expect(evidence).toHaveTextContent('cursor cur-5')
    expect(evidence).toHaveTextContent('slowest commit to visible 120 ms · over limit 1')
  })

  it('names dropped, expired and revoked states distinctly', () => {
    const { rerender } = render(<LiveFeedStatus feed={{ phase: 'unavailable', reason: 'no limits' }} />)
    expect(screen.getByText(/Live updates unavailable: no limits/)).toBeInTheDocument()
    rerender(<LiveFeedStatus feed={{ phase: 'resnapshot', reason: 'CURSOR_EXPIRED' }} />)
    expect(screen.getByText(/re-reading a snapshot \(CURSOR_EXPIRED\)/)).toBeInTheDocument()
    rerender(<LiveFeedStatus feed={{ phase: 'revoked' }} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Access to the graph was withdrawn')
    expect(readLiveLimits({}).status).toBe('unavailable')
  })
})
