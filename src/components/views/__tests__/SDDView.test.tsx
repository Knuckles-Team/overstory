import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import SDDView from '@/components/views/SDDView'
import { renderWithProviders } from '@/__tests__/fixtures'
import { readSddDocuments, type SddKind } from '@/lib/arbora-api/sdd'

vi.mock('@/lib/arbora-api/sdd', () => ({ readSddDocuments: vi.fn() }))

const ready = (kind: SddKind) =>
  Promise.resolve({
    kind: 'ready' as const,
    result: {
      truncated: false,
      documents: [{ id: kind, title: `The ${kind} document`, body: `Body of the ${kind}`, path: `specs/${kind}.md` }],
    },
  })

describe('SDDView', () => {
  beforeEach(() => {
    vi.mocked(readSddDocuments).mockImplementation(ready)
  })

  // spec: OVERSTORY-API-R012.8
  it('shows the served constitution text', async () => {
    renderWithProviders(<SDDView />)
    await waitFor(() => {
      expect(screen.getByText('Body of the constitution')).toBeInTheDocument()
    })
  })

  it('reads the specifications when their tab is opened', async () => {
    const { user } = renderWithProviders(<SDDView />)
    await user.click(screen.getByRole('tab', { name: 'Specifications' }))
    await waitFor(() => {
      expect(screen.getByText('The spec document')).toBeInTheDocument()
    })
  })

  it('names an unserved operation instead of showing an empty list', async () => {
    vi.mocked(readSddDocuments).mockResolvedValue({ kind: 'unavailable', code: 'UNAVAILABLE' })
    renderWithProviders(<SDDView />)
    await waitFor(() => {
      expect(screen.getByText('Unavailable.')).toBeInTheDocument()
    })
    expect(screen.queryByText('No documents found.')).not.toBeInTheDocument()
  })
})
