import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { BoundedViewportChart } from '@/components/dashboards/BoundedViewportChart'
import { renderWithProviders } from '@/__tests__/fixtures'
import {
  LIMIT_EXCEEDED,
  STALE_VIEWPORT,
  lineRuns,
  readOwnerLimits,
  readViewportBins,
  resolveBinSelection,
  viewportRequestSchema,
  type LineBin,
  type ViewportRequest,
} from '@/lib/dashboards/bins'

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
const lb = (col: number, gap: boolean): LineBin => ({
  col,
  first: 1,
  last: 2,
  min: 0,
  max: 3,
  count: 4,
  gap_before: gap,
})

const answer = (
  over: Record<string, unknown> = {},
  bins: unknown = { kind: 'line', bins: [lb(0, false), lb(1, false), lb(5, true)] },
) =>
  ok({
    value: {
      bins,
      source_revision: 5,
      viewport: { domain: REQUEST.domain, pixel_width: 100, pixel_height: 50 },
      binning_revision: 2,
      source_cardinality: 1_000_000_000,
      query_digest: 'dg',
      ...over,
    },
  })

function serve(handlers: Record<string, (body: Record<string, unknown>) => Response>) {
  const calls: { op: string; body: Record<string, unknown> }[] = []
  global.fetch = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    if (url === '/auth/session') return Promise.resolve(json({ authenticated: true, csrf_token: 'c' }))
    const op = url.replace('/api/v1/ops/', '')
    const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>
    calls.push({ op, body })
    const handler = handlers[op]
    return Promise.resolve(handler ? handler(body) : json({}, 404))
  }) as unknown as typeof fetch
  return calls
}

describe('viewport bins model', () => {
  // spec: OVERSTORY-APPS-R001.2.1
  // spec: OVERSTORY-APPS-R033.1
  it('keeps scatter bins and line columns as distinct variants with count, extrema and cardinality', async () => {
    serve({
      'graph.viewport.bins': (body) =>
        (body.request as ViewportRequest).kind === 'line'
          ? answer()
          : answer({}, { kind: 'scatter', bins: [{ id: 3, count: 9, x_min: 0, x_max: 5, y_min: 0, y_max: 5 }] }),
    })
    const line = await readViewportBins(REQUEST, LIMITS)
    if (line.kind !== 'ready') throw new Error('expected ready')
    expect(line.result.kind).toBe('line')
    expect(line.result.evidence.sourceCardinality).toBe(1_000_000_000)
    expect(line.result.evidence.pixelWidth).toBe(100)
    const scatter = await readViewportBins({ ...REQUEST, kind: 'scatter' }, LIMITS)
    expect(scatter.kind === 'ready' && scatter.result.kind).toBe('scatter')
    expect(viewportRequestSchema.safeParse({ ...REQUEST, pixel_width: 0 }).success).toBe(false)
  })

  // spec: OVERSTORY-APPS-R001.2.4
  // spec: OVERSTORY-APPS-R033.4
  it('refuses absent limits, an over-limit ceiling and a stale reply, and never joins across a gap', async () => {
    const calls = serve({ 'graph.viewport.bins': () => answer({ source_revision: 6 }) })
    expect(await readViewportBins(REQUEST, null)).toEqual({ kind: 'error', code: 'LIMITS_ABSENT' })
    expect(await readViewportBins({ ...REQUEST, byte_ceiling: 200_000 }, LIMITS)).toEqual({
      kind: 'error',
      code: 'INVALID_REQUEST',
    })
    expect(calls).toEqual([])
    expect(await readViewportBins(REQUEST, LIMITS)).toEqual({ kind: 'error', code: STALE_VIEWPORT })
    expect(lineRuns([lb(0, false), lb(1, false), lb(5, true), lb(6, false)]).map((run) => run.length)).toEqual([2, 2])
    expect(readOwnerLimits({ formulaRevision: 'f', maxBins: 0, maxBytes: 5 })).toBeNull()
    expect(readOwnerLimits({ formulaRevision: 'f', maxBins: 1.5, maxBytes: 5 })).toBeNull()
    expect(readOwnerLimits({ formulaRevision: 'f', maxBins: Infinity, maxBytes: 5 })).toBeNull()
    expect(readOwnerLimits(LIMITS)).toEqual(LIMITS)
  })

  // spec: OVERSTORY-APPS-R001.2.4
  // spec: OVERSTORY-APPS-R033.4
  it('refuses a selection reply for another revision and labels it aggregate', async () => {
    serve({
      'graph.selection.resolve': () =>
        ok({ value: { points: [], total_count: 7, truncated: true, source_revision: 5 } }),
    })
    const good = await resolveBinSelection(REQUEST, { kind: 'aggregate_bin' }, 5)
    expect(good.kind === 'ready' && good.result).toMatchObject({
      precision: 'aggregate',
      totalCount: 7,
      truncated: true,
    })
    expect(await resolveBinSelection(REQUEST, { kind: 'aggregate_bin' }, 6)).toEqual({
      kind: 'error',
      code: STALE_VIEWPORT,
    })
  })

  // spec: OVERSTORY-APPS-R001.2.5
  // spec: OVERSTORY-APPS-R033.5
  it('enforces integer bin and byte limits before drawing and records the evidence', async () => {
    serve({ 'graph.viewport.bins': () => answer() })
    const tight = await readViewportBins(REQUEST, { ...LIMITS, maxBins: 2 })
    expect(tight).toEqual({ kind: 'error', code: LIMIT_EXCEEDED })
    const small = await readViewportBins(REQUEST, { ...LIMITS, maxBytes: 100_000 })
    if (small.kind !== 'ready') throw new Error('expected ready')
    expect(small.result.evidence).toMatchObject({
      formulaRevision: 'f1',
      binningRevision: 2,
      pixelWidth: 100,
      pixelHeight: 50,
      sourceCardinality: 1_000_000_000,
      bins: 3,
    })
    expect(small.result.evidence.bytes).toBeGreaterThan(0)
  })
})

