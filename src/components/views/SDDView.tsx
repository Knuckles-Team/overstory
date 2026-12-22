/**
 * The specification reader: the constitution, specifications, plans and tasks
 * of the configured specification repository, as Arbora serves their text.
 * The view is read-only and shows each refusal as its own state
 * (OVERSTORY-API-R012.8).
 */
import { useCallback, useEffect, useState } from 'react'
import { FileText, RefreshCw } from 'lucide-react'
import { Response } from '@/components/ai-elements/response'
import { ServedState } from '@/components/served/ServedState'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { readSddDocuments, type SddDocument, type SddDocuments, type SddKind } from '@/lib/arbora-api/sdd'
import type { ServedReply } from '@/lib/arbora-api/served'

const TABS: readonly { kind: SddKind; label: string; what: string }[] = [
  { kind: 'constitution', label: 'Constitution', what: 'The constitution' },
  { kind: 'spec', label: 'Specifications', what: 'Specifications' },
  { kind: 'plan', label: 'Plans', what: 'Plans' },
  { kind: 'task', label: 'Tasks', what: 'Tasks' },
]

function DocumentList({ documents }: { documents: SddDocument[] }) {
  const [openId, setOpenId] = useState<string | null>(documents.length === 1 ? documents[0].id : null)
  return (
    <div className="space-y-2">
      {documents.map((document) => (
        <Card key={document.id}>
          <CardHeader>
            <CardTitle className="text-base">
              <button
                type="button"
                className="text-left"
                aria-expanded={openId === document.id}
                onClick={() => {
                  setOpenId(openId === document.id ? null : document.id)
                }}
              >
                {document.title}
              </button>
            </CardTitle>
            <CardDescription className="text-xs">{document.path}</CardDescription>
          </CardHeader>
          {openId === document.id && (
            <CardContent>
              <Response>{document.body}</Response>
            </CardContent>
          )}
        </Card>
      ))}
    </div>
  )
}

function DocumentsTab({ kind, what, revision }: { kind: SddKind; what: string; revision: number }) {
  const [reply, setReply] = useState<ServedReply<SddDocuments> | null>(null)
  const load = useCallback(
    async (signal: AbortSignal) => {
      const next = await readSddDocuments(kind, signal)
      if (!signal.aborted) setReply(next)
    },
    [kind],
  )

  useEffect(() => {
    const request = new AbortController()
    void load(request.signal).catch(() => undefined)
    return () => {
      request.abort()
    }
  }, [load, revision])

  if (reply === null) return <p className="text-center text-muted-foreground py-8">Loading...</p>
  if (reply.kind !== 'ready') return <ServedState reply={reply} what={what} />
  if (reply.result.documents.length === 0)
    return <p className="text-center text-muted-foreground py-8">No documents found.</p>
  return (
    <div className="space-y-2">
      {reply.result.truncated && (
        <p className="text-sm text-muted-foreground">Only part of the documents is shown.</p>
      )}
      <DocumentList documents={reply.result.documents} />
    </div>
  )
}

export default function SDDView() {
  const [revision, setRevision] = useState(0)
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <FileText className="size-6" />
            Spec-Driven Development
          </h1>
          <p className="text-muted-foreground text-sm">Read the specifications, plans and tasks</p>
        </div>
        <Button
          variant="outline"
          aria-label="Reload"
          onClick={() => {
            setRevision(revision + 1)
          }}
        >
          <RefreshCw className="size-4" />
        </Button>
      </div>

      <Tabs defaultValue="constitution">
        <TabsList className="grid w-full grid-cols-4">
          {TABS.map((tab) => (
            <TabsTrigger key={tab.kind} value={tab.kind}>
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
        {TABS.map((tab) => (
          <TabsContent key={tab.kind} value={tab.kind} className="space-y-4">
            <DocumentsTab kind={tab.kind} what={tab.what} revision={revision} />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  )
}
