import { describe, it, expect, vi, beforeEach } from 'vitest'
import { listServedWorkflows, runServedWorkflow, UNKNOWN_WORKFLOW_FORM } from '@/lib/arbora-api/workflows'
import { invoke } from '@/lib/arbora-api/invoke'

vi.mock('@/lib/arbora-api/invoke', async (original) => ({
  ...(await original<typeof import('@/lib/arbora-api/invoke')>()),
  invoke: vi.fn(),
}))

describe('served workflows', () => {
  beforeEach(() => {
    vi.mocked(invoke).mockReset()
  })

  // spec: OVERSTORY-API-R012.10
  it('accepts a list of saved workflows', async () => {
    vi.mocked(invoke).mockResolvedValue({ value: [{ id: 'w1', name: 'Nightly' }] })
    await expect(listServedWorkflows()).resolves.toEqual([{ id: 'w1', name: 'Nightly', steps: [], orchestrates: [] }])
  })

  it('refuses an answer of another form with its own message', async () => {
    vi.mocked(invoke).mockResolvedValue({ value: { data: [] } })
    await expect(listServedWorkflows()).rejects.toThrow(UNKNOWN_WORKFLOW_FORM)
  })

  it('reports a started run', async () => {
    vi.mocked(invoke).mockResolvedValue({ value: { run_id: 'r1' } })
    await expect(runServedWorkflow('w1')).resolves.toEqual({ run_id: 'r1', status: 'submitted' })
  })
})
