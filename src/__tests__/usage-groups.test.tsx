import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import ObservabilityView from '@/components/views/ObservabilityView'
import { UsageGroupsPanel } from '@/components/usage/UsageGroupsPanel'
import { renderWithProviders } from '@/__tests__/fixtures'
import { groupCurrencies, readGroupedUsage, usageGroupSchema } from '@/lib/usage-served'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const envelope = (result: unknown) => json({ ok: true, result, meta: { registry_digest: 'd', api_version: '1' } })

const group = (key: string, extra: Record<string, unknown> = {}) => ({
  key,
  calls: 3,
  tokens_in: 100,
  tokens_out: 40,
  tokens_cached: 60,
  errors: 0,
  cost_micro: 2500,
  currency: 'USD',
  latency_p95_ms: 120,
  ...extra,
})

function serve(groups: unknown[], watermark: number | null = 99) {
  const calls: Record<string, unknown>[] = []
  global.fetch = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    if (url === '/auth/session') return Promise.resolve(json({ authenticated: true, csrf_token: 'c' }))
    if (url === '/api/v1/ops/usage.read') {
      calls.push(JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>)
      return Promise.resolve(envelope({ value: { view: 'rollup', groups, index_watermark_ms: watermark, days: [] } }))
    }
    return Promise.resolve(json({}, 404))
  }) as unknown as typeof fetch
  return calls
}

describe('indexed usage groups', () => {
  // spec: OVERSTORY-APPS-R004.8.1
  it('keeps an unpriced group distinct from a zero cost and rejects a cost without a currency', async () => {
    expect(usageGroupSchema.safeParse(group('m', { cost_micro: null, currency: null })).success).toBe(true)
    expect(usageGroupSchema.safeParse(group('m', { currency: null })).success).toBe(false)
    serve([group('m1', { cost_micro: 0 }), group('m2', { cost_micro: null, currency: null })])
    const reply = await readGroupedUsage('model')
    if (reply.kind !== 'ready') throw new Error('expected a ready reply')
    expect(reply.result.groups.map((g) => g.cost_micro)).toEqual([0, null])
    expect(reply.result.watermarkMs).toBe(99)
    expect(groupCurrencies(reply.result.groups)).toEqual(['USD'])
  })

  // spec: OVERSTORY-APPS-R004.8.1
  it('rejects a group read of the wrong shape', async () => {
    serve([{ key: 'm', calls: -1 }])
    expect((await readGroupedUsage('agent')).kind).toBe('error')
  })

  // spec: OVERSTORY-APPS-R004.8.3
  it('the metrics tab reads the grouped rollup through usage.read and never adds token categories', async () => {
    const calls = serve([group('gpt-a'), group('gpt-b', { cost_micro: null, currency: null })])
    const { user } = renderWithProviders(<ObservabilityView />)
    await user.click(await screen.findByRole('tab', { name: /metrics/i }))
    const rows = await screen.findAllByTestId('usage-group')
    expect(rows).toHaveLength(2)
    expect(within(rows[0]).getByText('2500 micro USD')).toBeInTheDocument()
    expect(within(rows[1]).getByText('not priced')).toBeInTheDocument()
    expect(calls[0]).toEqual({ group_by: 'model' })
    expect(document.body).not.toHaveTextContent('140')
  })

  // spec: OVERSTORY-APPS-R004.8.3
  it('regroups by project and agent and filters by time window', async () => {
    const calls = serve([group('p1')])
    renderWithProviders(<UsageGroupsPanel />)
    await screen.findAllByTestId('usage-group')
    fireEvent.click(screen.getByRole('button', { name: 'project' }))
    await waitFor(() => {
      expect(calls.some((call) => call.group_by === 'project')).toBe(true)
    })
    fireEvent.click(screen.getByRole('button', { name: 'Last day' }))
    await waitFor(() => {
      expect(calls.some((call) => typeof call.from_ms === 'number')).toBe(true)
    })
  })

  // spec: OVERSTORY-APPS-R004.8.3
  it('an absent operation reads unavailable, not an empty result', async () => {
    global.fetch = vi.fn((input: RequestInfo | URL) =>
      Promise.resolve(
        String(input) === '/auth/session' ? json({ authenticated: true, csrf_token: 'c' }) : json({}, 404),
      ),
    ) as unknown as typeof fetch
    renderWithProviders(<UsageGroupsPanel />)
    expect(await screen.findByText(/not served yet/)).toBeInTheDocument()
    expect(screen.queryByTestId('usage-group')).toBeNull()
  })
})
