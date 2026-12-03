import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { ServedState } from '@/components/served/ServedState'
import { StatusMessage } from '@/components/ui/status-message'
import {
  LIMITS_UNAVAILABLE,
  binToken,
  lineRuns,
  readViewportBins,
  resolveBinSelection,
  type OwnerLimits,
  type ViewportBins,
  type ViewportRequest,
} from '@/lib/dashboards/bins'

const REFUSALS: Record<string, string> = {
  LIMITS_ABSENT: LIMITS_UNAVAILABLE,
  INVALID_REQUEST: 'The viewport request is invalid or above the owner limit, so nothing was sent.',
  STALE_VIEWPORT: 'The reply was for another viewport or revision, so it is not drawn.',
  LIMIT_EXCEEDED: 'The reply is above the owner bin or byte limit, so it is not drawn.',
}

const scale = (value: number, lo: number, hi: number, size: number) =>
  hi === lo ? 0 : ((value - lo) / (hi - lo)) * size

function Plot({
  result,
  request,
  onPick,
}: {
  result: ViewportBins
  request: ViewportRequest
  onPick: (i: number) => void
}) {
  const { x_min: x0, x_max: x1, y_min: y0, y_max: y1 } = request.domain
  const w = request.pixel_width
  const h = request.pixel_height
  const y = (v: number) => h - scale(v, y0, y1, h)
  return (
    <svg viewBox={`0 0 ${String(w)} ${String(h)}`} role="img" aria-label={summary(result)} className="h-auto w-full">
      {result.kind === 'scatter'
        ? result.bins.map((bin, index) => (
            <rect
              key={bin.id}
              data-testid="scatter-bin"
              x={scale(bin.x_min, x0, x1, w)}
              y={y(bin.y_max)}
              width={Math.max(1, scale(bin.x_max, x0, x1, w) - scale(bin.x_min, x0, x1, w))}
              height={Math.max(1, y(bin.y_min) - y(bin.y_max))}
              className="fill-primary/60"
              onClick={() => {
                onPick(index)
              }}
            />
          ))
        : lineRuns(result.bins).map((run) => (
            <polyline
              key={run[0]?.col}
              data-testid="line-run"
              fill="none"
              className="stroke-primary"
              points={run.map((bin) => `${String(bin.col)},${String(y(bin.last))}`).join(' ')}
            />
          ))}
    </svg>
  )
}

const summary = (result: ViewportBins) =>
  `${result.kind === 'scatter' ? 'Scatter' : 'Line'} chart of ${String(result.evidence.bins)} bins from ${String(result.evidence.sourceCardinality)} source points`

function Evidence({ result }: { result: ViewportBins }) {
  const e = result.evidence
  return (
    <p className="text-xs text-muted-foreground" data-testid="viewport-evidence">
      Formula {e.formulaRevision}, {e.pixelWidth} by {e.pixelHeight} pixels, {e.sourceCardinality} source points,{' '}
      {e.bins} bins, {e.bytes} bytes
    </p>
  )
}

/**
 * A screen-bounded scatter or line view of one large source (OVERSTORY-APPS-R001.2). Pan and zoom
 * send a new viewport. A bin selection resolves through the producer and is labelled aggregate.
 */
export function BoundedViewportChart({ initial, limits }: { initial: ViewportRequest; limits: OwnerLimits | null }) {
  const [request, setRequest] = useState(initial)
  const [picked, setPicked] = useState<number | null>(null)
  const read = useQuery({
    queryKey: ['viewport-bins', request, limits],
    queryFn: ({ signal }) => readViewportBins(request, limits, signal),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  })
  const ready = read.data?.kind === 'ready' ? read.data.result : null
  const token = ready && picked !== null ? binToken(ready, picked) : null
  const selection = useQuery({
    queryKey: ['viewport-selection', request, token],
    queryFn: ({ signal }) => resolveBinSelection(request, token ?? {}, ready?.evidence.sourceRevision ?? 0, signal),
    enabled: token !== null,
    retry: false,
    gcTime: 0,
  })
  const move = (factor: number, shift: number) => {
    const { x_min: lo, x_max: hi } = request.domain
    const half = ((hi - lo) / 2) * factor
    const mid = (lo + hi) / 2 + (hi - lo) * shift
    setPicked(null)
    setRequest({ ...request, domain: { ...request.domain, x_min: mid - half, x_max: mid + half } })
  }
  return (
    <section aria-label="Large source chart" className="space-y-2">
      <div className="flex gap-2" role="group" aria-label="Viewport">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            move(1, -0.25)
          }}
        >
          Pan left
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            move(1, 0.25)
          }}
        >
          Pan right
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            move(0.5, 0)
          }}
        >
          Zoom in
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            move(2, 0)
          }}
        >
          Zoom out
        </Button>
      </div>
      {read.isPending ? <StatusMessage status="loading" /> : null}
      {read.data && read.data.kind !== 'ready' ? (
        REFUSALS[read.data.code] ? (
          <StatusMessage status="stale" label="Not drawn." detail={REFUSALS[read.data.code]} />
        ) : (
          <ServedState reply={read.data} what="The large source chart" />
        )
      ) : null}
      {ready ? (
        <>
          <Plot result={ready} request={request} onPick={setPicked} />
          <Evidence result={ready} />
        </>
      ) : null}
      {selection.data?.kind === 'ready' ? (
        <p role="status" data-testid="viewport-selection">
          Aggregate selection of {selection.data.result.totalCount} points
          {selection.data.result.truncated ? ', list truncated' : ''}. This is a bin summary, not an exact point.
        </p>
      ) : null}
    </section>
  )
}
