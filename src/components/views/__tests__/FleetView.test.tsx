// spec: OVERSTORY-API-R012.12
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/__tests__/fixtures'
import FleetView from '@/components/views/FleetView'

const meta = { registry_digest: 'd', api_version: 'v1' }
let refused: Set<string>
let children: Record<string, unknown>
let items: unknown[]
let calls: { op: string; body: unknown; key: string | null }[]

function result(op: string): unknown {
  if (op === 'fleet.status') return { value: { children } }
  if (op === 'agents.tasks.list') return { value: { items, next_cursor: null } }
  return { value: {} }
}
function answer(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = String(input)
  if (url === '/auth/session') return Promise.resolve(Response.json({ authenticated: true, csrf_token: 'c' }))
  const op = url.replace('/api/v1/ops/', '')
  const key = new Headers(init?.headers).get('Idempotency-Key')
  calls.push({ op, body: JSON.parse(String(init?.body)), key })
  if (refused.has(op)) {
    const error = { code: 'UNAVAILABLE', source: 'arbora', message: 'no', retryable: true }
    return Promise.resolve(Response.json({ ok: false, error, meta }, { status: 503 }))
  }
  return Promise.resolve(Response.json({ ok: true, result: result(op), meta }))
}
const task = (id: string, state: string, run: string | null = `run-${id}`) => ({
  task_id: id,
  agent_id: `agent-${id}`,
  state,
  step: 0,
  updated_at_ms: null,
  error_code: state === 'failed' ? 'FAILED' : null,
  run_id: run,
})

beforeEach(() => {
  refused = new Set()
  children = {
    'records-mcp': { state: 'up', title: 'Records', restart_count: 1, in_flight: 2, queued: 3, breaker: 'closed' },
    'mail-mcp': { state: 'failed', breaker: 'open' },
  }
  items = [task('one', 'active'), task('two', 'queued'), task('three', 'done'), task('four', 'failed')]
  calls = []
  vi.stubGlobal('fetch', vi.fn(answer))
})
afterEach(() => vi.unstubAllGlobals())

const openWork = async () => {
  await userEvent.click(await screen.findByRole('tab', { name: 'Running agents' }))
}

describe('FleetView', () => {
  it('shows the state of each connector and marks what is held back', async () => {
    renderWithProviders(<FleetView />)
    const records = (await screen.findByText('Records')).closest('li')!
    expect(records).toHaveTextContent('up')
    expect(records).toHaveTextContent('2 running, 3 waiting, 1 restarts')
    expect(screen.getByText('mail-mcp').closest('li')).toHaveTextContent('calls held back (open)')
    expect(screen.getByText('Connectors not running').previousElementSibling).toHaveTextContent('1')
  })

  it('never shows a failed read as an empty fleet', async () => {
    refused = new Set(['fleet.status', 'agents.tasks.list'])
    renderWithProviders(<FleetView />)
    expect(await screen.findByText(/Connector health/)).toBeVisible()
    expect(screen.queryByText('Arbora runs no connector.')).not.toBeInTheDocument()
    await openWork()
    expect(await screen.findByText(/The task list/)).toBeVisible()
    expect(screen.queryByText('No agent of yours runs now.')).not.toBeInTheDocument()
  })

  it('lists open tasks only and pauses the run, but stops the task', async () => {
    renderWithProviders(<FleetView />)
    await openWork()
    const active = (await screen.findByText('agent-one')).closest('li')!
    expect(screen.queryByText('agent-three')).not.toBeInTheDocument()
    expect(within(screen.getByText('agent-two').closest('li')!).queryByRole('button', { name: /Pause/ })).toBeNull()
    fireEvent.click(within(active).getByRole('button', { name: 'Pause one' }))
    await waitFor(() => {
      expect(calls.find((call) => call.op === 'agents.tasks.pause')?.body).toEqual({ run_id: 'run-one' })
    })
    await waitFor(() => {
      expect(within(active).getByRole('button', { name: 'Stop one' })).toBeEnabled()
    })
    fireEvent.click(within(active).getByRole('button', { name: 'Stop one' }))
    await waitFor(() => {
      expect(calls.find((call) => call.op === 'agents.tasks.cancel')?.body).toEqual({ task_id: 'one' })
    })
    // Every change carries a key; a read never does.
    for (const call of calls) expect(Boolean(call.key)).toBe(/\.(pause|cancel)$/.test(call.op))
  })
})
