/**
 * @file DefaultOverviewPanel.tsx
 * @description What the dashboard shows while arbora runs no connector: counts of
 * prompts, tools, models and graph nodes, and the state of the deployment. Every
 * tile reads by itself, and a failed read shows "unavailable", never a zero.
 */

import { useEffect, useState, type ComponentType } from 'react'
import { FileText, Wrench, Layers, Cpu, Share2, HeartPulse, RefreshCw } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { StatusMessage } from '@/components/ui/status-message'
import { apiGet } from '@/lib/gateway'
import { looseArray } from '@/lib/api-validation'
import { readDoctor } from '@/lib/arbora-api/doctor'
import { invoke } from '@/lib/arbora-api/invoke'
import { listModels } from '@/lib/arbora-api/models'
import { z } from 'zod'

/* ── Schemas (loose — count-only consumers tolerate extra/missing fields) ── */

const toolsCountsSchema = z.object({
  source: z.literal('medulla'),
  counts: z.object({
    servers: z.number(),
    tools: z.number(),
    skills: z.number(),
    workflows: z.number(),
  }),
})

const graphStatsSchema = z.object({
  value: z.object({
    node_count: z.number().int().nonnegative(),
    by_source: z.array(z.object({ source: z.string(), node_count: z.number() })),
  }),
})

/* ── One tile's fetch/render state ── */

interface TileState {
  loading: boolean
  value: string | null
  detail: string | null
  /** True when the fetch failed or the capability degraded — distinct from a
   * genuine zero, which renders the digit "0" normally. */
  unavailable: boolean
}

const INITIAL_TILE: TileState = { loading: true, value: null, detail: null, unavailable: false }

function StatTile({
  icon: Icon,
  label,
  state,
  href,
}: {
  icon: ComponentType<{ className?: string }>
  label: string
  state: TileState
  href?: string
}) {
  const body = (
    <Card className="h-full transition-colors hover:border-primary/40">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
        <Icon className="size-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        {state.loading ? (
          <StatusMessage status="loading" label="Loading…" className="text-sm" />
        ) : state.unavailable ? (
          <div className="flex items-center gap-2">
            <span className="text-2xl font-bold text-muted-foreground">—</span>
            <Badge variant="outline" className="text-amber-600 dark:text-amber-400 text-[10px]">
              unavailable
            </Badge>
          </div>
        ) : (
          <div className="text-2xl font-bold">{state.value}</div>
        )}
        {state.detail ? <p className="text-xs text-muted-foreground mt-1">{state.detail}</p> : null}
      </CardContent>
    </Card>
  )
  return href ? (
    <a href={href} className="block">
      {body}
    </a>
  ) : (
    body
  )
}

/** Read one tile; a refusal or failure becomes its "unavailable" state. */
async function readTile(read: () => Promise<{ value: string; detail: string | null }>): Promise<TileState> {
  try {
    return { loading: false, unavailable: false, ...(await read()) }
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    return { loading: false, value: null, detail, unavailable: true }
  }
}

async function readModels() {
  return { value: String((await listModels('chat')).length), detail: 'configured chat models' }
}

async function readGraph() {
  const { value } = await invoke('graph.stats.read', {}, graphStatsSchema)
  return { value: value.node_count.toLocaleString(), detail: `from ${String(value.by_source.length)} sources` }
}

async function readHealth() {
  const report = await readDoctor()
  const checks = Object.keys(report.checks).length
  return { value: report.status, detail: checks > 0 ? `${String(checks)} checks reporting` : null }
}

export default function DefaultOverviewPanel() {
  const [prompts, setPrompts] = useState<TileState>(INITIAL_TILE)
  const [tools, setTools] = useState<TileState>(INITIAL_TILE)
  const [models, setModels] = useState<TileState>(INITIAL_TILE)
  const [kg, setKg] = useState<TileState>(INITIAL_TILE)
  const [health, setHealth] = useState<TileState>(INITIAL_TILE)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    // Object-wrapped (not a bare `let`) so TS/eslint's control-flow narrowing
    // doesn't (incorrectly) treat `cancelled` as a compile-time-known literal
    // inside these async closures -- a known false-positive with a bare `let`
    // captured by multiple concurrent closures.
    const flag = { cancelled: false }

    void (async () => {
      // W-10: this MUST read the same source the Prompts Registry
      // (`PromptsView.tsx`) lists from — `/api/enhanced/prompts`, the
      // file-based store under `meristem/prompts/`. The KG-backed
      // `/enhanced/prompts/graph` endpoint used here previously is a DIFFERENT
      // store (`engine.get_all_prompts()`, CONCEPT:WU-KG.compute.prompt-management-ahe-rollback)
      // that falls back to a single synthesized "System Prompt" placeholder
      // whenever the KG engine call fails or is empty — which is exactly why
      // this tile showed "1" while the registry showed several: two counts of
      // two different collections, not a filter on the same one.
      const r = await apiGet('/enhanced/prompts', looseArray(z.unknown()))
      if (flag.cancelled) return
      setPrompts(
        r.ok && r.data
          ? { loading: false, value: String(r.data.length), detail: 'system prompts', unavailable: false }
          : { loading: false, value: null, detail: r.error ?? null, unavailable: true },
      )
    })()

    void (async () => {
      const r = await apiGet('/enhanced/tools', toolsCountsSchema)
      if (flag.cancelled) return
      if (r.ok && r.data) {
        const total = r.data.counts.tools + r.data.counts.skills + r.data.counts.workflows
        setTools({
          loading: false,
          value: String(total),
          detail: `${String(r.data.counts.servers)} servers · ${String(r.data.counts.tools)} tools · ${String(r.data.counts.skills)} skills · ${String(r.data.counts.workflows)} workflows`,
          unavailable: false,
        })
      } else {
        setTools({ loading: false, value: null, detail: r.error ?? null, unavailable: true })
      }
    })()

    const show = async (read: Parameters<typeof readTile>[0], set: (state: TileState) => void) => {
      const state = await readTile(read)
      if (!flag.cancelled) set(state)
    }
    void show(readModels, setModels)
    void show(readGraph, setKg)
    void show(readHealth, setHealth)

    return () => {
      flag.cancelled = true
    }
  }, [refreshKey])

  return (
    <div className="w-full max-w-5xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Overview</h2>
          <p className="text-sm text-muted-foreground">
            Arbora runs no connectors yet. This overview shows what is already available; a connector gets its own card
            here as soon as arbora runs it.
          </p>
        </div>
        <button
          onClick={() => {
            setPrompts(INITIAL_TILE)
            setTools(INITIAL_TILE)
            setModels(INITIAL_TILE)
            setKg(INITIAL_TILE)
            setHealth(INITIAL_TILE)
            setRefreshKey((k) => k + 1)
          }}
          className="p-1.5 rounded-md hover:bg-accent transition-colors text-muted-foreground hover:text-foreground"
          title="Refresh overview"
        >
          <RefreshCw className="size-4" />
        </button>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <StatTile icon={FileText} label="System Prompts" state={prompts} href="/prompts" />
        <StatTile icon={Wrench} label="Tools & Skills" state={tools} href="/skills" />
        <StatTile icon={Cpu} label="LLM Models" state={models} href="/llm-templates" />
        <StatTile icon={Share2} label="Knowledge Graph Nodes" state={kg} href="/graph" />
        <StatTile icon={HeartPulse} label="Fleet Health" state={health} href="/system-status" />
      </div>
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Layers className="size-3.5" />
        <span>
          Every tile above reads live data — an "unavailable" badge means the backend rejected or failed the request,
          never a fabricated zero.
        </span>
      </div>
    </div>
  )
}
