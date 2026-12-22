import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Refusal } from '@/__tests__/graph-ops'
import { sqlFetch } from '@/__tests__/sql-ops'
import TryItPanel from '../TryItPanel'
import type { CatalogRelation } from '../types'

const relation: CatalogRelation = {
  catalog: 'eg',
  schema: 'public',
  name: 'widgets',
  kind: 'table',
  columns: [{ name: 'id', position: 1, dataType: 'text', udtName: 'text', primaryKey: true }],
}

// spec: OVERSTORY-APPS-R001.1.3, OVERSTORY-API-R012.15
describe('TryItPanel', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('surfaces the engine\'s typed "no server-side text embedder is bound" error on the vector leg honestly, without hiding the BM25 leg', async () => {
    const refused = new Refusal(400, 'no server-side text embedder is bound')
    vi.stubGlobal(
      'fetch',
      sqlFetch((query) => (query.includes('medulla_embed') ? refused : [{ id: '1', title: 'match' }])),
    )

    const user = userEvent.setup()
    render(<TryItPanel relation={relation} column="title" />)

    await user.type(screen.getByLabelText('Try it query'), 'leak')
    await user.click(screen.getByRole('button', { name: /run/i }))

    await waitFor(() => {
      expect(screen.getByText(/embedder is bound/i)).toBeInTheDocument()
    })
    expect(screen.getAllByText(/id="1"/).length).toBeGreaterThan(0)
  })

  it('shows engine retrieval quality as unavailable beside the SQL legs, never computing it from local fusion', async () => {
    vi.stubGlobal(
      'fetch',
      sqlFetch(() => [{ id: '1', title: 'match' }]),
    )
    const user = userEvent.setup()
    render(<TryItPanel relation={relation} column="title" />)
    await user.type(screen.getByLabelText('Try it query'), 'leak')
    await user.click(screen.getByRole('button', { name: /run/i }))
    await waitFor(() => {
      expect(screen.getByText('RRF fusion')).toBeInTheDocument()
    })
    expect(screen.getByText(/No labeled evaluation input is loaded/)).toBeInTheDocument()
    expect(screen.queryByText(/hits at/i)).toBeNull()
  })
})
