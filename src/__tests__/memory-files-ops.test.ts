import { describe, expect, it } from 'vitest'
import { listMemoryFiles, readMemoryFile, saveMemoryFile, sha256Hex } from '@/lib/memory-files'
import { installMemoryFilesSeam } from '@/__tests__/memory-files-fixture'

describe('memory file operations', () => {
  // spec: OVERSTORY-APPS-R031.2
  it('test_generated_operations_preserve_preconditions', async () => {
    const seam = installMemoryFilesSeam({ 'profile/p.md': { text: 'one', revision: 3 } })
    await listMemoryFiles({ prefix: 'profile/', cursor: 'c1', limit: 5 })
    await readMemoryFile('profile/p.md', { revision: 2 })
    await saveMemoryFile({
      action: 'submit',
      docId: 'profile/p.md',
      content: 'two',
      precondition: { kind: 'revision', revision: 3 },
    })
    await saveMemoryFile({
      action: 'submit',
      docId: 'profile/new.md',
      content: 'fresh',
      precondition: { kind: 'create_absent' },
    })
    const [list, read, update, create] = seam.requests.filter((request) => request.op.startsWith('memory.files.'))
    expect(list.body).toEqual({ prefix: 'profile/', limit: 5, cursor: 'c1' })
    expect(read.body).toEqual({ doc_id: 'profile/p.md', revision: 2 })
    expect(update.body).toMatchObject({
      action: 'submit',
      expected_revision: 3,
      content_digest: await sha256Hex('two'),
    })
    // Creating where no head exists is explicit: no expected revision is sent.
    expect(create.body).not.toHaveProperty('expected_revision')
    expect(create.body.content_digest).toBe(await sha256Hex('fresh'))
  })

  // spec: OVERSTORY-APPS-R031.2
  it('binds the idempotency identity to the exact request', async () => {
    const seam = installMemoryFilesSeam({ 'profile/p.md': { text: 'one', revision: 1 } })
    const submit = (content: string) =>
      saveMemoryFile({
        action: 'submit',
        docId: 'profile/p.md',
        content,
        precondition: { kind: 'revision', revision: 1 },
      })
    await submit('x')
    await submit('x')
    await submit('y')
    const keys = seam.requests
      .filter((request) => request.op === 'memory.files.save')
      .map((request) => request.headers['Idempotency-Key'])
    expect(keys[0]).toBe(keys[1])
    expect(keys[2]).not.toBe(keys[0])
  })

  // spec: OVERSTORY-APPS-R031.2
  it('offers no way to submit an observation or an acknowledgment', async () => {
    const source = await import('@/lib/memory-files?raw')
    expect(source.default).not.toMatch(/observe_file|acknowledge/)
  })
})
