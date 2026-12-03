import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import MemoryFilesPanel from '@/components/views/MemoryFilesPanel'
import { renderWithProviders } from '@/__tests__/fixtures'
import { installMemoryFilesSeam, type FakeDoc } from '@/__tests__/memory-files-fixture'
import { MEMORY_SYNC_STATES, SYNC_STATE_LABELS } from '@/lib/memory-files'

describe('Files tab sync states', () => {
  // spec: OVERSTORY-APPS-R031.5
  it('test_each_sync_state_has_label', async () => {
    const labels = MEMORY_SYNC_STATES.map((state) => SYNC_STATE_LABELS[state])
    expect(new Set(labels).size).toBe(MEMORY_SYNC_STATES.length)

    const docs: Record<string, FakeDoc> = Object.fromEntries(
      MEMORY_SYNC_STATES.map((state, index) => [
        `profile/${state}.md`,
        { text: state, revision: index + 1, syncState: state },
      ]),
    )
    docs['profile/none.md'] = { text: 'none', revision: 9 }
    installMemoryFilesSeam(docs)
    renderWithProviders(<MemoryFilesPanel />)
    const rows = await screen.findAllByTestId('memory-file-row')
    const stateOf = (path: string) => {
      const row = rows.find((candidate) => within(candidate).queryByText(path))
      return row ? within(row).getByTestId('memory-file-state').textContent : undefined
    }
    for (const state of MEMORY_SYNC_STATES) expect(stateOf(`profile/${state}.md`)).toBe(SYNC_STATE_LABELS[state])
    // A file with no served state never reads as in sync.
    expect(stateOf('profile/none.md')).toBe('not available')
  })
})
