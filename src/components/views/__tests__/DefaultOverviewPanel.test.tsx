// spec: OVERSTORY-API-R012.12
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import DefaultOverviewPanel from '@/components/views/DefaultOverviewPanel'

function modelsEnvelope(models: unknown[]) {
  return {
    ok: true,
    result: { value: { kind: 'chat', models } },
    meta: { registry_digest: 'digest', api_version: 'v1' },
  }
}

const served = (value: unknown) => ({ ok: true, result: { value }, meta: { registry_digest: 'd', api_version: 'v1' } })

/** Route-aware fetch mock: pattern → { status, body } (body is the raw gateway envelope). */
function mockFetch(map: Record<string, { status?: number; body?: unknown }>) {
  return vi.fn((input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input.toString()
    for (const [pattern, spec] of Object.entries(map)) {
      if (url.includes(pattern)) {
        const status = spec.status ?? 200
        return Promise.resolve({
          ok: status >= 200 && status < 300,
          status,
          json: () => Promise.resolve(spec.body ?? {}),
          text: () => Promise.resolve(''),
        }) as unknown as Promise<Response>
      }
    }
    return Promise.resolve({
      ok: false,
      status: 404,
      json: () => Promise.resolve({}),
      text: () => Promise.resolve('not mocked'),
    }) as unknown as Promise<Response>
  })
}

describe('DefaultOverviewPanel', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('renders real counts from every backing surface when all succeed', async () => {
    global.fetch = mockFetch({
      // W-10: the "System Prompts" tile reads the SAME store as the Prompts
      // Registry (`/api/enhanced/prompts`), not the separate KG-backed
      // `/api/enhanced/prompts/graph` collection.
      '/api/enhanced/prompts': { body: [{ name: 'a' }, { name: 'b' }, { name: 'c' }] },
      '/api/enhanced/tools': {
        body: {
          source: 'medulla',
          counts: { servers: 1, tools: 4, skills: 2, workflows: 1 },
        },
      },
      '/auth/session': { body: { authenticated: true, csrf_token: 'csrf-test' } },
      '/api/v1/ops/models.list': { body: modelsEnvelope([{ id: 'gpt' }, { id: 'claude' }]) },
      '/api/v1/ops/graph.stats.read': {
        body: served({ node_count: 43579, by_source: [{ source: 'records', node_count: 43579 }] }),
      },
      '/api/v1/ops/ops.doctor': {
        body: served({
          tenant: 't',
          status: 'healthy',
          checks: { engine: { status: 'ok' }, runtime: { status: 'ok' } },
        }),
      },
    }) as unknown as typeof fetch

    render(<DefaultOverviewPanel />)

    await waitFor(() => {
      expect(screen.getByText('43,579')).toBeInTheDocument() // KG nodes
    })
    expect(screen.getByText('3')).toBeInTheDocument() // prompts
    expect(screen.getByText('7')).toBeInTheDocument() // tools + skills + workflows
    expect(screen.getByText('2')).toBeInTheDocument() // models
    expect(screen.getByText('healthy')).toBeInTheDocument() // health status
    // No "unavailable" badge anywhere when every surface succeeded.
    expect(screen.queryByText('unavailable')).not.toBeInTheDocument()
  })

  it('marks a tile unavailable — never a fabricated zero — when its backend call fails', async () => {
    global.fetch = mockFetch({
      '/api/enhanced/prompts': { body: [] },
      '/api/enhanced/tools': {
        body: { source: 'medulla', counts: { servers: 0, tools: 0, skills: 0, workflows: 0 } },
      },
      '/auth/session': { body: { authenticated: true, csrf_token: 'csrf-test' } },
      '/api/v1/ops/models.list': { body: modelsEnvelope([]) },
      '/api/v1/ops/graph.stats.read': { status: 503 },
      '/api/v1/ops/ops.doctor': { body: served({ tenant: 't', status: 'degraded', checks: {} }) },
    }) as unknown as typeof fetch

    render(<DefaultOverviewPanel />)

    await waitFor(() => {
      expect(screen.getByText('unavailable')).toBeInTheDocument()
    })
    // The KG tile shows the unavailable badge, not a "0" that would be
    // indistinguishable from a genuinely empty graph.
    expect(screen.getAllByText('unavailable')).toHaveLength(1)
  })

  it('shows the shared loading status message (OVERSTORY-DESIGN-R006), not a textless skeleton, before any tile resolves', () => {
    global.fetch = vi.fn(() => new Promise(() => undefined)) as unknown as typeof fetch

    render(<DefaultOverviewPanel />)

    expect(screen.getAllByText('Loading…').length).toBe(5)
    expect(screen.getAllByRole('status').length).toBe(5)
  })
})
