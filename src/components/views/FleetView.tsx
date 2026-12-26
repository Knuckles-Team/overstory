/**
 * @file FleetView.tsx
 * @description What runs now, and how to stop it: the health of every connector
 * and the caller's own agent tasks (OVERSTORY-API-R012.12). A failed read is
 * never shown as an empty fleet. Approvals have their own page.
 */
import { useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Activity, Ban, PauseCircle, PlayCircle, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { StatusMessage } from '@/components/ui/status-message'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { UnavailableNotice } from '@/components/ui/unavailable-notice'
import {
  agentTasks,
  changeTask,
  connectorHealth,
  type AgentTask,
  type ConnectorHealth,
  type TaskAction,
} from '@/lib/arbora-api/fleet-work'
import { ArboraApiError } from '@/lib/arbora-api/invoke'

const REFRESH_MS = 5000
const HEALTHY = new Set(['up', 'running', 'connected'])
const OPEN_STATES = new Set<AgentTask['state']>(['queued', 'pending_approval', 'active'])
const STATE_WORDS: Record<AgentTask['state'], string> = {
  queued: 'Queued',
  pending_approval: 'Waiting for approval',
  active: 'Active',
  done: 'Done',
  failed: 'Failed',
}
const ACTION_WORDS: Record<TaskAction, string> = { pause: 'Paused', resume: 'Resumed', cancel: 'Stopped' }

function ConnectorRow({ connector }: { connector: ConnectorHealth }) {
  const healthy = HEALTHY.has(connector.state)
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-md border px-3 py-2">
      <span className="font-medium [overflow-wrap:anywhere]">{connector.title}</span>
      <Badge variant={healthy ? 'outline' : 'destructive'}>{connector.state}</Badge>
      {connector.breaker && connector.breaker !== 'closed' && (
        <Badge variant="destructive">calls held back ({connector.breaker})</Badge>
      )}
      <span className="text-xs text-muted-foreground">
        {connector.inFlight} running, {connector.queued} waiting, {connector.restarts} restarts
      </span>
    </li>
  )
}

function TaskRow({ task, onChanged }: { task: AgentTask; onChanged: () => void }) {
  const [busy, setBusy] = useState(false)
  const change = async (action: TaskAction) => {
    setBusy(true)
    try {
      await changeTask(task, action)
      toast.success(ACTION_WORDS[action])
      onChanged()
    } catch (error) {
      const code = error instanceof ArboraApiError ? error.code : null
      if (code !== 'CANCELLED') toast.error(`Nothing was changed${code ? ` (${code})` : ''}`)
    } finally {
      setBusy(false)
    }
  }
  const control = (action: TaskAction, label: string, icon: ReactNode) => (
    <Button
      size="sm"
      variant={action === 'cancel' ? 'destructive' : 'outline'}
      disabled={busy}
      aria-label={`${label} ${task.task_id}`}
      onClick={() => {
        void change(action)
      }}
    >
      {icon} {label}
    </Button>
  )
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-md border px-3 py-2">
      <div className="min-w-0">
        <p className="font-medium [overflow-wrap:anywhere]">{task.agent_id ?? 'Default agent'}</p>
        <p className="break-all font-mono text-xs text-muted-foreground">{task.task_id}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={task.state === 'failed' ? 'destructive' : 'secondary'}>
          {STATE_WORDS[task.state]}
          {task.error_code && ` (${task.error_code})`}
        </Badge>
        {task.state === 'active' && task.run_id && (
          <>
            {control('pause', 'Pause', <PauseCircle className="mr-1 size-4" aria-hidden />)}
            {control('resume', 'Resume', <PlayCircle className="mr-1 size-4" aria-hidden />)}
          </>
        )}
        {OPEN_STATES.has(task.state) && control('cancel', 'Stop', <Ban className="mr-1 size-4" aria-hidden />)}
      </div>
    </li>
  )
}

function Section({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">{children}</CardContent>
    </Card>
  )
}

function SummaryCard({ label, value }: { label: string; value: number | undefined }) {
  return (
    <Card>
      <CardContent className="pt-4">
        <div className="text-2xl font-semibold">{value ?? '—'}</div>
        <div className="text-xs text-muted-foreground">{label}</div>
      </CardContent>
    </Card>
  )
}

export default function FleetView() {
  const options = { refetchInterval: REFRESH_MS, retry: false } as const
  const fleet = useQuery({
    queryKey: ['fleet-connectors'],
    queryFn: ({ signal }) => connectorHealth(signal),
    ...options,
  })
  const work = useQuery({ queryKey: ['fleet-tasks'], queryFn: ({ signal }) => agentTasks(signal), ...options })
  const refresh = () => {
    void fleet.refetch()
    void work.refetch()
  }
  const connectors = fleet.isError ? undefined : fleet.data
  const listed = work.isError ? undefined : work.data
  const open = listed?.tasks.filter((task) => OPEN_STATES.has(task.state))

  return (
    <div className="space-y-4 p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-2xl font-semibold">
            <Activity className="size-6" aria-hidden /> Fleet Supervisor
          </h2>
          <p className="text-sm text-muted-foreground">The state of every connector, and your agents that run now.</p>
        </div>
        <Button variant="outline" size="sm" onClick={refresh} disabled={fleet.isFetching || work.isFetching}>
          <RefreshCw className="mr-2 size-4" aria-hidden /> Refresh
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <SummaryCard label="Connectors" value={connectors?.length} />
        <SummaryCard
          label="Connectors not running"
          value={connectors?.filter((connector) => !HEALTHY.has(connector.state)).length}
        />
        <SummaryCard label="Open tasks" value={open?.length} />
        <SummaryCard label="Failed tasks" value={listed?.tasks.filter((task) => task.state === 'failed').length} />
      </div>

      <Tabs defaultValue="health">
        <TabsList>
          <TabsTrigger value="health">Domain Health</TabsTrigger>
          <TabsTrigger value="work">Running agents</TabsTrigger>
        </TabsList>
        <TabsContent value="health">
          <Section title="Connectors" description="What arbora reports for each connector it runs.">
            {fleet.isLoading && <StatusMessage status="loading" label="Reading the connectors…" />}
            {fleet.isError && <UnavailableNotice what="Connector health" />}
            {connectors?.length === 0 && <StatusMessage status="empty" label="Arbora runs no connector." />}
            <ul className="space-y-2">
              {connectors?.map((connector) => (
                <ConnectorRow key={connector.id} connector={connector} />
              ))}
            </ul>
          </Section>
        </TabsContent>
        <TabsContent value="work">
          <Section title="Your agents" description="Tasks that you started and that are not finished.">
            {work.isLoading && <StatusMessage status="loading" label="Reading the tasks…" />}
            {work.isError && <UnavailableNotice what="The task list" />}
            {open?.length === 0 && <StatusMessage status="empty" label="No agent of yours runs now." />}
            <ul className="space-y-2">
              {open?.map((task) => (
                <TaskRow key={task.task_id} task={task} onChanged={refresh} />
              ))}
            </ul>
            {listed?.more && (
              <p className="text-sm text-muted-foreground">Only your newest 500 tasks are counted here.</p>
            )}
          </Section>
        </TabsContent>
      </Tabs>
    </div>
  )
}
