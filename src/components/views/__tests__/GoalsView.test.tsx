import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import GoalsView from '@/components/views/GoalsView'

const json = (body: unknown) =>
  new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
const envelope = (result: unknown) => json({ ok: true, result, meta: { registry_digest: 'd', api_version: '1' } })

describe('GoalsView', () => {
  // spec: OVERSTORY-APPS-R006.3
  it('refused fleets call shows not available', async () => {
    global.fetch = vi.fn((input: RequestInfo | URL) => {
      const url = String(input)
      if (url === '/auth/session') return Promise.resolve(json({ authenticated: true, csrf_token: 'c' }))
      if (url === '/api/v1/ops/agents.goals.list')
        return Promise.resolve(envelope({ value: { goals: [{ goal_id: 'g1', fleet_id: 'fleet-a' }] } }))
      if (url === '/api/v1/ops/sessions.browse') return Promise.resolve(envelope({ sessions: [], partial: false }))
      if (url === '/api/v1/ops/fleet.status') return Promise.resolve(new Response('{}', { status: 503 }))
      return Promise.resolve(json([]))
    }) as unknown as typeof fetch
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })
    render(
      <QueryClientProvider client={client}>
        <GoalsView />
      </QueryClientProvider>,
    )
    expect(await screen.findByText('Fleets not available')).toBeInTheDocument()
    const link = await screen.findByTestId('goal-link')
    expect(link).not.toHaveTextContent('fleet-a')
  })
})
