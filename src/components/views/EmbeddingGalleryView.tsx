/**
 * @file EmbeddingGalleryView.tsx
 * @description Embedding gallery view (OVERSTORY-APPS-R055.3): items read through served
 * arbora operations, laid out by their embeddings on a tidy grid where similar items sit
 * next to each other (OVERSTORY-APPS-R055.2), with zoom, hover detail and open on click.
 *
 * Every state is labelled honestly: loading, empty, unavailable, denied, transport
 * failure and a refused layout each render their own state, and the grid is never
 * invented. The detail panel and the open dialog show served values only.
 */
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { RefreshCw, ZoomIn, ZoomOut } from 'lucide-react'
import { BlockedState } from '@/components/renderers/BlockedState'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { fetchGalleryItems, type GalleryItem, type GalleryRead } from '@/lib/arbora-api/gallery'
import type { ServedReply } from '@/lib/arbora-api/served'
import { safeExternalUrl } from '@/lib/safe-url'
import { assignGridSnap, GridSnapError, gridWidth, type GridSnapPlacement } from '@/lib/grid-snap'

const CELL_BASE_PX = 96
const MIN_ZOOM = 0.5
const MAX_ZOOM = 2
const ZOOM_STEP = 0.25

interface GalleryLayout {
  readonly placements: readonly GridSnapPlacement[]
  readonly width: number
  readonly error: GridSnapError | null
}

function initials(label: string): string {
  return label.slice(0, 2).toUpperCase()
}

function embeddingLabel(item: GalleryItem): string {
  return item.embedding === null ? 'none' : String(item.embedding.length)
}

