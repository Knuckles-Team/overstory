import { describe, expect, it } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import MemoryFilesPanel from '@/components/views/MemoryFilesPanel'
import { renderWithProviders } from '@/__tests__/fixtures'
import { installMemoryFilesSeam } from '@/__tests__/memory-files-fixture'
import { sha256Hex } from '@/lib/memory-files'

async function openAndEdit(path: string, text: string) {
  fireEvent.click(await screen.findByRole('button', { name: path }))
  const editor = await screen.findByRole('textbox')
  await waitFor(() => {
    expect((editor as HTMLTextAreaElement).value).not.toBe('')
  })
  fireEvent.change(editor, { target: { value: text } })
  fireEvent.click(screen.getByRole('button', { name: 'Save file' }))
}

describe('Files tab conflicts and refusals', () => {
  // spec: OVERSTORY-APPS-R031.4
  it('test_authorized_conflict_and_head_free_refusal', async () => {
    const seam = installMemoryFilesSeam({ 'profile/p.md': { text: 'base', revision: 1, syncState: 'in_sync' } })
    renderWithProviders(<MemoryFilesPanel />)
    fireEvent.click(await screen.findByRole('button', { name: 'profile/p.md' }))
    const editor = await screen.findByRole('textbox')
    await waitFor(() => {
      expect((editor as HTMLTextAreaElement).value).toBe('base')
    })
    // Another client moves the head before this save is sent.
    seam.docs.set('profile/p.md', { text: 'theirs', revision: 2 })
    fireEvent.change(editor, { target: { value: 'mine' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save file' }))
    const evidence = await screen.findByTestId('memory-file-evidence')
    expect(evidence).toHaveTextContent('conflict_retained')
    expect(evidence).toHaveTextContent(await sha256Hex('theirs'))
    expect(evidence).toHaveTextContent(await sha256Hex('mine'))
    // The accepted head did not change.
    expect(seam.docs.get('profile/p.md')?.text).toBe('theirs')
  })

  // spec: OVERSTORY-APPS-R031.4
  it('a refused save shows no head facts', async () => {
    installMemoryFilesSeam({ 'denied/x.md': { text: 'secret-body', revision: 4 } })
    renderWithProviders(<MemoryFilesPanel />)
    await openAndEdit('denied/x.md', 'attempt')
    await screen.findByText('Refused')
    expect(screen.queryByTestId('memory-file-evidence')).toBeNull()
    expect(document.body).not.toHaveTextContent(await sha256Hex('secret-body'))
  })

  // spec: OVERSTORY-APPS-R031.4
  it('a registered refusal shows only its code and correlation', async () => {
    const seam = installMemoryFilesSeam({ 'profile/p.md': { text: 'base', revision: 1 } })
    seam.refuse.set('memory.files.save', {
      code: 'MEMSYNC_NOT_AVAILABLE',
      details: { correlation_id: 'req-7', revision: 1 },
    })
    renderWithProviders(<MemoryFilesPanel />)
    await openAndEdit('profile/p.md', 'attempt')
    const notice = await screen.findByText(/MEMSYNC_NOT_AVAILABLE/)
    expect(notice).toHaveTextContent('correlation req-7')
    expect(notice).not.toHaveTextContent(/revision/)
  })
})
