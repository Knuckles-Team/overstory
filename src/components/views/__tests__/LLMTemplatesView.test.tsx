import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import LLMTemplatesView from '@/components/views/LLMTemplatesView'
import { listModels } from '@/lib/arbora-api/models'
import { ArboraApiError } from '@/lib/arbora-api/invoke'

vi.mock('@/lib/arbora-api/models', () => ({ listModels: vi.fn() }))

describe('models page', () => {
  beforeEach(() => {
    vi.mocked(listModels).mockImplementation((kind) =>
      Promise.resolve(
        kind === 'chat' ? [{ id: 'c1', name: 'chat-one', provider: 'local' }] : [{ id: 'e1', name: 'embed-one' }],
      ),
    )
  })

  // spec: OVERSTORY-API-R012.8
  it('lists both kinds, says where they are set, and offers no change', async () => {
    render(<LLMTemplatesView />)
    expect(await screen.findByText('chat-one')).toBeTruthy()
    expect(await screen.findByText('embed-one')).toBeTruthy()
    expect(screen.getByText('Models are set on the host.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /save|add|remove|new/i })).toBeNull()
  })

  it('narrows both lists by search', async () => {
    render(<LLMTemplatesView />)
    await screen.findByText('chat-one')
    fireEvent.change(screen.getByRole('textbox', { name: 'Search models' }), { target: { value: 'embed' } })
    expect(screen.queryByText('chat-one')).toBeNull()
    expect(screen.getByText('embed-one')).toBeTruthy()
  })

  it('shows an unserved list as unavailable', async () => {
    vi.mocked(listModels).mockRejectedValue(new ArboraApiError('UNAVAILABLE', 503, false, {}))
    render(<LLMTemplatesView />)
    expect((await screen.findAllByText(/is not served yet/)).length).toBe(2)
  })
})