describe('viewport chart behavior', () => {
  // spec: OVERSTORY-APPS-R001.2.2
  // spec: OVERSTORY-APPS-R033.2
  it('draws gaps as separate runs, pans and zooms by a new viewport and resolves a bin as aggregate', async () => {
    const calls = serve({
      'graph.viewport.bins': (body) => {
        const request = body.request as ViewportRequest
        return answer(
          { viewport: { domain: request.domain, pixel_width: 100, pixel_height: 50 } },
          {
            kind: 'scatter',
            bins: [{ id: 3, count: 9, x_min: 0, x_max: 5, y_min: 0, y_max: 5 }],
          },
        )
      },
      'graph.selection.resolve': () =>
        ok({ value: { points: [], total_count: 9, truncated: false, source_revision: 5 } }),
    })
    renderWithProviders(<BoundedViewportChart initial={{ ...REQUEST, kind: 'scatter' }} limits={LIMITS} />)
    expect(await screen.findAllByTestId('scatter-bin')).toHaveLength(1)
    expect(screen.getByTestId('viewport-evidence').textContent).toContain('1000000000 source points')
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }))
    await waitFor(() => {
      expect(calls.filter((c) => c.op === 'graph.viewport.bins')).toHaveLength(2)
    })
    const zoomed = calls[calls.length - 1]?.body.request as ViewportRequest
    expect(zoomed.domain.x_max - zoomed.domain.x_min).toBe(50)
    fireEvent.click(await screen.findByTestId('scatter-bin'))
    expect((await screen.findByTestId('viewport-selection')).textContent).toContain('not an exact point')
  })

  // spec: OVERSTORY-APPS-R001.2.4
  it('shows a labelled state, and no chart, when owner limits are absent', async () => {
    const calls = serve({})
    renderWithProviders(<BoundedViewportChart initial={REQUEST} limits={null} />)
    expect(await screen.findByText(/No owner bin and byte limits are published/)).toBeTruthy()
    expect(screen.queryByRole('img')).toBeNull()
    expect(calls).toEqual([])
  })
})
