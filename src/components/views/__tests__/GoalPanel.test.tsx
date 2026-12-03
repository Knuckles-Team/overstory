import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import GoalPanel from '@/components/views/GoalPanel'

const envelope = (result: unknown) =>
  new Response(JSON.stringify({ ok: true, result, meta: { registry_digest: 'd', api_version: '1' } }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
const json = (body: unknown) =>
  new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })

const GOALS = {
  value: {
    goals: [
      { goal_id: 'g1', session_id: 's1', fleet_id: 'fleet-a' },
      { goal_id: 'g2', session_id: 'ghost', fleet_id: 'fleet-a' },
      { goal_id: 'g3' },
    ],
  },
}
const SESSIONS = {
  sessions: [{ harness_id: 'h', source_session_id: 's1', status: 'indexed' }],
  partial: false,
}
const FLEETS = { value: { children: { 'fleet-a': {} } } }

let calls: string[]

function serve(refuse: string[] = []) {
  calls = []
  global.fetch = vi.fn((input: RequestInfo | URL) => {
    const url = String(input)
    calls.push(url)
    if (url === '/auth/session') return Promise.resolve(json({ authenticated: true, csrf_token: 'c' }))
    const op = url.replace('/api/v1/ops/', '')
    if (refuse.includes(op)) return Promise.resolve(new Response('{}', { status: 404 }))
    const bodies: Record<string, unknown> = {
      'agents.goals.list': GOALS,
      'sessions.browse': SESSIONS,
      'fleet.status': FLEETS,
    }
    return Promise.resolve(envelope(bodies[op]))
  }) as unknown as typeof fetch
}

function renderPanel() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })
  return render(
    <QueryClientProvider client={client}>
      <GoalPanel />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  serve()
})

describe('GoalPanel', () => {
  // spec: OVERSTORY-APPS-R006.2
  it('three calls, no direct fetch', async () => {
    renderPanel()
    await screen.findByText(/g1/, { selector: '[data-testid="goal-link"] *' })
    const ops = calls.filter((url) => url.startsWith('/api/v1/ops/'))
    expect(ops.sort()).toEqual([
      '/api/v1/ops/agents.goals.list',
      '/api/v1/ops/fleet.status',
      '/api/v1/ops/sessions.browse',
    ])
    expect(calls.filter((url) => url !== '/auth/session' && !url.startsWith('/api/v1/ops/'))).toEqual([])
  })

  // spec: OVERSTORY-APPS-R006
  it('filters the panel by goal and drops a goal whose session was not returned', async () => {
    renderPanel()
    await screen.findAllByTestId('goal-link')
    expect(screen.getAllByTestId('goal-link')).toHaveLength(2)
    expect(screen.queryByRole('button', { name: 'g2' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'g3' }))
    const rows = screen.getAllByTestId('goal-link')
    expect(rows).toHaveLength(1)
    expect(rows[0]).toHaveTextContent('g3 · no session link · no fleet link')
  })

  // spec: OVERSTORY-APPS-R006.3
  it('a refused fleets call shows not available and invents no fleet link', async () => {
    serve(['fleet.status'])
    renderPanel()
    expect(await screen.findByText('Fleets not available')).toBeInTheDocument()
    await waitFor(() => {
      expect(screen.getAllByTestId('goal-link').length).toBeGreaterThan(0)
    })
    for (const row of screen.getAllByTestId('goal-link')) expect(row).not.toHaveTextContent(/fleet-a/)
    expect(screen.getAllByTestId('goal-link')[0]).toHaveTextContent('session s1')
  })

  // spec: OVERSTORY-APPS-R006.3
  it('a refused goals call shows not available with no link at all', async () => {
    serve(['agents.goals.list'])
    renderPanel()
    expect(await screen.findByText('Goals not available')).toBeInTheDocument()
    expect(screen.queryAllByTestId('goal-link')).toHaveLength(0)
  })
})