export default function EmbeddingGalleryView() {
  const [read, setRead] = useState<ServedReply<GalleryRead> | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [hovered, setHovered] = useState<GalleryItem | null>(null)
  const [opened, setOpened] = useState<GalleryItem | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    setRead(null)
    fetchGalleryItems({ signal: controller.signal })
      .then((reply) => {
        if (active) setRead(reply)
      })
      .catch(() => {
        // An aborted read is superseded by the next one; nothing to render.
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [refreshKey])

  const placed = useMemo<GalleryItem[]>(() => {
    if (read?.kind !== 'ready') return []
    return read.result.items.filter((item) => item.embedding !== null)
  }, [read])

  const layout = useMemo<GalleryLayout>(() => {
    if (placed.length === 0) return { placements: [], width: 0, error: null }
    try {
      const items = placed.map((item) => ({ id: item.id, embedding: item.embedding ?? [] }))
      return { placements: assignGridSnap(items), width: gridWidth(items.length), error: null }
    } catch (error) {
      return { placements: [], width: 0, error: error instanceof GridSnapError ? error : null }
    }
  }, [placed])

  const refresh = useCallback(() => {
    setRefreshKey((key) => key + 1)
  }, [])
  const zoomOut = useCallback(() => {
    setZoom((value) => Math.max(MIN_ZOOM, value - ZOOM_STEP))
  }, [])
  const zoomIn = useCallback(() => {
    setZoom((value) => Math.min(MAX_ZOOM, value + ZOOM_STEP))
  }, [])

  const cellPx = Math.round(CELL_BASE_PX * zoom)
  const unplacedCount = read?.kind === 'ready' ? read.result.unplacedCount : 0
  const detail = hovered ?? opened

  let body: ReactNode
  if (read === null) {
    body = (
      <p role="status" className="text-sm text-muted-foreground">
        Loading gallery…
      </p>
    )
  } else if (read.kind === 'unavailable') {
    body = <BlockedState status="unavailable" reason="The gallery read is unavailable." />
  } else if (read.kind === 'denied') {
    body = <BlockedState status="blocked" reason="Access to the gallery was denied." />
  } else if (read.kind === 'pending') {
    body = <BlockedState status="blocked" reason="This read needs confirmation before it can answer." />
  } else if (read.kind === 'error') {
    body = <BlockedState status="unavailable" reason={`The gallery read failed (${read.code}).`} />
  } else if (read.result.items.length === 0) {
    body = <p className="text-sm text-muted-foreground">No items to show.</p>
  } else if (placed.length === 0) {
    body = (
      <p className="text-sm text-muted-foreground">
        None of the {read.result.items.length} items carry an embedding, so there is nothing to place.
      </p>
    )
  } else if (layout.error !== null) {
    body = <BlockedState status="blocked" reason={layout.error.message} />
  } else {
    body = (
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Zoom out"
            disabled={zoom <= MIN_ZOOM}
            onClick={zoomOut}
          >
            <ZoomOut aria-hidden="true" />
          </Button>
          <span className="text-sm text-muted-foreground" aria-live="polite">
            {Math.round(zoom * 100)}%
          </span>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Zoom in"
            disabled={zoom >= MAX_ZOOM}
            onClick={zoomIn}
          >
            <ZoomIn aria-hidden="true" />
          </Button>
          <Button type="button" variant="outline" aria-label="Refresh" onClick={refresh}>
            <RefreshCw aria-hidden="true" />
            Refresh
          </Button>
          <span className="text-sm text-muted-foreground">
            {placed.length} items placed
            {unplacedCount > 0 ? `, ${unplacedCount} without an embedding not on the grid` : ''}
          </span>
        </div>
        <div className="flex gap-4">
          <div
            data-testid="gallery-grid"
            className="overflow-auto"
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${layout.width}, ${cellPx}px)`,
              gap: '8px',
            }}
          >
            {layout.placements.map((placement) => {
              const item = placed.find((candidate) => candidate.id === placement.id)
              if (!item) return null
              const thumbnail = safeExternalUrl(item.thumbnail)
              return (
                <button
                  type="button"
                  key={placement.id}
                  aria-label={`Open ${item.label}`}
                  onMouseEnter={() => {
                    setHovered(item)
                  }}
                  onFocus={() => {
                    setHovered(item)
                  }}
                  onClick={() => {
                    setOpened(item)
                  }}
                  className="flex flex-col items-center justify-center gap-1 overflow-hidden rounded-md border bg-card p-1 text-center text-xs"
                  style={{ width: cellPx, height: cellPx }}
                >
                  {thumbnail === undefined ? (
                    <span aria-hidden="true" className="font-semibold">
                      {initials(item.label)}
                    </span>
                  ) : (
                    <img src={thumbnail} alt={`${item.label} thumbnail`} className="h-3/5 w-3/5 object-cover" />
                  )}
                  <span className="w-full truncate">{item.label}</span>
                </button>
              )
            })}
          </div>
          <aside aria-label="Item detail" className="w-64 shrink-0 rounded-md border bg-card p-3 text-sm">
            <h2 className="font-semibold">Item detail</h2>
            {detail === null ? (
              <p className="text-muted-foreground">Hover or focus a cell to see its item.</p>
            ) : (
              <dl className="mt-2 flex flex-col gap-1">
                <dt className="font-medium">{detail.label}</dt>
                <dd className="text-muted-foreground">Kind: {detail.kind}</dd>
                <dd className="text-muted-foreground">Embedding dimensions: {embeddingLabel(detail)}</dd>
                {detail.preview.length > 0 ? <dd className="break-words">{detail.preview}</dd> : null}
              </dl>
            )}
          </aside>
        </div>
        <Dialog
          open={opened !== null}
          onOpenChange={(open) => {
            if (!open) setOpened(null)
          }}
        >
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>{opened?.label ?? ''}</DialogTitle>
              <DialogDescription>Served values for this item; nothing here is editable.</DialogDescription>
            </DialogHeader>
            {opened === null ? null : (
              <dl className="flex flex-col gap-2 text-sm">
                <div>
                  <dt className="font-medium">Id</dt>
                  <dd className="break-all text-muted-foreground">{opened.id}</dd>
                </div>
                <div>
                  <dt className="font-medium">Kind</dt>
                  <dd className="text-muted-foreground">{opened.kind}</dd>
                </div>
                <div>
                  <dt className="font-medium">Embedding dimensions</dt>
                  <dd className="text-muted-foreground">{embeddingLabel(opened)}</dd>
                </div>
                {opened.preview.length > 0 ? (
                  <div>
                    <dt className="font-medium">Preview</dt>
                    <dd className="break-words text-muted-foreground">{opened.preview}</dd>
                  </div>
                ) : null}
              </dl>
            )}
          </DialogContent>
        </Dialog>
      </div>
    )
  }

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-4 p-6">
      <header>
        <h1 className="text-xl font-semibold">Embedding Gallery</h1>
        <p className="text-sm text-muted-foreground">
          Items laid out by their embeddings: similar items sit next to each other, one item per cell.
        </p>
      </header>
      {body}
    </main>
  )
}
