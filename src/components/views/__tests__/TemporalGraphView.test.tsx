import { describe, it, expect, beforeEach, vi } from 'vitest'
import { screen, waitFor, fireEvent } from '@testing-library/react'
import TemporalGraphView, { expiredEdgesAt } from '@/components/views/TemporalGraphView'
import { PageContextProvider } from '@/lib/page-context'
import { renderWithProviders } from '@/__tests__/fixtures'
import { graphFetch } from '@/__tests__/graph-ops'

// D-WUI-6 (pre-existing, distinct from the hostile-payload update also filed
// under this id) — see GraphView.test.tsx's identical helper for the full
// rationale: usePageContextPublisher throws without a PageContextProvider
// ancestor, which neither render call here supplied.
function renderTemporalGraphView() {
  return renderWithProviders(
    <PageContextProvider route="/temporal-graph" view="temporalgraph">
      <TemporalGraphView />
    </PageContextProvider>,
  )
}

describe('expiredEdgesAt', () => {
  const edge = (source: string, target: string, validFrom?: number, validUntil?: number) => ({
    source,
    target,
    type: 'R',
    validFrom,
    validUntil,
  })

  it('names the edges that do not hold at the instant', () => {
    const edges = [edge('a', 'b'), edge('b', 'c', 200), edge('c', 'd', 0, 100), edge('d', 'e', 100, 101)]
    expect([...expiredEdgesAt(edges, 100)]).toEqual(['b|c', 'c|d'])
  })

  it('keeps a pair of nodes live while one of its edges holds', () => {
    expect(expiredEdgesAt([edge('a', 'b', 0, 10), edge('a', 'b', 50)], 60).size).toBe(0)
  })
})

describe('TemporalGraphView component', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders the temporal scrubber header and slider', async () => {
    renderTemporalGraphView()
    await waitFor(() => {
      expect(screen.getByText('Temporal Graph')).toBeInTheDocument()
      expect(screen.getByRole('slider', { name: 'temporal-scrubber' })).toBeInTheDocument()
    })
  })

  it('greys the edges that do not hold at the chosen time', async () => {
    const day = 24 * 60 * 60 * 1000
    const answers = {
      nodes: ['n1', 'n2', 'n3'].map((id) => ({ id, labels: ['Memory'], properties: { name: id } })),
      edges: [
        { source: 'n1', type: 'R', target: 'n2', validFrom: Date.now() - 60 * day },
        { source: 'n2', type: 'R', target: 'n3', validFrom: Date.now() - 5 * day },
      ],
      totals: { nodes: 3, edges: 2 },
      types: {},
    }
    global.fetch = vi.fn(graphFetch(({ kind }) => answers[kind]))
    renderTemporalGraphView()

    const slider = await screen.findByRole('slider', { name: 'temporal-scrubber' })
    await screen.findByText(/^Expired:\s*0$/)
    fireEvent.change(slider, { target: { value: '50' } })
    expect(await screen.findByText(/^Expired:\s*1$/)).toBeInTheDocument()
  })
})
