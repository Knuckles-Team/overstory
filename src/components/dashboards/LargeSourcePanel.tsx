import { useState, type SyntheticEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { BoundedViewportChart } from './BoundedViewportChart'
import { readOwnerLimits, type ViewportRequest } from '@/lib/dashboards/bins'

const WINDOW = { x_min: 0, x_max: 1, y_min: 0, y_max: 1 }

/**
 * Ask for a screen-bounded chart of one large indexed source (OVERSTORY-APPS-R001.2). The owner
 * limits come from a published read. None is published yet, so the chart stays unavailable.
 */
export function LargeSourcePanel() {
  const [draft, setDraft] = useState({ source: '', x: 'ts', y: 'value' })
  const [request, setRequest] = useState<ViewportRequest | null>(null)
  const submit = (event: SyntheticEvent) => {
    event.preventDefault()
    if (draft.source.trim() === '') return
    setRequest({
      source_id: draft.source.trim(),
      kind: 'line',
      x_axis: draft.x,
      y_axis: draft.y,
      units: '',
      filter_digest: '',
      domain: WINDOW,
      pixel_width: 800,
      pixel_height: 300,
      binning_revision: 0,
      byte_ceiling: 1_048_576,
    })
  }
  return (
    <details className="rounded border p-3">
      <summary className="cursor-pointer text-sm font-medium">Large source chart</summary>
      <form onSubmit={submit} className="mt-2 flex flex-wrap gap-2">
        {(['source', 'x', 'y'] as const).map((key) => (
          <Input
            key={key}
            aria-label={key === 'source' ? 'Source id' : `${key.toUpperCase()} axis`}
            value={draft[key]}
            className="w-40"
            onChange={(event) => {
              setDraft({ ...draft, [key]: event.target.value })
            }}
          />
        ))}
        <Button type="submit" size="sm" variant="outline">
          Draw
        </Button>
      </form>
      {request ? (
        <BoundedViewportChart key={request.source_id} initial={request} limits={readOwnerLimits(null)} />
      ) : null}
    </details>
  )
}
