import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Refusal } from '@/__tests__/graph-ops'
import { catalogAnswer, sqlFetch } from '@/__tests__/sql-ops'
import TableExplorerView from '@/components/views/TableExplorerView'

// spec: OVERSTORY-API-R012.15
describe('TableExplorerView', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('loads the schema tree and renders the catalog', async () => {
    vi.stubGlobal('fetch', sqlFetch(catalogAnswer))
    render(<TableExplorerView />)

    await waitFor(() => {
      expect(screen.getByText('public')).toBeInTheDocument()
    })
  })

  it('shows why the catalog was refused', async () => {
    vi.stubGlobal(
      'fetch',
      sqlFetch(() => new Refusal(403, 'no catalog for you')),
    )
    render(<TableExplorerView />)

    await waitFor(() => {
      expect(screen.getByText('no catalog for you')).toBeInTheDocument()
    })
  })

  it('selecting a table shows its columns and lets the user drill into one', async () => {
    vi.stubGlobal('fetch', sqlFetch(catalogAnswer))
    const user = userEvent.setup()
    render(<TableExplorerView />)

    await waitFor(() => {
      expect(screen.getByText('public')).toBeInTheDocument()
    })
    await user.click(screen.getByText('public'))
    await waitFor(() => {
      expect(screen.getByText('widgets')).toBeInTheDocument()
    })
    await user.click(screen.getByText('widgets'))

    await waitFor(() => {
      expect(screen.getByText('public.widgets')).toBeInTheDocument()
    })
  })
})
