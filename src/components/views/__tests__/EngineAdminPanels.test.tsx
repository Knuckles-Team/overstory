// spec: OVERSTORY-API-R012.12
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/__tests__/fixtures'
import BackupPanel from '@/components/views/admin/BackupPanel'
import TenantsPanel from '@/components/views/admin/TenantsPanel'

const meta = { registry_digest: 'd', api_version: 'v1' }
function serve(answers: Record<string, unknown>) {
  const fetcher = vi.fn((url: string, _init?: RequestInit) => {
    if (url === '/auth/session') return Promise.resolve(Response.json({ authenticated: true, csrf_token: 'c' }))
    const result = answers[url.replace('/api/v1/ops/', '')]
    const error = { code: 'UNAVAILABLE', source: 'arbora', message: 'no', retryable: true }
    return Promise.resolve(
      result
        ? Response.json({ ok: true, result: { value: result }, meta })
        : Response.json({ ok: false, error, meta }, { status: 503 }),
    )
  })
  vi.stubGlobal('fetch', fetcher)
  return fetcher
}
afterEach(() => vi.unstubAllGlobals())

describe('the engine side of the admin console', () => {
  it('lists the readable graphs and the nodes of each source, and marks a failed read', async () => {
    const graph = { graph_iri: 'graph:mine', tenant_id: 't', commons: false, lifecycle: 'active' }
    serve({
      'tenants.graphs.list': { graphs: [graph], next_cursor: null },
      'graph.stats.read': { node_count: 7, by_source: [{ source: 'records-mcp', node_count: 7 }] },
    })
    const first = renderWithProviders(<TenantsPanel />)
    expect(await screen.findByText('graph:mine')).toBeVisible()
    expect(await screen.findByText('records-mcp 7')).toBeVisible()
    first.unmount()
    serve({})
    renderWithProviders(<TenantsPanel />)
    expect(await screen.findByText(/The list of graphs/)).toBeVisible()
    expect(screen.queryByText('No graph is shared with you.')).not.toBeInTheDocument()
  })

  it('starts a backup once with a key and shows its receipt', async () => {
    const fetcher = serve({ 'ops.backup': { tenant: 't', backup_id: 'b-1', status: 'reserved' } })
    renderWithProviders(<BackupPanel />)
    await userEvent.type(screen.getByLabelText('Backup label'), 'before upgrade')
    await userEvent.click(screen.getByRole('button', { name: 'Start backup' }))
    expect(await screen.findByText('b-1')).toBeVisible()
    const init = fetcher.mock.calls.at(-1)?.[1]
    expect(init?.body).toBe(JSON.stringify({ label: 'before upgrade' }))
    expect(new Headers(init?.headers).get('Idempotency-Key')).toBeTruthy()
  })
})
