/**
 * @file DashboardView.tsx
 * @description The service dashboard: one card per connector arbora runs.
 *
 * The list and each state come from `fleet.status` and refresh at the chosen
 * interval. The figures of a service are read when a person opens its card, so
 * the page never calls every connector at once (OVERSTORY-API-R012.12).
 */

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronDown, ChevronRight, LayoutGrid, RefreshCw, Search } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useIdentity } from '@/lib/auth'
import { useDashboardLayoutPreference, type SavedLayout } from '@/lib/dashboard-layout-pref'
import {
  listServices,
  readServiceWidget,
  type ServiceSummary,
  type ServiceWidget,
  type WidgetValue,
} from '@/lib/arbora-api/services'
import type { ServedReply } from '@/lib/arbora-api/served'
import { StatusMessage } from '@/components/ui/status-message'
import DashboardSettings from './DashboardSettings'
import DefaultOverviewPanel from './DefaultOverviewPanel'

const RUNNING_STATES = new Set(['up', 'running'])

/* ── One figure ──────────────────────────────────────────────────── */

const WARNING_WORDS = ['down', 'failed', 'stopped', 'unhealthy']
const GOOD_WORDS = ['up', 'running', 'healthy']

/** "unhealthy" contains "healthy", so the warning words are read first. */
function figureTone(label: string, value: WidgetValue): string {
  if (typeof value !== 'number' || value <= 0) return 'text-foreground'
  const words = label.toLowerCase().split(/[^a-z]+/)
  if (WARNING_WORDS.some((word) => words.includes(word))) return 'text-destructive'
  return GOOD_WORDS.some((word) => words.includes(word)) ? 'text-emerald-600 dark:text-emerald-400' : 'text-foreground'
}

function figureText(value: WidgetValue): string {
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  return typeof value === 'number' ? value.toLocaleString() : value
}

function WidgetBlock({ label, value }: { label: string; value: WidgetValue }) {
  return (
    <div className="flex min-w-[70px] flex-col items-center justify-center px-3 py-2">
      <span className={cn('text-xl font-bold tabular-nums', figureTone(label, value))}>{figureText(value)}</span>
      <span className="mt-0.5 text-[10px] uppercase tracking-wider text-muted-foreground">{label}</span>
    </div>
  )
}

/* ── Service card ────────────────────────────────────────────────── */

export function widgetCardBody(reply: ServedReply<ServiceWidget> | undefined): ReactNode {
  if (!reply) return <StatusMessage status="loading" label="Reading the service…" className="text-xs" />
  if (reply.kind === 'denied')
    return <StatusMessage status="error" label="Your account may not read this service" className="text-xs" />
  if (reply.kind !== 'ready')
    return <StatusMessage status="error" label={`The service did not answer (${reply.code})`} className="text-xs" />
  const fields = Object.entries(reply.result.fields)
  return (
    <div className="w-full">
      {reply.result.degraded && (
        <StatusMessage
          status="error"
          label="The service is down; these are its last known figures"
          className="text-xs"
        />
      )}
      {fields.length === 0 && <StatusMessage status="empty" label="No data available" className="text-xs" />}
      <div className="flex flex-wrap items-stretch justify-center divide-x divide-border/30">
        {fields.map(([key, value]) => (
          <WidgetBlock key={key} label={key.replace(/_/g, ' ')} value={value} />
        ))}
      </div>
    </div>
  )
}

function ServiceFigures({ service, refreshMs }: { service: string; refreshMs: number }) {
  const { data } = useQuery({
    queryKey: ['service-widget', service],
    queryFn: ({ signal }) => readServiceWidget(service, signal),
    refetchInterval: refreshMs,
    retry: false,
  })
  return <div className="flex justify-center px-2 pb-3">{widgetCardBody(data)}</div>
}

const CARD_PADDING: Record<string, string> = { small: 'px-3 py-2', medium: 'px-4 py-3', large: 'px-5 py-5' }

