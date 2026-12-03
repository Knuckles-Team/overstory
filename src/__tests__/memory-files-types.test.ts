import { describe, expect, it } from 'vitest'
import {
  MEMORY_FILE_KINDS,
  MEMORY_SYNC_STATES,
  listMemoryFiles,
  type MemoryFileKind,
  type MemorySyncState,
} from '@/lib/memory-files'
import { installMemoryFilesSeam } from '@/__tests__/memory-files-fixture'

describe('memory file types', () => {
  // spec: OVERSTORY-APPS-R031.1
  it('test_memory_file_types_closed', async () => {
    expect([...MEMORY_FILE_KINDS]).toEqual(['observations', 'reflections', 'profile', 'active_context'])
    expect([...MEMORY_SYNC_STATES]).toEqual(['in_sync', 'graph_ahead', 'file_ahead', 'conflict', 'unavailable'])
    const kind: MemoryFileKind = 'profile'
    const state: MemorySyncState = 'conflict'
    expect([kind, state]).toEqual(['profile', 'conflict'])

    installMemoryFilesSeam({
      'observations/a.md': { text: 'a', revision: 1, syncState: 'in_sync' },
      'notes/b.md': { text: 'b', revision: 2 },
    })
    const page = await listMemoryFiles()
    const [observed, other] = page.files
    expect(observed).toMatchObject({ kind: 'observations', revision: 1, syncState: 'in_sync' })
    // An unknown folder is no kind, and a head without served evidence carries no state.
    expect(other).toMatchObject({ kind: null, syncState: null })
  })

  // spec: OVERSTORY-APPS-R031.1
  it('rejects a sync state outside the closed set', async () => {
    installMemoryFilesSeam({ 'profile/p.md': { text: 'p', revision: 1, syncState: 'synced-ish' } })
    await expect(listMemoryFiles()).rejects.toThrow()
  })
})
