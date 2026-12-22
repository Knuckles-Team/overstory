import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import SkillsView from '@/components/views/SkillsView'
import { callServed } from '@/lib/arbora-api/served'

vi.mock('@/lib/arbora-api/served', async (original) => ({
  ...(await original<typeof import('@/lib/arbora-api/served')>()),
  callServed: vi.fn(),
}))

const answers: Record<string, unknown> = {
  'fleet.servers': {
    value: { servers: [{ name: 'alpha', reachable: true, tool_count: 1, description: '1 tools' }], total: 1 },
  },
  'fleet.tools': { value: { tools: [{ name: 'alpha_read', description: 'Reads' }] } },
  'fleet.catalog.list': { value: { items: [{ id: 's1', kind: 'skill', name: 'triage', description: 'Sorts' }] } },
}

function serve(over: Record<string, unknown> = {}) {
  vi.mocked(callServed).mockImplementation((op) =>
    Promise.resolve((over[op] ?? { kind: 'ready', result: answers[op] }) as never),
  )
}

const ops = () => vi.mocked(callServed).mock.calls.map(([op]) => op)

describe('tools page', () => {
  beforeEach(() => {
    vi.mocked(callServed).mockReset()
  })

  // spec: OVERSTORY-API-R012.7
  it('lists servers and reads tools only for an opened server', async () => {
    serve()
    render(<SkillsView />)
    const server = await screen.findByRole('button', { name: 'alpha' })
    expect(ops()).not.toContain('fleet.tools')
    fireEvent.click(server)
    expect(await screen.findByText('alpha_read')).toBeTruthy()
  })

  it('adds a server with its address', async () => {
    serve({ 'fleet.servers.register': { kind: 'ready', result: { value: { name: 'beta' } } } })
    render(<SkillsView />)
    fireEvent.click(await screen.findByRole('button', { name: 'Add MCP Server' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: 'beta' } })
    fireEvent.change(screen.getByRole('textbox', { name: 'Address (URL)' }), {
      target: { value: 'https://beta.example/mcp' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => {
      expect(callServed).toHaveBeenCalledWith(
        'fleet.servers.register',
        { name: 'beta', config: { url: 'https://beta.example/mcp' } },
        expect.anything(),
        expect.anything(),
      )
    })
  })

  it('says in words that a confirmation is missing and keeps the form', async () => {
    serve({ 'fleet.servers.register': { kind: 'pending', code: 'CONFIRMATION_REQUIRED' } })
    render(<SkillsView />)
    fireEvent.click(await screen.findByRole('button', { name: 'Add MCP Server' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: 'beta' } })
    fireEvent.change(screen.getByRole('textbox', { name: 'Address (URL)' }), {
      target: { value: 'https://beta.example/mcp' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect((await screen.findByRole('alert')).textContent).toContain('needs your confirmation')
  })

  it('shows an unserved server list as unavailable', async () => {
    serve({ 'fleet.servers': { kind: 'unavailable', code: 'UNAVAILABLE' } })
    render(<SkillsView />)
    expect(await screen.findByText(/is not served yet/)).toBeTruthy()
  })
})