function ServiceCard({
  service,
  cardSize,
  refreshMs,
}: {
  service: ServiceSummary
  cardSize: string
  refreshMs: number
}) {
  const [open, setOpen] = useState(false)
  const running = RUNNING_STATES.has(service.state.toLowerCase())
  return (
    <article
      aria-label={`Service ${service.title}`}
      className="rounded-xl border widget-card bg-card/50 backdrop-blur-md hover:bg-card/80 hover:border-primary/20"
    >
      <button
        type="button"
        aria-expanded={open}
        className={cn('flex w-full items-center justify-between gap-2 text-left', CARD_PADDING[cardSize])}
        onClick={() => {
          setOpen(!open)
        }}
      >
        <span className="flex min-w-0 flex-col [overflow-wrap:anywhere]">
          <span className="text-sm font-semibold">{service.title}</span>
          <span className="text-xs text-muted-foreground">
            {service.state}
            {service.tools !== null && ` · ${String(service.tools)} tools`}
            {service.restarts ? ` · ${String(service.restarts)} restarts` : ''}
          </span>
        </span>
        <span
          aria-hidden="true"
          className={cn('size-2 shrink-0 rounded-full', running ? 'bg-emerald-500' : 'bg-zinc-500')}
        />
      </button>
      {open && <ServiceFigures service={service.id} refreshMs={refreshMs} />}
    </article>
  )
}

/* ── Groups ──────────────────────────────────────────────────────── */

interface ServiceGroup {
  name: string
  services: ServiceSummary[]
}

const OTHER = 'Other'

/** One group per category that the connectors state; those without one come last. */
export function groupServices(services: ServiceSummary[]): ServiceGroup[] {
  const groups = new Map<string, ServiceSummary[]>()
  for (const service of services) {
    const name = service.category ?? OTHER
    groups.set(name, [...(groups.get(name) ?? []), service])
  }
  return [...groups]
    .map(([name, members]) => ({ name, services: members }))
    .sort((a, b) => Number(a.name === OTHER) - Number(b.name === OTHER) || a.name.localeCompare(b.name))
}

function matches(service: ServiceSummary, wanted: string): boolean {
  return [service.title, service.id, service.category ?? ''].some((text) => text.toLowerCase().includes(wanted))
}

const COLUMN_CLASSES: Record<number, string> = {
  2: 'lg:grid-cols-2',
  3: 'lg:grid-cols-3',
  4: 'lg:grid-cols-3 xl:grid-cols-4',
  5: 'lg:grid-cols-4 xl:grid-cols-5',
  6: 'lg:grid-cols-4 xl:grid-cols-6',
}

