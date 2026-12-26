/** @file TenantsPanel.tsx The graphs this person may read and how many nodes each source brought. */
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { Boxes, GitBranch, Network, RefreshCw } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { StatusMessage } from '@/components/ui/status-message'
import { UnavailableNotice } from '@/components/ui/unavailable-notice'
import { nodeCounts, readableGraphs } from '@/lib/arbora-api/engine-admin'

function GraphsCard({ graphs }: { graphs: ReturnType<typeof useGraphs> }) {
  const listed = graphs.data?.pages.flatMap((page) => page.graphs) ?? []
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Network className="size-4" aria-hidden /> Graphs
        </CardTitle>
        <CardDescription>Every graph that you may read.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {graphs.isLoading && <StatusMessage status="loading" label="Reading the graphs…" />}
        {graphs.isError && <UnavailableNotice what="The list of graphs" />}
        {graphs.isSuccess && listed.length === 0 && (
          <StatusMessage status="empty" label="No graph is shared with you." />
        )}
        <ul className="space-y-2">
          {listed.map((graph) => (
            <li key={graph.graph_iri} className="flex flex-wrap items-center gap-2 rounded border p-2 text-sm">
              <span className="font-mono [overflow-wrap:anywhere]">{graph.graph_iri}</span>
              <Badge variant={graph.lifecycle === 'active' ? 'secondary' : 'outline'}>{graph.lifecycle}</Badge>
              {graph.commons && <Badge variant="outline">shared by all</Badge>}
            </li>
          ))}
        </ul>
        {graphs.hasNextPage && (
          <Button
            variant="outline"
            disabled={graphs.isFetching}
            onClick={() => {
              graphs.fetchNextPage().catch(() => undefined)
            }}
          >
            Load more
          </Button>
        )}
      </CardContent>
    </Card>
  )
}

function useGraphs() {
  return useInfiniteQuery({
    queryKey: ['admin-graphs'],
    queryFn: ({ pageParam, signal }) => readableGraphs(pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.next,
    retry: false,
  })
}

export default function TenantsPanel() {
  const graphs = useGraphs()
  const counts = useQuery({
    queryKey: ['admin-node-counts'],
    queryFn: ({ signal }) => nodeCounts(signal),
    retry: false,
  })
  return (
    <div className="space-y-6" data-testid="admin-tenants-panel">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Boxes className="size-5" aria-hidden /> Tenants &amp; Graphs
        </h2>
        <Button
          variant="outline"
          size="sm"
          disabled={graphs.isFetching || counts.isFetching}
          onClick={() => {
            void graphs.refetch()
            void counts.refetch()
          }}
        >
          <RefreshCw className="mr-2 size-4" aria-hidden /> Refresh
        </Button>
      </div>
      <GraphsCard graphs={graphs} />
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <GitBranch className="size-4" aria-hidden /> Nodes by source
          </CardTitle>
          <CardDescription>
            {counts.isSuccess
              ? `${counts.data.node_count.toLocaleString()} nodes in all.`
              : 'Where the nodes came from.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {counts.isLoading && <StatusMessage status="loading" label="Counting the nodes…" />}
          {counts.isError && <UnavailableNotice what="The node counts" />}
          <ul className="flex flex-wrap gap-2">
            {counts.isSuccess &&
              counts.data.by_source.map((source) => (
                <li key={source.source}>
                  <Badge variant="outline">
                    {source.source} {source.node_count.toLocaleString()}
                  </Badge>
                </li>
              ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  )
}
