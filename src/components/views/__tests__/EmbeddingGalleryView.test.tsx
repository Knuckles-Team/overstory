// spec: OVERSTORY-APPS-R055.3
/**
 * @file EmbeddingGalleryView.test.tsx
 * @description Hot-path proof of the gallery wiring (OVERSTORY-APPS-R055.3): the
 * registry route resolves, the grid renders one cell per placed item, zoom scales the
 * cells, hover and focus reveal the item detail, and activating a cell opens the served
 * values. Refusal states render their own labelled states.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'

import EmbeddingGalleryView from '@/components/views/EmbeddingGalleryView'
import { renderWithProviders } from '@/__tests__/fixtures'
import { fetchGalleryItems, type GalleryRead } from '@/lib/arbora-api/gallery'
import { matchRoute } from '@/lib/nav-registry'

vi.mock('@/lib/arbora-api/gallery', () => ({
  fetchGalleryItems: vi.fn(),
}))

const galleryRead: GalleryRead = {
  items: [
    { id: 'a', kind: 'memory', label: 'Alpha', preview: 'alpha preview text', thumbnail: null, embedding: [0.1, 0.2] },
    {
      id: 'b',
      kind: 'document',
      label: 'Beta doc',
      preview: 'beta preview text',
      thumbnail: null,
      embedding: [0.3, 0.4],
    },
    { id: 'c', kind: 'media', label: 'Gamma', preview: '', thumbnail: null, embedding: [0.5, 0.6] },
    { id: 'd', kind: 'memory', label: 'Delta', preview: 'no embedding here', thumbnail: null, embedding: null },
  ],
  unplacedCount: 1,
}

const readyReply = { kind: 'ready', result: galleryRead } as const

describe('EmbeddingGalleryView', () => {
  beforeEach(() => {
    vi.mocked(fetchGalleryItems).mockReset()
  })

  it('route_grid_zoom_hover_and_open', async () => {
    // The wiring row: the production route resolves to the gallery view.
    expect(matchRoute('/embedding-gallery')?.route.id).toBe('knowledge.embedding-gallery')

    vi.mocked(fetchGalleryItems).mockResolvedValue(readyReply)
    const { user } = renderWithProviders(<EmbeddingGalleryView />)

    // One cell per placed item; the unplaced item is stated by count, not placed.
    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: /^Open / })).toHaveLength(3)
    })
    expect(screen.getByText(/1 without an embedding not on the grid/)).toBeInTheDocument()

    // Zoom scales the cells within the bounded range.
    const grid = screen.getByTestId('gallery-grid')
    expect(grid.style.gridTemplateColumns).toContain('96px')
    await user.click(screen.getByRole('button', { name: 'Zoom in' }))
    await waitFor(() => {
      expect(grid.style.gridTemplateColumns).toContain('120px')
    })
    expect(screen.getByText('125%')).toBeInTheDocument()

    // Hover and focus reveal the item detail.
    const firstCell = screen.getByRole('button', { name: 'Open Alpha' })
    fireEvent.mouseEnter(firstCell)
    fireEvent.focus(firstCell)
    const detail = screen.getByRole('complementary', { name: 'Item detail' })
    await within(detail).findByText('Alpha')
    expect(within(detail).getByText('Embedding dimensions: 2')).toBeInTheDocument()

    // Activating a cell opens the item with its served values.
    await user.click(firstCell)
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Alpha')).toBeInTheDocument()
    expect(within(dialog).getByText('alpha preview text')).toBeInTheDocument()
    expect(within(dialog).getByText('memory')).toBeInTheDocument()
  })

  it('refusal_states_render_their_own_labels', async () => {
    // Unavailable.
    vi.mocked(fetchGalleryItems).mockResolvedValue({ kind: 'unavailable', code: 'HTTP_UNAVAILABLE' })
    let rendered = renderWithProviders(<EmbeddingGalleryView />)
    await screen.findByText('The gallery read is unavailable.')
    rendered.unmount()

    // Denied.
    vi.mocked(fetchGalleryItems).mockResolvedValue({ kind: 'denied', code: 'UNAUTHENTICATED' })
    rendered = renderWithProviders(<EmbeddingGalleryView />)
    await screen.findByText('Access to the gallery was denied.')
    rendered.unmount()

    // Transport failure.
    vi.mocked(fetchGalleryItems).mockResolvedValue({ kind: 'error', code: 'TRANSPORT_FAILURE' })
    rendered = renderWithProviders(<EmbeddingGalleryView />)
    await screen.findByText('The gallery read failed (TRANSPORT_FAILURE).')
    rendered.unmount()

    // An empty gallery says so; it never renders an invented grid.
    vi.mocked(fetchGalleryItems).mockResolvedValue({ kind: 'ready', result: { items: [], unplacedCount: 0 } })
    rendered = renderWithProviders(<EmbeddingGalleryView />)
    await screen.findByText('No items to show.')
    rendered.unmount()
  })
})
