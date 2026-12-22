import { describe, it, expect, beforeEach, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import FilesView from '@/components/views/FilesView'
import { PageContextProvider } from '@/lib/page-context'
import { renderWithProviders } from '@/__tests__/fixtures'
import { listFolder, readWorkspaceFile } from '@/lib/arbora-api/files'

// usePageContextPublisher throws without a PageContextProvider ancestor (see
// GraphView.test.tsx / TemporalGraphView.test.tsx for the same pattern).
function renderFilesView() {
  return renderWithProviders(
    <PageContextProvider route="/files" view="files">
      <FilesView />
    </PageContextProvider>,
  )
}

const entry = (name: string, isDir = false) => ({ name, isDir, size: isDir ? 0 : 10, modified: '' })
const FOLDERS: Record<string, ReturnType<typeof entry>[]> = {
  '': [entry('docs', true), entry('README.md')],
  docs: [entry('docs/guide.md'), entry('docs/nested', true)],
  'docs/nested': [entry('docs/nested/deep.md')],
}

vi.mock('@/lib/arbora-api/files', async (original) => ({
  ...(await original<typeof import('@/lib/arbora-api/files')>()),
  listFolder: vi.fn(),
  readWorkspaceFile: vi.fn(),
}))

describe('FilesView collapsible tree', () => {
  beforeEach(() => {
    vi.mocked(listFolder).mockReset()
    vi.mocked(listFolder).mockImplementation((path) =>
      Promise.resolve({ kind: 'ready' as const, result: FOLDERS[path] ?? [] }),
    )
  })

  it('renders top-level entries collapsed by default', async () => {
    renderFilesView()

    await waitFor(() => {
      expect(screen.getByText('docs')).toBeInTheDocument()
    })
    expect(screen.getByText('README.md')).toBeInTheDocument()
    // A directory's children are not mounted until it is expanded.
    expect(screen.queryByText('guide.md')).not.toBeInTheDocument()
    expect(screen.queryByText('nested')).not.toBeInTheDocument()
  })

  it('expands a directory on click to reveal its children', async () => {
    const { user } = renderFilesView()

    await waitFor(() => {
      expect(screen.getByText('docs')).toBeInTheDocument()
    })

    await user.click(screen.getByText('docs'))

    await waitFor(() => {
      expect(screen.getByText('guide.md')).toBeInTheDocument()
      expect(screen.getByText('nested')).toBeInTheDocument()
    })
    // A nested directory's own children stay collapsed until expanded in turn.
    expect(screen.queryByText('deep.md')).not.toBeInTheDocument()
  })

  it('collapses an expanded directory back on a second click', async () => {
    const { user } = renderFilesView()

    await waitFor(() => {
      expect(screen.getByText('docs')).toBeInTheDocument()
    })

    await user.click(screen.getByText('docs'))
    await waitFor(() => {
      expect(screen.getByText('guide.md')).toBeInTheDocument()
    })

    await user.click(screen.getByText('docs'))
    await waitFor(() => {
      expect(screen.queryByText('guide.md')).not.toBeInTheDocument()
    })
  })

  it('expands nested directories independently', async () => {
    const { user } = renderFilesView()

    await waitFor(() => {
      expect(screen.getByText('docs')).toBeInTheDocument()
    })
    await user.click(screen.getByText('docs'))
    await waitFor(() => {
      expect(screen.getByText('nested')).toBeInTheDocument()
    })
    await user.click(screen.getByText('nested'))

    await waitFor(() => {
      expect(screen.getByText('deep.md')).toBeInTheDocument()
    })
  })

  it('selecting a file previews it', async () => {
    vi.mocked(readWorkspaceFile).mockResolvedValue({
      kind: 'ready',
      result: { bytes: new TextEncoder().encode('hello workspace'), mediaType: 'text/markdown' },
    })
    const { user } = renderFilesView()

    await user.click(await screen.findByText('README.md'))

    expect(await screen.findByText('hello workspace')).toBeInTheDocument()
  })

  it('search shows the matches of the opened folders and hides the rest', async () => {
    const { user } = renderFilesView()
    await user.click(await screen.findByText('docs'))
    await user.click(await screen.findByText('nested'))
    await screen.findByText('deep.md')

    await user.type(screen.getByPlaceholderText('Search files...'), 'deep.md')

    expect(screen.getByText('nested')).toBeInTheDocument()
    expect(screen.queryByText('README.md')).not.toBeInTheDocument()
    expect(screen.queryByText('guide.md')).not.toBeInTheDocument()
  })

  it('shows an empty-tree message when the workspace has no files', async () => {
    vi.mocked(listFolder).mockResolvedValue({ kind: 'ready', result: [] })
    renderFilesView()
    expect(await screen.findByText('No files found.')).toBeInTheDocument()
  })

  // spec: OVERSTORY-API-R012.8
  it('says that no workspace is set instead of showing no files', async () => {
    vi.mocked(listFolder).mockResolvedValue({ kind: 'unavailable', code: 'UNAVAILABLE' })
    renderFilesView()
    expect(await screen.findByText(/No workspace is set/)).toBeInTheDocument()
    expect(screen.queryByText('No files found.')).not.toBeInTheDocument()
  })

  it('renders the tree inside an accessible tree role', async () => {
    renderFilesView()

    await waitFor(() => {
      expect(screen.getByRole('tree', { name: 'Workspace files' })).toBeInTheDocument()
    })
    const tree = screen.getByRole('tree', { name: 'Workspace files' })
    expect(within(tree).getByText('docs')).toBeInTheDocument()
  })
})
