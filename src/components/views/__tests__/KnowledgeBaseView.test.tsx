import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import KnowledgeBaseView from '@/components/views/KnowledgeBaseView'
import { renderWithProviders } from '@/__tests__/fixtures'
import { readKbArticles } from '@/lib/arbora-api/kb'

vi.mock('@/lib/arbora-api/kb', () => ({ readKbArticles: vi.fn() }))

const article = { id: 'a1', title: 'Test Article', summary: 'A summary', body: 'The body', tags: ['Testing'] }
const ready = (articles: (typeof article)[]) =>
  ({ kind: 'ready' as const, result: { articles, truncated: false } })

describe('KnowledgeBaseView', () => {
  beforeEach(() => {
    vi.mocked(readKbArticles).mockReset()
    vi.mocked(readKbArticles).mockResolvedValue(ready([article]))
  })

  // spec: OVERSTORY-API-R012.8
  it('lists the served articles and opens one', async () => {
    const { user } = renderWithProviders(<KnowledgeBaseView />)
    await user.click(await screen.findByRole('button', { name: 'Test Article' }))
    expect(screen.getByText('The body')).toBeInTheDocument()
  })

  it('searches on the server', async () => {
    const { user } = renderWithProviders(<KnowledgeBaseView />)
    await user.type(screen.getByRole('textbox', { name: 'Search knowledge bases' }), 'graph{Enter}')
    await waitFor(() => {
      expect(readKbArticles).toHaveBeenLastCalledWith('graph', expect.anything())
    })
  })

  it('shows the tags of the articles as concepts', async () => {
    const { user } = renderWithProviders(<KnowledgeBaseView />)
    await user.click(screen.getByRole('tab', { name: 'Concepts' }))
    expect(await screen.findByText('Testing')).toBeInTheDocument()
  })

  it('names a denied read instead of showing an empty list', async () => {
    vi.mocked(readKbArticles).mockResolvedValue({ kind: 'denied', code: 'SCOPE_REQUIRED' })
    renderWithProviders(<KnowledgeBaseView />)
    expect(await screen.findByText('Denied.')).toBeInTheDocument()
  })
})
