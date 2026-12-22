import { useState, useEffect, useMemo, useCallback } from 'react'
import { History, RefreshCw, Network } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Slider } from '@/components/ui/slider'
import { toast } from 'sonner'
import { readEdges, readNodes, type EdgeRow } from '@/lib/arbora-api/graph'
import { GraphCanvas, edgeKey } from '../knowledge-graph/GraphCanvas'
import type { GraphNode } from '../knowledge-graph/GraphAdapter'
import { usePageContextPublisher, type PageContextContribution } from '@/lib/page-context'
import { UnavailableNotice } from '@/components/ui/unavailable-notice'

/**
 * The graph over time (OVERSTORY-API-R012.13): each edge says when it starts and stops to hold.
 * The slider picks an instant; an edge that does not hold then is greyed and dashed.
 */

/** The keys of the edges that do not hold at this instant; an edge without a bound is open on that side. */
export function expiredEdgesAt(edges: EdgeRow[], atMs: number): Set<string> {
  const holds = ({ validFrom, validUntil }: EdgeRow) =>
    (validFrom === undefined || validFrom <= atMs) && (validUntil === undefined || atMs < validUntil)
  const live = new Set(edges.filter(holds).map((edge) => edgeKey(edge.source, edge.target)))
  return new Set(edges.map((edge) => edgeKey(edge.source, edge.target)).filter((key) => !live.has(key)))
}

export default function TemporalGraphView() {
  const [nodes, setNodes] = useState<GraphNode[]>([])
  const [relationships, setRelationships] = useState<EdgeRow[]>([])
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null)
  const [loading, setLoading] = useState(true)
  // BUG-008 (dashboard-wide follow-on, GOC-28-W06): `nodes`/`relationships`
  // stay at their initial `[]` when a fetch fails (only a transient toast
  // fires), so "No graph data loaded." rendered identically for a genuinely
  // empty temporal graph and a fetch failure.
  const [graphUnavailable, setGraphUnavailable] = useState(false)

  // Scrubber range: last 30 days → now, expressed as a 0..100 slider position.
  const range = useMemo(() => {
    const now = Date.now()
    const start = now - 30 * 24 * 60 * 60 * 1000
    return { start, end: now }
  }, [])
  const [sliderPos, setSliderPos] = useState(100)

  const tsForPos = useCallback(
    (pos: number): string => {
      const ms = range.start + ((range.end - range.start) * pos) / 100
      return new Date(ms).toISOString()
    },
    [range],
  )

  const currentTs = tsForPos(sliderPos)
  const expiredEdges = useMemo(() => expiredEdgesAt(relationships, Date.parse(currentTs)), [relationships, currentTs])

  const pageContext = useMemo<PageContextContribution>(
    () => ({
      selection: selectedNode
        ? [
            {
              kind: 'graph-node',
              id: selectedNode.id,
              label:
                typeof selectedNode.properties.name === 'string'
                  ? selectedNode.properties.name
                  : selectedNode.labels.join(', ') || selectedNode.id,
            },
          ]
        : [],
      filters: { expiredEdges: expiredEdges.size },
      timeRange: {
        start: new Date(range.start).toISOString(),
        end: new Date(range.end).toISOString(),
        asOf: currentTs,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
      allowedActions: [
        { id: 'query-as-of', label: 'Show the graph at the selected time', kind: 'read' },
        { id: 'refresh-graph', label: 'Refresh temporal graph data', kind: 'read' },
        ...(selectedNode ? [{ id: 'inspect-node', label: 'Inspect the selected node', kind: 'read' as const }] : []),
      ],
    }),
    [currentTs, expiredEdges.size, range.end, range.start, selectedNode],
  )
  usePageContextPublisher(pageContext)

  useEffect(() => {
    void fetchGraph()
  }, [])

  const fetchGraph = async () => {
    setLoading(true)
    try {
      const [nodesData, relsData] = await Promise.all([
        readNodes(null).catch(() => null),
        readEdges().catch(() => null),
      ])
      if (nodesData) setNodes(nodesData)
      if (relsData) setRelationships(relsData)
      const failed = !nodesData || !relsData
      if (failed) toast.error('Failed to load temporal graph')
      setGraphUnavailable(failed)
    } finally {
      setLoading(false)
    }
  }

  const handleUpdateNode = (id: string, properties: Record<string, unknown>) => {
    setNodes((prev) => prev.map((n) => (n.id === id ? { ...n, properties: { ...n.properties, ...properties } } : n)))
  }
  const handleDeleteNode = (id: string) => {
    setNodes((prev) => prev.filter((n) => n.id !== id))
    setRelationships((prev) => prev.filter((e) => e.source !== id && e.target !== id))
  }
  const handleAddNode = (labels: string[], properties: Record<string, unknown>) => {
    setNodes((prev) => [...prev, { id: `node_${Date.now()}`, labels, properties }])
  }

  return (
    <div className="space-y-6 h-[calc(100vh-12rem)] flex flex-col">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shrink-0">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <History className="size-6 text-primary" />
            Temporal Graph
          </h2>
          <p className="text-sm text-muted-foreground">
            Scrub through time. Edges expired at the selected instant render greyed and dashed.
          </p>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Badge variant="outline" className="h-7 bg-muted/20 border-border/40 text-xs">
            Expired: {expiredEdges.size}
          </Badge>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void fetchGraph()
            }}
            disabled={loading}
          >
            <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {/* Time scrubber */}
      <Card className="shrink-0 border-border/40 bg-card">
        <CardContent className="p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{new Date(range.start).toLocaleDateString()}</span>
            <span aria-label="current-timestamp" className="font-mono text-foreground">
              AS OF {new Date(currentTs).toLocaleString()}
            </span>
            <span>now</span>
          </div>
          <Slider
            aria-label="temporal-scrubber"
            value={sliderPos}
            onValueChange={setSliderPos}
            min={0}
            max={100}
            step={1}
          />
        </CardContent>
      </Card>

      {/* Graph canvas, reused unchanged apart from the expiredEdges prop */}
      <Card className="flex-1 border-border/40 bg-card flex flex-col overflow-hidden">
        <CardContent className="flex-1 p-0 relative overflow-hidden h-full min-h-[450px]">
          {nodes.length > 0 ? (
            <GraphCanvas
              nodes={nodes}
              relationships={relationships}
              onUpdateNode={handleUpdateNode}
              onDeleteNode={handleDeleteNode}
              onAddNode={handleAddNode}
              selectedNodeExternally={selectedNode}
              onSelectNode={setSelectedNode}
              expiredEdges={expiredEdges}
            />
          ) : graphUnavailable ? (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <UnavailableNotice what="The temporal graph" className="justify-center" />
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground">
              <Network className="size-10 text-muted-foreground/30 mb-2" />
              <p className="text-xs">No graph data loaded.</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
