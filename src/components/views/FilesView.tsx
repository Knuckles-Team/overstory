import { useState, useEffect, useMemo, useCallback, useRef, type ChangeEvent } from 'react'
import {
  FileIcon,
  FileText,
  Folder,
  FolderOpen,
  ChevronRight,
  Download,
  Eye,
  Upload,
  Plus,
  Save,
  Pencil,
  X,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { usePageContextPublisher, type PageContextContribution } from '@/lib/page-context'
import { buildFileTree, matchingPaths, type FileTreeNode } from '@/lib/file-tree'
import {
  deleteWorkspaceFile,
  fileFailureText,
  listFolder,
  readWorkspaceFile,
  writeWorkspaceFile,
} from '@/lib/arbora-api/files'

/** One entry of the loaded folders. */
interface FileEntry {
  name: string
  size?: number
  modified?: string
  isDir?: boolean
}

/** The editor offers text editing for these files only. */
const EDITABLE_EXTENSIONS = ['.md', '.json'] as const

function isEditable(filename: string): boolean {
  return EDITABLE_EXTENSIONS.some((ext) => filename.toLowerCase().endsWith(ext))
}

function formatBytes(bytes: number | undefined): string {
  if (bytes === undefined) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatDate(iso: string | undefined): string {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleString()
  } catch {
    return iso
  }
}

/** How many children of one directory to mount at once. A directory Collapsible's
 * content unmounts entirely while closed (Radix Collapsible), so this only bounds
 * the render cost of a single very large EXPANDED directory, not the tree overall —
 * the "Show more" affordance below reveals the rest in the same increments. */
const CHILD_PAGE_SIZE = 200

interface FileTreeRowProps {
  node: FileTreeNode
  depth: number
  selectedPath: string | null
  /** Paths (files and their ancestor directories) to show, or null for "show
   *  everything" — see `matchingPaths` in `lib/file-tree.ts`. */
  visibleFilter: Set<string> | null
  isExpanded: (path: string) => boolean
  onToggleExpand: (path: string) => void
  onSelectFile: (path: string) => void
  onDownloadFile: (path: string) => void
  onRequestDelete: (path: string) => void
}

function FileTreeRow({
  node,
  depth,
  selectedPath,
  visibleFilter,
  isExpanded,
  onToggleExpand,
  onSelectFile,
  onDownloadFile,
  onRequestDelete,
}: FileTreeRowProps) {
  const [visibleCount, setVisibleCount] = useState(CHILD_PAGE_SIZE)
  const indent = { paddingLeft: `${depth * 1.1 + 0.5}rem` }

  if (!node.isDir) {
    return (
      <div
        className={cn(
          'flex items-center gap-1 rounded-sm group hover:bg-accent/50 transition-colors',
          selectedPath === node.path && 'bg-accent',
        )}
      >
        <button
          type="button"
          className="flex items-center gap-2 flex-1 min-w-0 py-1.5 pr-1 text-left"
          style={indent}
          onClick={() => {
            onSelectFile(node.path)
          }}
          title={`${node.path}${node.modified ? ` • ${formatDate(node.modified)}` : ''}`}
        >
          <FileText className="size-4 shrink-0 text-muted-foreground" />
          <span className="truncate text-sm">{node.segment}</span>
          {node.size !== undefined && (
            <span className="ml-auto shrink-0 pl-2 text-xs text-muted-foreground hidden sm:inline">
              {formatBytes(node.size)}
            </span>
          )}
        </button>
        <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0 pr-1">
          <Button
            variant="ghost"
            size="icon"
            className="size-7"
            onClick={() => {
              onSelectFile(node.path)
            }}
            title="Preview"
          >
            <Eye className="size-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-7"
            onClick={() => {
              onDownloadFile(node.path)
            }}
            title="Download"
          >
            <Download className="size-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-7 text-destructive hover:text-destructive"
            onClick={() => {
              onRequestDelete(node.path)
            }}
            title="Delete"
          >
            <Trash2 className="size-3.5" />
          </Button>
        </div>
      </div>
    )
  }

  const open = isExpanded(node.path)
  const visibleChildren = visibleFilter
    ? node.children.filter((child) => visibleFilter.has(child.path))
    : node.children

  return (
    <Collapsible
      open={open}
      onOpenChange={() => {
        onToggleExpand(node.path)
      }}
    >
      <CollapsibleTrigger asChild>
        <button
          type="button"
          className="flex w-full items-center gap-2 rounded-sm py-1.5 pr-2 text-left hover:bg-accent/50 transition-colors"
          style={indent}
        >
          <ChevronRight
            className={cn('size-3.5 shrink-0 text-muted-foreground transition-transform', open && 'rotate-90')}
          />
          {open ? (
            <FolderOpen className="size-4 shrink-0 text-muted-foreground" />
          ) : (
            <Folder className="size-4 shrink-0 text-muted-foreground" />
          )}
          <span className="truncate text-sm font-medium">{node.segment}</span>
          {visibleChildren.length > 0 && (
            <Badge variant="outline" className="ml-auto shrink-0 text-[10px] font-normal">
              {visibleChildren.length}
            </Badge>
          )}
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        {visibleChildren.length === 0 ? (
          <p className="text-xs text-muted-foreground py-1" style={{ paddingLeft: `${(depth + 1) * 1.1 + 0.5}rem` }}>
            Empty
          </p>
        ) : (
          <>
            {visibleChildren.slice(0, visibleCount).map((child) => (
              <FileTreeRow
                key={child.path}
                node={child}
                depth={depth + 1}
                selectedPath={selectedPath}
                visibleFilter={visibleFilter}
                isExpanded={isExpanded}
                onToggleExpand={onToggleExpand}
                onSelectFile={onSelectFile}
                onDownloadFile={onDownloadFile}
                onRequestDelete={onRequestDelete}
              />
            ))}
            {visibleChildren.length > visibleCount && (
              <button
                type="button"
                className="text-xs text-primary hover:underline py-1"
                style={{ paddingLeft: `${(depth + 1) * 1.1 + 0.5}rem` }}
                onClick={() => {
                  setVisibleCount((n) => n + CHILD_PAGE_SIZE)
                }}
              >
                Show {Math.min(CHILD_PAGE_SIZE, visibleChildren.length - visibleCount)} more (
                {visibleChildren.length - visibleCount} remaining)
              </button>
            )}
          </>
        )}
      </CollapsibleContent>
    </Collapsible>
  )
}

interface FileTreeAreaProps {
  loading: boolean
  failure: string | null
  tree: FileTreeNode[]
  visibleRoots: FileTreeNode[]
  previewFile: string | null
  searchVisible: Set<string> | null
  isExpanded: (path: string) => boolean
  onToggleExpand: (path: string) => void
  onSelectFile: (path: string) => void
  onDownloadFile: (path: string) => void
  onRequestDelete: (path: string) => void
}

function FileTreeArea({
  loading,
  failure,
  tree,
  visibleRoots,
  previewFile,
  searchVisible,
  isExpanded,
  onToggleExpand,
  onSelectFile,
  onDownloadFile,
  onRequestDelete,
}: FileTreeAreaProps) {
  if (loading) return <p className="text-muted-foreground text-sm">Loading files...</p>
  if (failure)
    return (
      <p className="text-muted-foreground text-sm" role="status">
        {failure}
      </p>
    )
  if (tree.length === 0) return <p className="text-muted-foreground text-sm">No files found.</p>
  if (visibleRoots.length === 0) return <p className="text-muted-foreground text-sm">No files match your search.</p>
  return (
    <div role="tree" aria-label="Workspace files">
      {visibleRoots.map((node) => (
        <FileTreeRow
          key={node.path}
          node={node}
          depth={0}
          selectedPath={previewFile}
          visibleFilter={searchVisible}
          isExpanded={isExpanded}
          onToggleExpand={onToggleExpand}
          onSelectFile={onSelectFile}
          onDownloadFile={onDownloadFile}
          onRequestDelete={onRequestDelete}
        />
      ))}
    </div>
  )
}

interface FileListCardProps extends FileTreeAreaProps {
  searchQuery: string
  uploading: boolean
  onRefresh: () => void
  onUploadClick: () => void
  onNewFile: () => void
  onSearchChange: (value: string) => void
}

/** File list card: header actions + search + the file tree. */
function FileListCard({
  loading,
  failure,
  tree,
  visibleRoots,
  previewFile,
  searchVisible,
  isExpanded,
  onToggleExpand,
  onSelectFile,
  onDownloadFile,
  onRequestDelete,
  searchQuery,
  uploading,
  onRefresh,
  onUploadClick,
  onNewFile,
  onSearchChange,
}: FileListCardProps) {
  return (
    <Card className="flex flex-col">
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle>Workspace Files</CardTitle>
            <CardDescription>Managed files in your agent workspace</CardDescription>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={onRefresh} disabled={loading} title="Refresh">
              <RefreshCw className={cn('size-4', loading && 'animate-spin')} />
            </Button>
            <Button variant="outline" size="sm" onClick={onUploadClick} disabled={uploading}>
              <Upload className="size-4 mr-1" />
              {uploading ? 'Uploading…' : 'Upload'}
            </Button>
            <Button size="sm" onClick={onNewFile}>
              <Plus className="size-4 mr-1" />
              New File
            </Button>
          </div>
        </div>
        <div className="relative mt-2">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            placeholder="Search files..."
            className="pl-9"
            value={searchQuery}
            onChange={(e) => {
              onSearchChange(e.target.value)
            }}
          />
        </div>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden">
        <ScrollArea className="h-full pr-4">
          <FileTreeArea
            loading={loading}
            failure={failure}
            tree={tree}
            visibleRoots={visibleRoots}
            previewFile={previewFile}
            searchVisible={searchVisible}
            isExpanded={isExpanded}
            onToggleExpand={onToggleExpand}
            onSelectFile={onSelectFile}
            onDownloadFile={onDownloadFile}
            onRequestDelete={onRequestDelete}
          />
        </ScrollArea>
      </CardContent>
    </Card>
  )
}

function previewDescription(previewFile: string | null, isEditing: boolean): string {
  if (!previewFile) return 'Select a file to preview'
  return isEditing ? 'Editing file contents' : 'Read-only preview'
}

function PreviewHeaderActions({
  previewFile,
  isEditing,
  saving,
  onCancelEdit,
  onSaveEdit,
  onStartEdit,
  onDownload,
}: {
  previewFile: string
  isEditing: boolean
  saving: boolean
  onCancelEdit: () => void
  onSaveEdit: () => void
  onStartEdit: () => void
  onDownload: () => void
}) {
  if (isEditing) {
    return (
      <>
        <Button variant="outline" size="sm" onClick={onCancelEdit} disabled={saving}>
          <X className="size-4 mr-1" />
          Cancel
        </Button>
        <Button size="sm" onClick={onSaveEdit} disabled={saving}>
          <Save className="size-4 mr-1" />
          {saving ? 'Saving…' : 'Save'}
        </Button>
      </>
    )
  }
  return (
    <>
      {isEditable(previewFile) && (
        <Button variant="outline" size="sm" onClick={onStartEdit}>
          <Pencil className="size-4 mr-1" />
          Edit
        </Button>
      )}
      <Button variant="outline" size="sm" onClick={onDownload}>
        <Download className="size-4 mr-1" />
        Download
      </Button>
    </>
  )
}

function PreviewContentArea({
  previewFile,
  isEditing,
  editBuffer,
  previewContent,
  onEditBufferChange,
}: {
  previewFile: string | null
  isEditing: boolean
  editBuffer: string
  previewContent: string
  onEditBufferChange: (value: string) => void
}) {
  if (!previewFile) {
    return (
      <div className="h-full flex items-center justify-center border-2 border-dashed rounded-md border-muted">
        <div className="text-center">
          <FileIcon className="size-10 mx-auto text-muted-foreground mb-2" />
          <p className="text-sm text-muted-foreground">No file selected</p>
        </div>
      </div>
    )
  }
  if (isEditing) {
    return (
      <Textarea
        value={editBuffer}
        onChange={(e) => {
          onEditBufferChange(e.target.value)
        }}
        className="h-full min-h-0 font-mono text-xs resize-none"
        placeholder="File contents..."
      />
    )
  }
  return (
    <ScrollArea className="h-full bg-muted/30 rounded-md p-4">
      <pre className="text-xs whitespace-pre-wrap font-mono">{previewContent}</pre>
    </ScrollArea>
  )
}

/** Preview / editor panel */
function PreviewCard({
  previewFile,
  isEditing,
  saving,
  editBuffer,
  previewContent,
  onCancelEdit,
  onSaveEdit,
  onStartEdit,
  onDownload,
  onEditBufferChange,
}: {
  previewFile: string | null
  isEditing: boolean
  saving: boolean
  editBuffer: string
  previewContent: string
  onCancelEdit: () => void
  onSaveEdit: () => void
  onStartEdit: () => void
  onDownload: (filename: string) => void
  onEditBufferChange: (value: string) => void
}) {
  return (
    <Card className="flex flex-col">
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <CardTitle className="truncate">{previewFile ?? 'Preview'}</CardTitle>
            <CardDescription>{previewDescription(previewFile, isEditing)}</CardDescription>
          </div>
          {previewFile && (
            <div className="flex gap-2 shrink-0">
              <PreviewHeaderActions
                previewFile={previewFile}
                isEditing={isEditing}
                saving={saving}
                onCancelEdit={onCancelEdit}
                onSaveEdit={onSaveEdit}
                onStartEdit={onStartEdit}
                onDownload={() => {
                  onDownload(previewFile)
                }}
              />
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden">
        <PreviewContentArea
          previewFile={previewFile}
          isEditing={isEditing}
          editBuffer={editBuffer}
          previewContent={previewContent}
          onEditBufferChange={onEditBufferChange}
        />
      </CardContent>
    </Card>
  )
}

function NewFileDialog({
  open,
  onOpenChange,
  newFileName,
  onNameChange,
  newFileContent,
  onContentChange,
  saving,
  onCancel,
  onCreate,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  newFileName: string
  onNameChange: (value: string) => void
  newFileContent: string
  onContentChange: (value: string) => void
  saving: boolean
  onCancel: () => void
  onCreate: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New File</DialogTitle>
          <DialogDescription>
            Create a new workspace file. Only <code>.md</code> and <code>.json</code> files can be written here.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <label htmlFor="new-file-name" className="text-sm font-medium">
              Filename
            </label>
            <Input
              id="new-file-name"
              value={newFileName}
              onChange={(e) => {
                onNameChange(e.target.value)
              }}
              placeholder="notes.md"
              className="mt-1"
            />
          </div>
          <div>
            <label htmlFor="new-file-content" className="text-sm font-medium">
              Content
            </label>
            <Textarea
              id="new-file-content"
              value={newFileContent}
              onChange={(e) => {
                onContentChange(e.target.value)
              }}
              placeholder="File contents..."
              className="mt-1 font-mono text-xs"
              rows={10}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={onCreate} disabled={saving}>
            {saving ? 'Saving…' : 'Create'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function DeleteFileDialog({
  deleteCandidate,
  deleting,
  onOpenChange,
  onCancel,
  onConfirm,
}: {
  deleteCandidate: string | null
  deleting: boolean
  onOpenChange: (open: boolean) => void
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <Dialog open={deleteCandidate !== null} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete file</DialogTitle>
          <DialogDescription>
            This will permanently remove <code className="font-mono">{deleteCandidate}</code> from the workspace. This
            action cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel} disabled={deleting}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={onConfirm} disabled={deleting}>
            <Trash2 className="size-4 mr-1" />
            {deleting ? 'Deleting…' : 'Delete'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default function FilesView() {
  const [files, setFiles] = useState<FileEntry[]>([])
  const [failure, setFailure] = useState<string | null>(null)
  const loadedFolders = useRef<Set<string>>(new Set(['']))
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [previewFile, setPreviewFile] = useState<string | null>(null)
  const [previewContent, setPreviewContent] = useState<string>('')
  const [isEditing, setIsEditing] = useState(false)
  const [editBuffer, setEditBuffer] = useState<string>('')
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [isNewFileOpen, setIsNewFileOpen] = useState(false)
  const [newFileName, setNewFileName] = useState('')
  const [newFileContent, setNewFileContent] = useState('')
  const [deleteCandidate, setDeleteCandidate] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(new Set())
  const uploadInputRef = useRef<HTMLInputElement>(null)

  const tree = useMemo(() => buildFileTree(files), [files])

  // Non-blank search filters the tree down to matches + their ancestor
  // directories (see `matchingPaths`) and auto-expands those ancestors —
  // `null` here means "no filter", i.e. show everything at its own
  // manually-toggled expand state instead.
  const searchVisible = useMemo(() => matchingPaths(files, searchQuery), [files, searchQuery])

  const isExpanded = useCallback(
    (path: string) => expandedPaths.has(path) || (searchVisible?.has(path) ?? false),
    [expandedPaths, searchVisible],
  )

  // Manual toggles are recorded even while a search forces a directory open,
  // so the directory keeps its user-chosen state once the query is cleared —
  // but while actively searching, a forced-open ancestor cannot be manually
  // collapsed (isExpanded ORs the two sources together). That trade-off keeps
  // search results from disappearing mid-typing, which matters more here than
  // letting a search-time collapse stick.
  const toggleExpand = useCallback((path: string) => {
    if (!loadedFolders.current.has(path)) void loadFolder(path)
    setExpandedPaths((prev) => {
      const next = new Set(prev)
      if (next.has(path)) {
        next.delete(path)
      } else {
        next.add(path)
      }
      return next
    })
  }, [])

  const visibleRoots = searchVisible ? tree.filter((node) => searchVisible.has(node.path)) : tree

  const pageContext = useMemo<PageContextContribution>(
    () => ({
      selection: previewFile ? [{ kind: 'workspace-file', id: previewFile, label: previewFile }] : [],
      filters: { search: searchQuery, editing: isEditing },
      allowedActions: [
        { id: 'search-files', label: 'Search workspace files', kind: 'read' },
        { id: 'upload-file', label: 'Upload a workspace file', kind: 'write', requiresConfirmation: true },
        { id: 'create-file', label: 'Create a workspace file', kind: 'write', requiresConfirmation: true },
        ...(previewFile
          ? [
              { id: 'read-file', label: 'Read the selected file', kind: 'read' as const },
              { id: 'download-file', label: 'Download the selected file', kind: 'read' as const },
              {
                id: 'update-file',
                label: 'Update the selected file',
                kind: 'write' as const,
                requiresConfirmation: true,
              },
              {
                id: 'delete-file',
                label: 'Delete the selected file',
                kind: 'write' as const,
                requiresConfirmation: true,
              },
            ]
          : []),
      ],
    }),
    [isEditing, previewFile, searchQuery],
  )
  usePageContextPublisher(pageContext)

  /** Replace the loaded entries of one folder with what Arbora lists now. */
  const loadFolder = async (folder: string) => {
    loadedFolders.current.add(folder)
    const reply = await listFolder(folder)
    if (reply.kind !== 'ready') {
      loadedFolders.current.delete(folder)
      if (folder === '') setFailure(fileFailureText(reply, 'list the files'))
      else toast.error(fileFailureText(reply, `open ${folder}`))
      return
    }
    if (folder === '') setFailure(null)
    const parentOf = (name: string) => name.slice(0, Math.max(name.lastIndexOf('/'), 0))
    setFiles((previous) => [...previous.filter((entry) => parentOf(entry.name) !== folder), ...reply.result])
  }

  const fetchFiles = async () => {
    setLoading(true)
    await Promise.all(Array.from(loadedFolders.current.add(''), loadFolder))
    setLoading(false)
  }

  useEffect(() => {
    void fetchFiles()
  }, [])

  const handlePreview = async (filename: string) => {
    const reply = await readWorkspaceFile(filename)
    if (reply.kind !== 'ready') {
      toast.error(fileFailureText(reply, `read ${filename}`))
      return
    }
    const content = new TextDecoder().decode(reply.result.bytes)
    setPreviewFile(filename)
    setPreviewContent(content)
    setEditBuffer(content)
    setIsEditing(false)
  }

  const handleDownload = async (filename: string) => {
    const reply = await readWorkspaceFile(filename)
    if (reply.kind !== 'ready') {
      toast.error(fileFailureText(reply, `download ${filename}`))
      return
    }
    const url = URL.createObjectURL(new Blob([reply.result.bytes], { type: reply.result.mediaType }))
    const link = document.createElement('a')
    link.href = url
    link.download = filename.slice(filename.lastIndexOf('/') + 1)
    link.click()
    URL.revokeObjectURL(url)
  }

  const handleUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    setUploading(true)
    const reply = await writeWorkspaceFile(file.name, new Uint8Array(await file.arrayBuffer()))
    setUploading(false)
    event.target.value = ''
    if (reply.kind !== 'ready') {
      toast.error(fileFailureText(reply, `upload ${file.name}`))
      return
    }
    toast.success(`Uploaded ${file.name}`)
    void fetchFiles()
  }

  const saveFileContent = async (filename: string, content: string): Promise<boolean> => {
    if (!isEditable(filename)) {
      toast.error('Only .md and .json files can be saved via the editor')
      return false
    }
    setSaving(true)
    const reply = await writeWorkspaceFile(filename, content)
    setSaving(false)
    if (reply.kind !== 'ready') {
      toast.error(fileFailureText(reply, `save ${filename}`))
      return false
    }
    toast.success(`Saved ${filename}`)
    return true
  }

  const handleSaveEdit = async () => {
    if (!previewFile) return
    const ok = await saveFileContent(previewFile, editBuffer)
    if (ok) {
      setPreviewContent(editBuffer)
      setIsEditing(false)
      void fetchFiles()
    }
  }

  const handleCreateFile = async () => {
    const trimmedName = newFileName.trim()
    if (!trimmedName) {
      toast.error('Filename is required')
      return
    }
    if (!isEditable(trimmedName)) {
      toast.error('New files must end in .md or .json')
      return
    }
    const ok = await saveFileContent(trimmedName, newFileContent)
    if (ok) {
      setIsNewFileOpen(false)
      setNewFileName('')
      setNewFileContent('')
      void fetchFiles()
      void handlePreview(trimmedName)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteCandidate) return
    const filename = deleteCandidate
    setDeleting(true)
    const reply = await deleteWorkspaceFile(filename)
    setDeleting(false)
    if (reply.kind !== 'ready') {
      toast.error(fileFailureText(reply, `delete ${filename}`))
      return
    }
    setFiles((prev) => prev.filter((f) => f.name !== filename))
    if (previewFile === filename) {
      setPreviewFile(null)
      setPreviewContent('')
      setEditBuffer('')
      setIsEditing(false)
    }
    toast.success(`Deleted ${filename}`)
    setDeleteCandidate(null)
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 h-[calc(100vh-12rem)]">
      <input
        ref={uploadInputRef}
        type="file"
        className="hidden"
        onChange={(e) => {
          void handleUpload(e)
        }}
      />

      <FileListCard
        loading={loading}
        failure={failure}
        tree={tree}
        visibleRoots={visibleRoots}
        previewFile={previewFile}
        searchVisible={searchVisible}
        isExpanded={isExpanded}
        onToggleExpand={toggleExpand}
        onSelectFile={(path) => {
          void handlePreview(path)
        }}
        onDownloadFile={(path) => {
          void handleDownload(path)
        }}
        onRequestDelete={(path) => {
          setDeleteCandidate(path)
        }}
        searchQuery={searchQuery}
        uploading={uploading}
        onRefresh={() => {
          void fetchFiles()
        }}
        onUploadClick={() => uploadInputRef.current?.click()}
        onNewFile={() => {
          setIsNewFileOpen(true)
        }}
        onSearchChange={setSearchQuery}
      />

      <PreviewCard
        previewFile={previewFile}
        isEditing={isEditing}
        saving={saving}
        editBuffer={editBuffer}
        previewContent={previewContent}
        onCancelEdit={() => {
          setIsEditing(false)
          setEditBuffer(previewContent)
        }}
        onSaveEdit={() => {
          void handleSaveEdit()
        }}
        onStartEdit={() => {
          setIsEditing(true)
        }}
        onDownload={(path) => {
          void handleDownload(path)
        }}
        onEditBufferChange={setEditBuffer}
      />

      <NewFileDialog
        open={isNewFileOpen}
        onOpenChange={setIsNewFileOpen}
        newFileName={newFileName}
        onNameChange={setNewFileName}
        newFileContent={newFileContent}
        onContentChange={setNewFileContent}
        saving={saving}
        onCancel={() => {
          setIsNewFileOpen(false)
        }}
        onCreate={() => {
          void handleCreateFile()
        }}
      />

      <DeleteFileDialog
        deleteCandidate={deleteCandidate}
        deleting={deleting}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteCandidate(null)
        }}
        onCancel={() => {
          setDeleteCandidate(null)
        }}
        onConfirm={() => {
          void handleConfirmDelete()
        }}
      />
    </div>
  )
}
