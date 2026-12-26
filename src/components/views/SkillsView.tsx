/**
 * Tools: the connected servers with their tools, and the skills and workflows of
 * the catalog, read from the Arbora fleet operations. A server can be added,
 * changed or removed; each refusal is shown as its own state
 * (OVERSTORY-API-R012.7).
 */
import { useCallback, useState, type SubmitEvent } from 'react'
import { ChevronRight, Plus, RefreshCw, Search } from 'lucide-react'
import { toast } from 'sonner'
import { PagedList, type Load } from '@/components/served/PagedList'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  listServers,
  listServerTools,
  listSkillsAndWorkflows,
  readServerConfig,
  registerServer,
  removeServer,
  updateServer,
  writeFailure,
  type CatalogItem,
  type FleetServer,
  type FleetTool,
} from '@/lib/arbora-api/fleet-catalog'

function ServerRow({ server, onEdit, onRemove }: { server: FleetServer; onEdit: () => void; onRemove: () => void }) {
  const [open, setOpen] = useState(false)
  const load = useCallback<Load<FleetTool>>((cursor) => listServerTools(server.name, cursor), [server.name])
  return (
    <li className="rounded-md border border-border p-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="flex items-center gap-1 text-left font-medium"
          aria-expanded={open}
          onClick={() => {
            setOpen(!open)
          }}
        >
          <ChevronRight className={`size-4 ${open ? 'rotate-90' : ''}`} />
          {server.name}
        </button>
        <Badge variant={server.reachable ? 'secondary' : 'outline'}>
          {server.reachable ? 'available' : 'unavailable'}
        </Badge>
        <span className="text-xs text-muted-foreground">{server.tool_count} tools</span>
        <span className="ml-auto flex gap-1">
          <Button variant="ghost" size="sm" onClick={onEdit} aria-label={`Edit ${server.name}`}>
            Edit
          </Button>
          <Button variant="ghost" size="sm" onClick={onRemove} aria-label={`Remove ${server.name}`}>
            Remove
          </Button>
        </span>
      </div>
      <p className="text-xs text-muted-foreground">{server.probe_error ?? server.description}</p>
      {open && (
        <div className="mt-2 pl-5">
          <PagedList
            load={load}
            what={`the tools of ${server.name}`}
            row={(tool) => (
              <li key={tool.name} className="text-sm">
                <span className="font-mono">{tool.name}</span>
                <span className="block text-xs text-muted-foreground">{tool.description}</span>
              </li>
            )}
          />
        </div>
      )}
    </li>
  )
}

interface Draft {
  mode: 'add' | 'edit'
  name: string
  url: string
  transport: string
}

function ServerDialog({ initial, onClose, onSaved }: { initial: Draft; onClose: () => void; onSaved: () => void }) {
  const [draft, setDraft] = useState(initial)
  const [failure, setFailure] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async (event: SubmitEvent) => {
    event.preventDefault()
    const name = draft.name.trim()
    const url = draft.url.trim()
    if (!name || !url) {
      setFailure('A server needs a name and an address.')
      return
    }
    setSaving(true)
    const config = { url, ...(draft.transport.trim() ? { transport: draft.transport.trim() } : {}) }
    const reply = await (draft.mode === 'add' ? registerServer : updateServer)(name, config)
    setSaving(false)
    if (reply.kind !== 'ready') {
      setFailure(writeFailure(reply))
      return
    }
    toast.success(`Server '${name}' saved`)
    onSaved()
  }

  const field = (key: 'name' | 'url' | 'transport', label: string, disabled = false) => (
    <label className="block text-sm">
      {label}
      <Input
        value={draft[key]}
        disabled={disabled}
        onChange={(event) => {
          setDraft({ ...draft, [key]: event.target.value })
        }}
      />
    </label>
  )

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{draft.mode === 'add' ? 'Add MCP Server' : `Edit ${initial.name}`}</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(event) => {
            void submit(event)
          }}
        >
          {field('name', 'Name', draft.mode === 'edit')}
          {field('url', 'Address (URL)')}
          {field('transport', 'Transport (optional)')}
          {failure && (
            <p role="alert" className="text-sm text-destructive">
              {failure}
            </p>
          )}
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Save'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export default function SkillsView() {
  const [query, setQuery] = useState('')
  const [revision, setRevision] = useState(0)
  const [draft, setDraft] = useState<Draft | null>(null)

  const refresh = () => {
    setRevision((current) => current + 1)
  }
  const loadServers = useCallback<Load<FleetServer>>((cursor, signal) => listServers(query, cursor, signal), [query])
  const loadItems = useCallback<Load<CatalogItem>>(
    (cursor, signal) => listSkillsAndWorkflows(query, cursor, signal),
    [query],
  )

  const edit = async (name: string) => {
    const reply = await readServerConfig(name)
    if (reply.kind !== 'ready') {
      toast.error(`The settings of '${name}' could not be read.`)
      return
    }
    setDraft({ mode: 'edit', name, url: reply.result.url, transport: reply.result.transport ?? '' })
  }

  const remove = async (name: string) => {
    if (!window.confirm(`Remove MCP server '${name}'?`)) return
    const reply = await removeServer(name)
    if (reply.kind !== 'ready') {
      toast.error(writeFailure(reply))
      return
    }
    toast.success(`Server '${name}' removed`)
    refresh()
  }

  return (
    <Card className="border-border/40 bg-card">
      <CardHeader>
        <CardTitle className="text-2xl font-bold text-foreground">Tools</CardTitle>
        <CardDescription>The connected servers, their tools, and the skills and workflows.</CardDescription>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 md:max-w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              aria-label="Search catalog..."
              placeholder="Search catalog..."
              className="pl-9"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
              }}
            />
          </div>
          <Button variant="outline" size="icon" aria-label="Refresh" onClick={refresh}>
            <RefreshCw className="size-4" />
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setDraft({ mode: 'add', name: '', url: '', transport: '' })
            }}
          >
            <Plus className="size-4" /> Add MCP Server
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="servers">
          <TabsList>
            <TabsTrigger value="servers">Servers</TabsTrigger>
            <TabsTrigger value="catalog">Skills and workflows</TabsTrigger>
          </TabsList>
          <TabsContent value="servers">
            <PagedList
              key={revision}
              load={loadServers}
              what="the servers"
              row={(server) => (
                <ServerRow
                  key={server.name}
                  server={server}
                  onEdit={() => {
                    void edit(server.name)
                  }}
                  onRemove={() => {
                    void remove(server.name)
                  }}
                />
              )}
            />
          </TabsContent>
          <TabsContent value="catalog">
            <PagedList
              key={revision}
              load={loadItems}
              what="the skills and workflows"
              row={(item) => (
                <li key={item.id} className="rounded-md border border-border p-3">
                  <span className="font-medium">{item.name}</span> <Badge variant="outline">{item.kind}</Badge>
                  <p className="text-xs text-muted-foreground">{item.description}</p>
                </li>
              )}
            />
          </TabsContent>
        </Tabs>
      </CardContent>
      {draft && (
        <ServerDialog
          initial={draft}
          onClose={() => {
            setDraft(null)
          }}
          onSaved={() => {
            setDraft(null)
            refresh()
          }}
        />
      )}
    </Card>
  )
}
