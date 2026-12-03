import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import MemoryFilesPanel, { MemoryFileEvidence } from '@/components/views/MemoryFilesPanel'
import { renderWithProviders } from '@/__tests__/fixtures'
import { installMemoryFilesSeam } from '@/__tests__/memory-files-fixture'
import { sha256Hex, type MemoryFile } from '@/lib/memory-files'

const file = (committedAt: string | null): MemoryFile => ({
  docId: 'profile/p.md',
  logicalPath: 'profile/p.md',
  kind: 'profile',
  revision: 2,
  digest: 'a'.repeat(64),
  contentLength: 3,
  syncState: null,
  committedAt,
})

describe('save evidence', () => {
  // spec: OVERSTORY-APPS-R031.6
  it('test_save_evidence_respects_outcome_authority', async () => {
    installMemoryFilesSeam({ 'profile/p.md': { text: 'base', revision: 1 } })
    renderWithProviders(<MemoryFilesPanel />)
    fireEvent.click(await screen.findByRole('button', { name: 'profile/p.md' }))
    const editor = await screen.findByRole('textbox')
    await waitFor(() => {
      expect((editor as HTMLTextAreaElement).value).toBe('base')
    })
    fireEvent.change(editor, { target: { value: 'next' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save file' }))
    const evidence = await screen.findByTestId('memory-file-evidence')
    expect(evidence).toHaveTextContent('accepted')
    expect(evidence).toHaveTextContent(await sha256Hex('next'))
    expect(evidence).toHaveTextContent('2026-12-03T10:00:00Z')
  })

  // spec: OVERSTORY-APPS-R031.6
  it('never invents a time or a sync claim the result did not carry', () => {
    render(
      <MemoryFileEvidence
        evidence={{ result: { outcome: 'accepted', file: file(null), materialized: null }, candidateDigest: null }}
      />,
    )
    const evidence = screen.getByTestId('memory-file-evidence')
    expect(evidence).toHaveTextContent('Time not available')
    expect(evidence).not.toHaveTextContent(/in sync/i)
  })

  // spec: OVERSTORY-APPS-R031.6
  it('a refused result shows no digest', () => {
    render(<MemoryFileEvidence evidence={{ result: { outcome: 'refused' }, candidateDigest: null }} />)
    expect(screen.queryByTestId('memory-file-evidence')).toBeNull()
    expect(screen.getByText('Refused')).toBeInTheDocument()
  })
})