function ServiceGroupSection({
  group,
  collapsed,
  onToggle,
  columns,
  cardSize,
  refreshMs,
}: {
  group: ServiceGroup
  collapsed: boolean
  onToggle: () => void
  columns: number
  cardSize: string
  refreshMs: number
}) {
  const panelId = `dashboard-group-${group.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
  const Chevron = collapsed ? ChevronRight : ChevronDown
  return (
    <section className="mb-6">
      <button
        type="button"
        className="mb-3 flex cursor-pointer items-center gap-2 text-muted-foreground hover:text-foreground"
        aria-expanded={!collapsed}
        aria-controls={panelId}
        onClick={onToggle}
      >
        <Chevron className="size-4" aria-hidden="true" />
        <h2 className="text-sm font-semibold uppercase tracking-wider">{group.name}</h2>
        <span className="text-xs">
          {group.services.length} {group.services.length === 1 ? 'service' : 'services'}
        </span>
      </button>
      {!collapsed && (
        <div id={panelId} className={cn('grid grid-cols-1 gap-3 sm:grid-cols-2', COLUMN_CLASSES[columns])}>
          {group.services.map((service) => (
            <ServiceCard key={service.id} service={service} cardSize={cardSize} refreshMs={refreshMs} />
          ))}
        </div>
      )}
    </section>
  )
}

/* ── Page ────────────────────────────────────────────────────────── */

const DEFAULT_LAYOUT: SavedLayout = {
  columns: 4,
  cardSize: 'medium',
  theme: 'system',
  refreshInterval: 30,
  collapsed: {},
}

/** The person's layout, kept through arbora's preferences (OVERSTORY-APPS-R005.2). */
function useSavedLayout() {
  const { identity } = useIdentity()
  const preference = useDashboardLayoutPreference(identity.userKey)
  const [layout, setLayout] = useState(DEFAULT_LAYOUT)
  const appliedFor = useRef<string | null>(null)
  const ready = preference.state.status === 'ready'
  const saved = preference.state.status === 'ready' ? preference.state.layout : null
  useEffect(() => {
    if (!ready || appliedFor.current === identity.userKey) return
    appliedFor.current = identity.userKey
    setLayout(saved ?? DEFAULT_LAYOUT)
  }, [ready, saved, identity.userKey])
  const change = (part: Partial<SavedLayout>): void => {
    const next = { ...layout, ...part }
    setLayout(next)
    if (ready) preference.save(next)
  }
  return { layout, change, preference }
}

function cardSizeOf(value: string): SavedLayout['cardSize'] {
  return value === 'small' || value === 'large' ? value : 'medium'
}

export default function DashboardView() {
  const [search, setSearch] = useState('')
  const { layout, change, preference } = useSavedLayout()
  const refreshMs = layout.refreshInterval * 1000
  const { data, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ['dashboard-services'],
    queryFn: ({ signal }) => listServices(signal),
    refetchInterval: refreshMs,
    staleTime: 10_000,
    retry: false,
  })

  const services = data ?? []
  const wanted = search.trim().toLowerCase()
  const groups = groupServices(services.filter((service) => matches(service, wanted)))

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/40 px-6 py-4">
        <div className="flex items-center gap-3">
          <LayoutGrid className="size-5 text-primary" />
          <h1 className="text-lg font-bold">Service dashboard</h1>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search services..."
              aria-label="Search services..."
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
              }}
              className="h-8 w-56 rounded-lg border border-border/50 bg-background/50 pl-8 pr-3 text-xs placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-primary/30"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              void refetch()
            }}
            className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            title="Refresh all"
          >
            <RefreshCw className={cn('size-4', isFetching && 'animate-spin')} />
          </button>
          <DashboardSettings
            columns={layout.columns}
            cardSize={layout.cardSize}
            theme={layout.theme}
            refreshInterval={layout.refreshInterval}
            onColumnsChange={(columns) => {
              change({ columns })
            }}
            onCardSizeChange={(value) => {
              change({ cardSize: cardSizeOf(value) })
            }}
            onThemeChange={(theme) => {
              change({ theme })
            }}
            onRefreshIntervalChange={(refreshInterval) => {
              change({ refreshInterval })
            }}
          />
        </div>
      </div>

      {preference.state.status === 'unavailable' && (
        <StatusMessage status="empty" label="Saved layout is not available" className="px-6 py-1.5 text-xs" />
      )}
      {preference.saveFailed && (
        <StatusMessage status="error" label="Layout was not saved" className="px-6 py-1.5 text-xs" />
      )}
      {isError && (
        <StatusMessage
          status="error"
          label={
            data
              ? 'The services could not be read again; the list below may be out of date'
              : 'The services could not be read'
          }
          className="px-6 py-1.5 text-xs"
        />
      )}

      <div className="flex-1 overflow-auto p-6">
        {isLoading && <StatusMessage status="loading" label="Loading dashboard..." />}
        {data?.length === 0 && <DefaultOverviewPanel />}
        {services.length > 0 && groups.length === 0 && (
          <StatusMessage status="empty" label="No service matches the search" />
        )}
        {groups.map((group) => (
          <ServiceGroupSection
            key={group.name}
            group={group}
            collapsed={layout.collapsed[group.name] ?? false}
            onToggle={() => {
              change({
                collapsed: { ...layout.collapsed, [group.name]: !(layout.collapsed[group.name] ?? false) },
              })
            }}
            columns={layout.columns}
            cardSize={layout.cardSize}
            refreshMs={refreshMs}
          />
        ))}
      </div>
    </div>
  )
}
