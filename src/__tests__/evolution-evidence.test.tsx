import { describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import ObservabilityView from '@/components/views/ObservabilityView'
import { EvolutionEvidencePanel } from '@/components/dashboards/EvolutionEvidencePanel'
import { renderWithProviders } from '@/__tests__/fixtures'
import { proposalSchema, readProposals } from '@/lib/evolution-evidence'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const envelope = (result: unknown) => json({ ok: true, result, meta: { registry_digest: 'd', api_version: '1' } })

function serve(proposals: Response | unknown[]) {
  const urls: string[] = []
  global.fetch = vi.fn((input: RequestInfo | URL) => {
    const url = String(input)
    urls.push(url)
    if (url === '/auth/session') return Promise.resolve(json({ authenticated: true, csrf_token: 'c' }))
    if (url === '/api/v1/ops/evolution.proposals.list')
      return Promise.resolve(
        Array.isArray(proposals) ? envelope({ value: { items: proposals, next_cursor: null } }) : proposals,
      )
    return Promise.resolve(json({}, 404))
  }) as unknown as typeof fetch
  return urls
}

const PROPOSAL = { id: 'prop-1', state: 'pending_review', digest: 'abc123' }

describe('evolution evidence', () => {
  // spec: OVERSTORY-APPS-R004.7.1, OVERSTORY-APPS-R032.1
  it('keeps proposal identity apart from calibration, coverage and run metrics', async () => {
    expect(proposalSchema.safeParse(PROPOSAL).success).toBe(true)
    expect(proposalSchema.safeParse({ ...PROPOSAL, coverage: 0.9 }).success).toBe(false)
    expect(proposalSchema.safeParse({ ...PROPOSAL, calibration: 0.1 }).success).toBe(false)
    expect(proposalSchema.safeParse({ ...PROPOSAL, cost_usd: 3 }).success).toBe(false)
    serve([PROPOSAL])
    const reply = await readProposals()
    expect(reply).toEqual({ kind: 'ready', result: { proposals: [PROPOSAL], nextCursor: null } })
  })

  // spec: OVERSTORY-APPS-R004.7.4, OVERSTORY-APPS-R032.4
  it('shows runs, trace digests and progress as unavailable and infers none of them', async () => {
    serve([PROPOSAL])
    renderWithProviders(<EvolutionEvidencePanel />)
    const row = await screen.findByTestId('evolution-proposal')
    expect(row).toHaveTextContent('prop-1 · pending_review')
    expect(row).toHaveTextContent('Revision digest abc123')
    const provenance = within(row).getByRole('list', { name: 'Unavailable provenance of prop-1' })
    expect(provenance).toHaveTextContent('source runs: unavailable')
    expect(provenance).toHaveTextContent('trace digests: unavailable')
    expect(provenance).toHaveTextContent('progress: unavailable')
    expect(screen.queryByRole('button')).toBeNull()
  })

  // spec: OVERSTORY-APPS-R004.7.4, OVERSTORY-APPS-R032.4
  it('an absent operation is blocked, not an empty list', async () => {
    serve(json({}, 404))
    renderWithProviders(<EvolutionEvidencePanel />)
    expect(await screen.findByText(/not served, so no proposal, run or progress is shown/)).toBeInTheDocument()
    expect(screen.queryByTestId('evolution-proposal')).toBeNull()
  })

  // spec: OVERSTORY-APPS-R004.7.4, OVERSTORY-APPS-R032.4
  it('an incompatible producer shape reads as a transport failure and shows no proposal', async () => {
    serve([{ id: 'p', state: 'x' }])
    renderWithProviders(<EvolutionEvidencePanel />)
    expect(await screen.findByText(/could not be reached/)).toBeInTheDocument()
    expect(screen.queryByTestId('evolution-proposal')).toBeNull()
  })

  // spec: OVERSTORY-APPS-R004.7.3, OVERSTORY-APPS-R032.3
  it('is mounted beside the metrics in the observability view and reads through invoke', async () => {
    const urls = serve([PROPOSAL])
    const { user } = renderWithProviders(<ObservabilityView />)
    await user.click(await screen.findByRole('tab', { name: /metrics/i }))
    expect(await screen.findByTestId('evolution-proposal')).toBeInTheDocument()
    expect(urls).toContain('/api/v1/ops/evolution.proposals.list')
  })
})
