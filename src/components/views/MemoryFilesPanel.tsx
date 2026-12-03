/**
 * The Files tab of the memory view (OVERSTORY-APPS-R031.3 to R031.6). Lists the
 * hosted memory documents, shows the engine's sync evidence and saves through
 * `memory.files.save`. Nothing here decides a merge or a sync state.
 */
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { StatusMessage } from '@/components/ui/status-message'
import { useIdentity } from '@/lib/auth'
import {
  listMemoryFiles,
  readMemoryFile,
  refusalFacts,
  saveMemoryFile,
  syncStateLabel,
  type MemoryFile,
  type RefusalFacts,
  type SaveResult,
} from '@/lib/memory-files'

type ListState =
  | { status: 'loading' }
  | { status: 'unavailable' }
  | { status: 'refused'; facts: RefusalFacts }
  | { status: 'ready'; files: MemoryFile[] }

interface Evidence {
  result: SaveResult
  /** Digest of the retained candidate, read through an authorized read. */
  candidateDigest: string | null
}

function RefusalNotice({ facts }: { facts: RefusalFacts }) {
  return (
    <StatusMessage
      status="denied"
      label="Refused"
      detail={`Code ${facts.code}${facts.correlation ? `, correlation ${facts.correlation}` : ''}`}
    />
  )
}

/** Digest, verdict and time exactly as the engine returned them. */
export function MemoryFileEvidence({ evidence }: { evidence: Evidence }) {
  const { result, candidateDigest } = evidence
  if (result.outcome === 'refused') {
    return <StatusMessage status="denied" label="Refused" detail="The save was not accepted." />
  }
  return (
    <dl className="text-xs space-y-1" aria-label="Save evidence" data-testid="memory-file-evidence">
      <div>
        <dt className="inline font-medium">Verdict </dt>
        <dd className="inline">{result.outcome}</dd>
      </div>
      <div>
        <dt className="inline font-medium">Head digest </dt>
        <dd className="inline break-all">{result.file.digest}</dd>
      </div>
      {result.outcome === 'conflict_retained' && (
        <div>
          <dt className="inline font-medium">Retained candidate digest </dt>
          <dd className="inline break-all">{candidateDigest ?? 'not available'}</dd>
        </div>
      )}
      <div>
        <dt className="inline font-medium">Time </dt>
        <dd className="inline">{result.file.committedAt ?? 'not available'}</dd>
      </div>
    </dl>
  )
}

function FileRow({ file, onOpen }: { file: MemoryFile; onOpen: (file: MemoryFile) => void }) {
  return (
    <li className="flex items-center justify-between gap-3 py-2 text-sm" data-testid="memory-file-row">
      <button
        type="button"
        className="font-medium underline-offset-2 hover:underline"
        onClick={() => {
          onOpen(file)
        }}
      >
        {file.logicalPath}
      </button>
      <span data-testid="memory-file-state">{syncStateLabel(file.syncState)}</span>
    </li>
  )
}

export default function MemoryFilesPanel() {
  const { identity } = useIdentity()
  const [list, setList] = useState<ListState>({ status: 'loading' })
  const [open, setOpen] = useState<{ file: MemoryFile; content: string } | null>(null)
  const [draft, setDraft] = useState('')
  const [evidence, setEvidence] = useState<Evidence | null>(null)
  const [actionError, setActionError] = useState<RefusalFacts | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  // A changed principal discards every protected value and starts a fresh read.
  useEffect(() => {
    const controller = new AbortController()
    setOpen(null)
    setDraft('')
    setEvidence(null)
    setActionError(null)
    setList({ status: 'loading' })
    listMemoryFiles({ signal: controller.signal })
      .then((page) => {
        if (!controller.signal.aborted) setList({ status: 'ready', files: page.files })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        const facts = refusalFacts(error)
        const absent = facts?.code === 'HTTP_UNAVAILABLE' || facts?.code === 'UNAVAILABLE'
        setList(facts && !absent ? { status: 'refused', facts } : { status: 'unavailable' })
      })
    return () => {
      controller.abort()
    }
  }, [identity.userKey, reloadKey])

  const openFile = (file: MemoryFile) => {
    setEvidence(null)
    setActionError(null)
    readMemoryFile(file.docId)
      .then((read) => {
        setOpen(read)
        setDraft(read.content)
      })
      .catch((error: unknown) => {
        setOpen(null)
        setActionError(refusalFacts(error) ?? { code: 'UNAVAILABLE', correlation: null })
      })
  }

  const save = () => {
    if (!open) return
    const { file } = open
    setActionError(null)
    saveMemoryFile({
      action: 'submit',
      docId: file.docId,
      content: draft,
      precondition: { kind: 'revision', revision: file.revision },
    })
      .then(async (result) => {
        let candidateDigest: string | null = null
        if (result.outcome === 'conflict_retained') {
          candidateDigest = await readMemoryFile(file.docId, { revision: result.candidateRevision })
            .then((read) => read.file.digest)
            .catch(() => null)
        }
        setEvidence({ result, candidateDigest })
        setReloadKey((key) => key + 1)
      })
      .catch((error: unknown) => {
        setEvidence(null)
        setActionError(refusalFacts(error) ?? { code: 'UNAVAILABLE', correlation: null })
      })
  }

  if (list.status === 'loading') return <StatusMessage status="loading" label="Loading memory files" />
  if (list.status === 'unavailable') return <StatusMessage status="empty" label="Memory files not available" />
  if (list.status === 'refused') return <RefusalNotice facts={list.facts} />

  return (
    <div className="space-y-4">
      {list.files.length === 0 ? (
        <StatusMessage status="empty" label="No memory files returned" />
      ) : (
        <ul className="divide-y divide-border/20" aria-label="Memory files">
          {list.files.map((file) => (
            <FileRow key={file.docId} file={file} onOpen={openFile} />
          ))}
        </ul>
      )}
      {actionError && <RefusalNotice facts={actionError} />}
      {open && (
        <div className="space-y-2">
          <label htmlFor="memory-file-editor" className="text-sm font-medium">
            {open.file.logicalPath}
          </label>
          <Textarea
            id="memory-file-editor"
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value)
            }}
          />
          <Button type="button" size="sm" onClick={save}>
            Save file
          </Button>
        </div>
      )}
      {evidence && <MemoryFileEvidence evidence={evidence} />}
    </div>
  )
}
