import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import AgentLibraryView from '@/components/views/AgentLibraryView'
import { callServed } from '@/lib/arbora-api/served'

vi.mock('@/lib/arbora-api/served', async (original) => ({
  ...(await original<typeof import('@/lib/arbora-api/served')>()),
  callServed: vi.fn(),
}))

const answers: Record<string, unknown> = {
  'agents.library.list': { value: { items: [{ agent_id: 'triage', entry_revision: 3, lifecycle: 'published' }] } },
  'agents.library.get': {
    value: {
      items: [
        { agent_id: 'triage', role: 'Sorts work', model_identity: 'm1', version: '1.0.0', tools: [], skills: [] },
      ],
    },
  },
  'agents.library.delete': { value: { id: 'triage', retired: true } },
}

describe('agent library page', () => {
  beforeEach(() => {
    vi.mocked(callServed).mockReset()
    vi.mocked(callServed).mockImplementation((op) => Promise.resolve({ kind: 'ready', result: answers[op] } as never))
    vi.spyOn(window, 'confirm').mockReturnValue(true)
  })

  // spec: OVERSTORY-API-R012.7
  it('lists agents and reads one when it is opened', async () => {
    render(<AgentLibraryView />)
    fireEvent.click(await screen.findByRole('button', { name: 'triage' }))
    expect(await screen.findByText('Sorts work')).toBeTruthy()
  })

  it('retires an agent at its current revision', async () => {
    render(<AgentLibraryView />)
    fireEvent.click(await screen.findByRole('button', { name: 'Retire triage' }))
    await waitFor(() => {
      expect(callServed).toHaveBeenCalledWith(
        'agents.library.delete',
        { id: 'triage', expected_revision: 3 },
        expect.anything(),
        expect.anything(),
      )
    })
  })

  it('shows an unserved library as unavailable', async () => {
    vi.mocked(callServed).mockResolvedValue({ kind: 'unavailable', code: 'UNAVAILABLE' } as never)
    render(<AgentLibraryView />)
    expect(await screen.findByText(/is not served yet/)).toBeTruthy()
  })
})
