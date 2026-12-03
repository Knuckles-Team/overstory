import { describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import MemoryView from '@/components/views/MemoryView'
import { renderWithProviders } from '@/__tests__/fixtures'
import { installMemoryFilesSeam } from '@/__tests__/memory-files-fixture'

describe('Files tab wiring', () => {
  // spec: OVERSTORY-APPS-R031.3
  it('test_files_tab_uses_canonical_invoke', async () => {
    const seam = installMemoryFilesSeam({ 'profile/p.md': { text: 'hello', revision: 1, syncState: 'in_sync' } })
    const { user } = renderWithProviders(<MemoryView />)
    await user.click(await screen.findByRole('tab', { name: 'Files' }))
    expect(await screen.findByText('profile/p.md')).toBeInTheDocument()
    const fetched = seam.urls
    expect(fetched).toContain('/api/v1/ops/memory.files.list')
    expect(seam.requests.some((request) => request.op === 'memory.files.list')).toBe(true)
    // The legacy memory routes carry no versioned file traffic.
    expect(fetched.filter((url) => url.includes('/api/enhanced/graph/memory'))).toEqual([])
  })

  // spec: OVERSTORY-APPS-R031.3
  it('missing registration renders not available', async () => {
    const seam = installMemoryFilesSeam()
    seam.absent.add('memory.files.list')
    const { user } = renderWithProviders(<MemoryView />)
    await user.click(await screen.findByRole('tab', { name: 'Files' }))
    await waitFor(() => {
      expect(screen.getByText('Memory files not available')).toBeInTheDocument()
    })
  })
})
