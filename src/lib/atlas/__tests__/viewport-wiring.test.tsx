import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Circle } from 'lucide-react'
import { ResultCanvas } from '@/components/atlas/ResultCanvas'
import { ohlcAtlasRenderer } from '@/apps/markets/atlas-renderer'
import { viewportTransportFor, type AtlasRenderer, type RendererProps, type ResultProjection } from '../renderers'
import { atlasViewportTransport } from '../transport'
import { readViewportBins, resolveBinSelection, type ViewportRequest } from '@/lib/dashboards/bins'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const meta = { registry_digest: 'd', api_version: '1' }
const ok = (result: unknown) => json({ ok: true, result, meta })

const REQUEST: ViewportRequest = {
  source_id: 'src',
  source_revision: 5,
  kind: 'line',
  x_axis: 'ts',
  y_axis: 'v',
  units: '',
  filter_digest: '',
  domain: { x_min: 0, x_max: 100, y_min: 0, y_max: 10 },
  pixel_width: 100,
  pixel_height: 50,
  binning_revision: 2,
  byte_ceiling: 100_000,
}
const LIMITS = { formulaRevision: 'f1', maxBins: 100, maxBytes: 100_000 }

function serve() {
  const ops: string[] = []
  global.fetch = vi.fn((input: RequestInfo | URL) => {
    const url = String(input)
    if (url === '/auth/session') return Promise.resolve(json({ authenticated: true, csrf_token: 'c' }))
    const op = url.replace('/api/v1/ops/', '')
    ops.push(op)
    if (op === 'graph.viewport.bins')
      return Promise.resolve(
        ok({
          value: {
            bins: { kind: 'line', bins: [{ col: 0, first: 1, last: 2, min: 0, max: 3, count: 4, gap_before: false }] },
            source_revision: 5,
            viewport: { domain: REQUEST.domain, pixel_width: 100, pixel_height: 50 },
            binning_revision: 2,
            source_cardinality: 1_000_000_000,
            query_digest: 'dg',
          },
        }),
      )
    if (op === 'graph.selection.resolve')
      return Promise.resolve(
        ok({ value: { points: [{ ts: 1, values: [2] }], total_count: 1, truncated: false, source_revision: 5 } }),
      )
    return Promise.resolve(json({}, 404))
  }) as unknown as typeof fetch
  return ops
}

const projection = {
  result: {
    adapterId: 'fake',
    shape: 'rows',
    payload: null,
    stats: { elapsedMs: 1, rowCount: 0, truncated: false },
    degraded: null,
    sources: [],
  },
  rows: { columns: [], rows: [] },
  graph: null,
} as unknown as ResultProjection

function probe(declares: boolean, seen: (props: RendererProps) => void): AtlasRenderer {
  return {
    id: 'probe',
    label: 'probe',
    icon: Circle,
    priority: 1,
    accepts: () => true,
    viewport: declares ? { kinds: ['scatter', 'line'] } : undefined,
    component: (props) => {
      seen(props)
      return <p>drawn</p>
    },
  }
}

const mount = (renderer: AtlasRenderer) =>
  render(
    <ResultCanvas
      projection={projection}
      renderer={renderer}
      accepting={[renderer]}
      onPickRenderer={() => undefined}
      loading={false}
      error={null}
      adapter={{} as never}
      ctx={{} as never}
      selection={null}
      onSelect={() => undefined}
    />,
  )

describe('atlas viewport wiring', () => {
  // spec: OVERSTORY-APPS-R001.2.3
  // spec: OVERSTORY-APPS-R033.3
  it('hands the viewport transport only to a renderer that declares the capability', () => {
    const seen = vi.fn()
    mount(probe(true, seen))
    expect(screen.getByText('drawn')).toBeTruthy()
    expect(seen.mock.calls[0]?.[0].viewport).toBe(atlasViewportTransport)
    const none = vi.fn()
    mount(probe(false, none))
    expect(none.mock.calls[0]?.[0].viewport).toBeUndefined()
    expect(viewportTransportFor(ohlcAtlasRenderer)).toBe(atlasViewportTransport)
  })

  // spec: OVERSTORY-APPS-R001.2.3
  // spec: OVERSTORY-APPS-R033.3
  it('sends bin and select requests only through the typed Arbora operations', async () => {
    const ops = serve()
    expect(atlasViewportTransport.bins).toBe(readViewportBins)
    expect(atlasViewportTransport.select).toBe(resolveBinSelection)
    const bins = await atlasViewportTransport.bins(REQUEST, LIMITS)
    expect(bins.kind).toBe('ready')
    const selected = await atlasViewportTransport.select(REQUEST, { kind: 'aggregate_bin', bin_id: 0 }, 5)
    expect(selected.kind).toBe('ready')
    expect(ops).toEqual(['graph.viewport.bins', 'graph.selection.resolve'])
  })

  // spec: OVERSTORY-APPS-R033.3
  it('refuses before any request when the owner limits are absent', async () => {
    const ops = serve()
    expect(await atlasViewportTransport.bins(REQUEST, null)).toEqual({ kind: 'error', code: 'LIMITS_ABSENT' })
    expect(ops).toEqual([])
  })
})
