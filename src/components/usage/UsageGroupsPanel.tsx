import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { ServedState } from '@/components/served/ServedState'
import { StatusMessage } from '@/components/ui/status-message'
import {
  USAGE_GROUPS,
  groupCurrencies,
  readGroupedUsage,
  type GroupedUsage,
  type UsageGroupBy,
} from '@/lib/usage-served'

const DAY_MS = 86_400_000
const WINDOWS = [
  { id: 'all', label: 'All time', span: null },
  { id: '7d', label: 'Last 7 days', span: 7 * DAY_MS },
  { id: '1d', label: 'Last day', span: DAY_MS },
] as const

/**
 * The engine's usage rollup grouped by model, project or agent (OVERSTORY-APPS-R004.8). The groups, the
 * costs and the watermark are the engine's own. A group without a price shows `not priced`, never zero,
 * and the overlapping token categories are never added.
 */
export function UsageGroupsPanel() {
  const [groupBy, setGroupBy] = useState<UsageGroupBy>('model')
  const [windowId, setWindowId] = useState<(typeof WINDOWS)[number]['id']>('all')
  const span = WINDOWS.find((item) => item.id === windowId)?.span ?? null
  const read = useQuery({
    queryKey: ['usage-groups', groupBy, windowId],
    queryFn: ({ signal }) => readGroupedUsage(groupBy, span === null ? {} : { fromMs: Date.now() - span }, signal),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  })

  return (
    <section aria-label="Indexed usage by group" className="min-w-0 space-y-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Group usage by">
        {USAGE_GROUPS.map((name) => (
          <Button
            key={name}
            type="button"
            size="sm"
            variant={groupBy === name ? 'default' : 'outline'}
            aria-pressed={groupBy === name}
            onClick={() => {
              setGroupBy(name)
            }}
          >
            {name}
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Usage time window">
        {WINDOWS.map((item) => (
          <Button
            key={item.id}
            type="button"
            size="sm"
            variant={windowId === item.id ? 'default' : 'outline'}
            aria-pressed={windowId === item.id}
            onClick={() => {
              setWindowId(item.id)
            }}
          >
            {item.label}
          </Button>
        ))}
      </div>
      {read.isPending && <StatusMessage status="loading" label="Reading indexed usage" />}
      {read.isError && <StatusMessage status="error" label="Indexed usage could not be read" />}
      {read.data?.kind === 'ready' ? <Groups usage={read.data.result} /> : null}
      {read.data && read.data.kind !== 'ready' && <ServedState reply={read.data} what="Indexed usage by group" />}
    </section>
  )
}

function Groups({ usage }: { usage: GroupedUsage }) {
  const currencies = groupCurrencies(usage.groups)
  if (usage.groups.length === 0) return <StatusMessage status="empty" label="No usage groups returned" />
  return (
    <>
      <table className="w-full text-sm">
        <caption className="sr-only">
          Usage grouped by {usage.groupBy}. Token categories overlap and are not added.
        </caption>
        <thead>
          <tr>
            <th scope="col">{usage.groupBy}</th>
            <th scope="col">Calls</th>
            <th scope="col">Tokens in</th>
            <th scope="col">Tokens out</th>
            <th scope="col">Cached tokens</th>
            <th scope="col">Errors</th>
            <th scope="col">Cost</th>
            <th scope="col">Latency p95 ms</th>
          </tr>
        </thead>
        <tbody>
          {usage.groups.map((group) => (
            <tr key={group.key} data-testid="usage-group">
              <th scope="row">{group.key}</th>
              <td>{group.calls}</td>
              <td>{group.tokens_in}</td>
              <td>{group.tokens_out}</td>
              <td>{group.tokens_cached}</td>
              <td>{group.errors}</td>
              <td>
                {group.cost_micro == null ? 'not priced' : `${group.cost_micro} micro ${group.currency ?? ''}`.trim()}
              </td>
              <td>{group.latency_p95_ms}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-xs text-muted-foreground" data-testid="usage-evidence">
        {`Grouped by ${usage.groupBy} · window ${usage.window.fromMs ?? 'open'} to ${usage.window.toMs ?? 'open'}`}
        {` · currency ${currencies.length === 0 ? 'not available' : currencies.join(', ')}`}
        {currencies.length > 1 ? ' · costs are in different currencies and are not comparable' : ''}
        {` · index watermark ${usage.watermarkMs ?? 'not available'}`}
        {' · accounting version, solved-task count and latency limit are not served'}
      </p>
    </>
  )
}
