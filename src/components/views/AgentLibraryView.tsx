/**
 * The agent library: the agents of this tenant, what each one is, and retiring
 * one, through the Arbora library operations (OVERSTORY-API-R012.7).
 */
import { useCallback, useState } from 'react'
import { Bot, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { PagedList } from '@/components/served/PagedList'
import { ServedState } from '@/components/served/ServedState'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { listAgents, readAgent, retireAgent, type AgentDetail, type ListedAgent } from '@/lib/arbora-api/agent-library'
import type { ServedReply } from '@/lib/arbora-api/served'

function retireFailure(reply: ServedReply<unknown>): string {
  if (reply.kind === 'pending')
    return 'This needs your confirmation, and this page cannot ask for it yet. Nothing was changed.'
  if (reply.kind === 'denied') return 'You may not retire agents. Nothing was changed.'
  if (reply.kind === 'unavailable') return 'Retiring agents is not served here yet. Nothing was changed.'
  return reply.kind === 'error' ? `Nothing was changed (${reply.code}).` : ''
}

function Detail({ reply }: { reply: ServedReply<AgentDetail> }) {
  if (reply.kind !== 'ready') return <ServedState reply={reply} what="this agent" />
  const agent = reply.result
  const names = (list: { component_id: string }[]) => list.map((entry) => entry.component_id).join(', ') || 'none'
  return (
    <dl className="mt-2 text-sm">
      <dt className="text-muted-foreground">Role</dt>
      <dd>{agent.role}</dd>
      <dt className="text-muted-foreground">Model</dt>
      <dd>{agent.model_identity}</dd>
      <dt className="text-muted-foreground">Version</dt>
      <dd>{agent.version}</dd>
      <dt className="text-muted-foreground">Tools</dt>
      <dd>{names(agent.tools)}</dd>
      <dt className="text-muted-foreground">Skills</dt>
      <dd>{names(agent.skills)}</dd>
    </dl>
  )
}

function AgentRow({ agent, onRetired }: { agent: ListedAgent; onRetired: () => void }) {
  const [detail, setDetail] = useState<ServedReply<AgentDetail> | null>(null)
  const [open, setOpen] = useState(false)

  const toggle = async () => {
    setOpen(!open)
    if (!open && detail === null) setDetail(await readAgent(agent.agent_id))
  }
  const retire = async () => {
    if (!window.confirm(`Retire agent '${agent.agent_id}'?`)) return
    const reply = await retireAgent(agent.agent_id, agent.entry_revision)
    if (reply.kind !== 'ready') {
      toast.error(retireFailure(reply))
      return
    }
    toast.success(`Agent '${agent.agent_id}' retired`)
    onRetired()
  }

  return (
    <li className="rounded-md border border-border p-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="font-medium text-left"
          aria-expanded={open}
          onClick={() => {
            void toggle()
          }}
        >
          {agent.agent_id}
        </button>
        <Badge variant="outline">{agent.lifecycle}</Badge>
        {agent.pack_id && <Badge variant="secondary">{agent.pack_id}</Badge>}
        {agent.lifecycle === 'published' && (
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto"
            aria-label={`Retire ${agent.agent_id}`}
            onClick={() => {
              void retire()
            }}
          >
            Retire
          </Button>
        )}
      </div>
      {open && (detail === null ? <p className="text-muted-foreground">Loading...</p> : <Detail reply={detail} />)}
    </li>
  )
}

export default function AgentLibraryView() {
  const [revision, setRevision] = useState(0)
  const refresh = useCallback(() => {
    setRevision((current) => current + 1)
  }, [])
  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Bot className="size-6 text-primary" />
            Agent Library
          </h2>
          <p className="text-sm text-muted-foreground">The agents published for this tenant.</p>
        </div>
        <Button variant="outline" size="sm" onClick={refresh}>
          <RefreshCw className="size-4" /> Refresh
        </Button>
      </div>
      <PagedList
        key={revision}
        load={listAgents}
        what="the agents"
        row={(agent) => <AgentRow key={agent.agent_id} agent={agent} onRetired={refresh} />}
      />
    </div>
  )
}
