import { describe, it, expect, beforeEach, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import GraphView from '@/components/views/GraphView'
import { graphFetch, Refusal, type GraphRead } from '@/__tests__/graph-ops'
import { PageContextProvider } from '@/lib/page-context'
import {
  renderWithProviders,
  mockGraphStats,
  mockGraphNodes,
  mockGraphNodeTypes,
  mockGraphRelationships,
} from '@/__tests__/fixtures'

// D-WUI-6 (pre-existing, distinct from the hostile-payload update also filed
// under this id) — GraphView calls usePageContextPublisher, which throws
// synchronously without a PageContextProvider ancestor. This file's own
// render calls never supplied one, so all 10 tests here (+ TemporalGraphView's)
// crashed on mount regardless of fetch data. Wrapping locally here (not in
// the shared `renderWithProviders`, which ~35 other test files also use and
// whose components mostly don't touch page-context) is the surgical fix.
function renderGraphView(ui = <GraphView />) {
  return renderWithProviders(
    <PageContextProvider route="/graph" view="graph">
      {ui}
    </PageContextProvider>,
  )
}

// The default fetch shim in setup.ts serves the graph reads from the same fixtures.
// These tests assert against the live "Unified Graph Workspace" UI: summary
// badges (Nodes/Edges counts) and the Visual Canvas / Cypher Console / MAGMA
// Context tabs.
describe('GraphView Component', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders graph statistics correctly', async () => {
    renderGraphView()

    await waitFor(() => {
      expect(screen.getByText(new RegExp(`^Nodes:\\s*${mockGraphStats.total_nodes}$`))).toBeInTheDocument()
      expect(screen.getByText(new RegExp(`^Edges:\\s*${mockGraphStats.total_relationships}$`))).toBeInTheDocument()
    })
  })

  it('renders the workspace header', async () => {
    renderGraphView()

    await waitFor(() => {
      expect(screen.getByText('Unified Graph Workspace')).toBeInTheDocument()
    })
  })

  it('renders the three workspace tabs', async () => {
    renderGraphView()

    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /visual canvas/i })).toBeInTheDocument()
      expect(screen.getByRole('tab', { name: /cypher console/i })).toBeInTheDocument()
      expect(screen.getByRole('tab', { name: /magma context/i })).toBeInTheDocument()
    })
  })

  it('switches to the cypher console tab', async () => {
    const { user } = renderGraphView()

    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /cypher console/i })).toBeInTheDocument()
    })

    await user.click(screen.getByRole('tab', { name: /cypher console/i }))

    await waitFor(() => {
      expect(screen.getByText('Query Editor')).toBeInTheDocument()
      expect(screen.getByText('Execution Output')).toBeInTheDocument()
    })
    // OVERSTORY-DESIGN-R006: the shared empty status message before any query has been run.
    expect(
      screen.getByText('No active execution dataset found. Submit a query to inspect live nodes.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('status')).toBeInTheDocument()
  })

  it('switches to the MAGMA context tab', async () => {
    const { user } = renderGraphView()

    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /magma context/i })).toBeInTheDocument()
    })

    await user.click(screen.getByRole('tab', { name: /magma context/i }))

    await waitFor(() => {
      expect(screen.getByText('Retrieved Perspectives Context')).toBeInTheDocument()
    })
    // OVERSTORY-DESIGN-R006: the shared empty status message before any retrieval has run.
    expect(
      screen.getByText('No active MAGMA orthogonal context slices retrieved. Submit keywords above.'),
    ).toBeInTheDocument()
  })

  it('defaults to the visual canvas tab', async () => {
    renderGraphView()

    await waitFor(() => {
      const canvasTab = screen.getByRole('tab', { name: /visual canvas/i })
      expect(canvasTab).toHaveAttribute('data-state', 'active')
    })
  })

  it('handles refresh button click', async () => {
    const { user } = renderGraphView()

    const nodesBadge = new RegExp(`^Nodes:\\s*${mockGraphStats.total_nodes}$`)
    await waitFor(() => {
      expect(screen.getByText(nodesBadge)).toBeInTheDocument()
    })

    // The refresh control is the icon-only button carrying the lucide refresh icon.
    const refreshButton = screen.getAllByRole('button').find((btn) => btn.querySelector('svg.lucide-refresh-cw'))
    expect(refreshButton).toBeDefined()
    await user.click(refreshButton as HTMLElement)

    // Stats remain rendered after a refresh round-trip.
    await waitFor(() => {
      expect(screen.getByText(nodesBadge)).toBeInTheDocument()
    })
  })

  // Defect A: a failed stats fetch must never render as "0" — that's
  // indistinguishable from a genuinely empty (but connected) graph. These
  // cover the failure kinds `fetchData` can classify (`degraded`,
  // `error`) plus the precise case where stats itself
  // succeeded despite another route failing.
  function mockGraphRoute(answers: Partial<Record<GraphRead['kind'], unknown>>) {
    const defaults = {
      totals: { nodes: mockGraphStats.total_nodes, edges: mockGraphStats.total_relationships },
      types: mockGraphNodeTypes.by_type,
      edges: mockGraphRelationships,
      nodes: mockGraphNodes,
    }
    const served = vi.fn(({ kind }: GraphRead) => answers[kind] ?? defaults[kind])
    global.fetch = vi.fn(graphFetch(served))
    return served
  }

  it('shows "—" (not 0) for both badges when the stats fetch fails but nodes/relationships succeed (degraded)', async () => {
    mockGraphRoute({ totals: new Refusal(503) })

    renderGraphView()

    await waitFor(() => {
      expect(screen.getByText(/^Nodes:\s*—$/)).toBeInTheDocument()
      expect(screen.getByText(/^Edges:\s*—$/)).toBeInTheDocument()
    })
    // Never renders the stale/initial 0 in place of the dash.
    expect(screen.queryByText(/^Nodes:\s*0$/)).not.toBeInTheDocument()
    expect(screen.queryByText(/^Edges:\s*0$/)).not.toBeInTheDocument()
  })

  it('shows "—" for both badges when every graph request fails (error)', async () => {
    mockGraphRoute({
      totals: new Refusal(503),
      nodes: new Refusal(503),
      edges: new Refusal(503),
    })

    renderGraphView()

    await waitFor(() => {
      expect(screen.getByText(/^Nodes:\s*—$/)).toBeInTheDocument()
      expect(screen.getByText(/^Edges:\s*—$/)).toBeInTheDocument()
    })
  })

  it('still shows the real stats numbers when stats succeeds even though another request fails (degraded)', async () => {
    mockGraphRoute({ nodes: new Refusal(503) })

    renderGraphView()

    await waitFor(() => {
      expect(screen.getByText(new RegExp(`^Nodes:\\s*${mockGraphStats.total_nodes}$`))).toBeInTheDocument()
      expect(screen.getByText(new RegExp(`^Edges:\\s*${mockGraphStats.total_relationships}$`))).toBeInTheDocument()
    })
  })

  // ── The defect this lane exists for ────────────────────────────────────
  // The dashboard's "counts by type" was `GraphLegend` grouping the bounded
  // `/graph/nodes` page (256 rows) and rendering the result as if it described
  // the graph. Live, that produced six types summing to exactly 256 while the
  // three types that are 82% of the graph never appeared. These tests pin the
  // replacement: the distribution comes from a real aggregate endpoint, and it
  // is NOT derived from the nodes on the canvas.

  it('renders the type distribution from the counts of the engine, not from the node page', async () => {
    // The node page deliberately contains a type the aggregate does not, and
    // omits types the aggregate reports. If the panel were still grouping the
    // node page, `Article`/`Tool` could not appear and `Memory` would show 1.
    mockGraphRoute({
      nodes: [{ id: 'n1', labels: ['Memory'], properties: {} }],
    })

    renderGraphView()

    await waitFor(() => {
      expect(screen.getByTestId('node-type-breakdown')).toBeInTheDocument()
    })
    expect(screen.getByTestId('node-type-row-Memory')).toHaveTextContent('50')
    expect(screen.getByTestId('node-type-row-Article')).toHaveTextContent('30')
    expect(screen.getByTestId('node-type-row-Tool')).toHaveTextContent('20')
    // And it says how much it is describing, so it reads as an aggregate.
    expect(screen.getByText(/3 types · 100 nodes/)).toBeInTheDocument()
  })

  it('labels the canvas as a bounded sample of the whole graph', async () => {
    renderGraphView()

    await waitFor(() => {
      expect(screen.getByTestId('graph-sample-notice')).toHaveTextContent(
        `of ${String(mockGraphStats.total_nodes)} nodes`,
      )
    })
  })

  it('drills the canvas down to one type when a type is selected', async () => {
    const served = mockGraphRoute({})
    renderGraphView()

    await waitFor(() => {
      expect(screen.getByTestId('node-type-row-Article')).toBeInTheDocument()
    })
    screen.getByTestId('node-type-row-Article').click()

    await waitFor(() => {
      expect(served).toHaveBeenCalledWith({ kind: 'nodes', type: 'Article' })
    })
  })

  it('renders empty graph data gracefully', async () => {
    mockGraphRoute({ totals: { nodes: 0, edges: 0 }, types: {}, edges: [], nodes: [] })

    renderGraphView()

    await waitFor(() => {
      expect(screen.getByText(/^Nodes:\s*0$/)).toBeInTheDocument()
      expect(screen.getByText(/^Edges:\s*0$/)).toBeInTheDocument()
    })
  })
})
