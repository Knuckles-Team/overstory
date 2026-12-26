/**
 * The chat and embedding models of the deployment, read only, as `models.list`
 * serves them. Models are set on the host (OVERSTORY-API-R012.8).
 */
import { useCallback, useEffect, useState } from 'react'
import { RefreshCw, Search, SlidersHorizontal } from 'lucide-react'
import { ServedState } from '@/components/served/ServedState'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { listModels, type ModelKind } from '@/lib/arbora-api/models'
import { classifyServedError, type ServedReply } from '@/lib/arbora-api/served'
import { ArboraApiError } from '@/lib/arbora-api/invoke'

interface Model {
  id: string
  name: string
  provider: string
}

const KINDS: readonly { kind: ModelKind; title: string }[] = [
  { kind: 'chat', title: 'Chat models' },
  { kind: 'embedding', title: 'Embedding models' },
]

const text = (value: unknown): string => (typeof value === 'string' ? value : '')

async function readModels(kind: ModelKind, signal: AbortSignal): Promise<ServedReply<Model[]>> {
  try {
    const rows = await listModels(kind, signal)
    const models = rows.map((row) => ({ id: text(row.id), name: text(row.name), provider: text(row.provider) }))
    return { kind: 'ready', result: models.filter((model) => model.id !== '') }
  } catch (error) {
    if (error instanceof ArboraApiError) return classifyServedError(error)
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    return { kind: 'error', code: 'TRANSPORT_FAILURE' }
  }
}

function ModelList({
  kind,
  title,
  search,
  revision,
}: {
  kind: ModelKind
  title: string
  search: string
  revision: number
}) {
  const [reply, setReply] = useState<ServedReply<Model[]> | null>(null)
  const load = useCallback(
    async (signal: AbortSignal) => {
      const next = await readModels(kind, signal)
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

  const query = search.trim().toLowerCase()
  const shown =
    reply?.kind === 'ready'
      ? reply.result.filter((model) => `${model.id} ${model.name} ${model.provider}`.toLowerCase().includes(query))
      : []

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {reply === null && <p className="text-muted-foreground">Loading...</p>}
        {reply !== null && reply.kind !== 'ready' && <ServedState reply={reply} what={title.toLowerCase()} />}
        {reply?.kind === 'ready' && shown.length === 0 && <p className="text-muted-foreground">No model found.</p>}
        <ul className="divide-y divide-border">
          {shown.map((model) => (
            <li key={model.id} className="flex flex-wrap items-center gap-2 py-2">
              <span className="font-mono text-sm break-all">{model.name || model.id}</span>
              {model.provider && <Badge variant="outline">{model.provider}</Badge>}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}

export default function LLMTemplatesView() {
  const [search, setSearch] = useState('')
  const [revision, setRevision] = useState(0)
  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <SlidersHorizontal className="size-6 text-primary" />
            Models
          </h2>
          <p className="text-sm text-muted-foreground">Models are set on the host.</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setRevision((current) => current + 1)
          }}
        >
          <RefreshCw className="size-4" /> Refresh
        </Button>
      </div>
      <div className="relative">
        <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
        <Input
          aria-label="Search models"
          placeholder="Search models"
          className="pl-9"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value)
          }}
        />
      </div>
      {KINDS.map(({ kind, title }) => (
        <ModelList key={kind} kind={kind} title={title} search={search} revision={revision} />
      ))}
    </div>
  )
}
