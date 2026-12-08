/**
 * @file EarthPage.tsx
 * @description The earth page (OVERSTORY-EARTH-R004): one served read at a
 * time — the globe and the list are two views of one envelope, so every
 * marker traces to a served item. A refused read shows the served reason;
 * an empty answer says the platform reports no facts; an unavailable
 * renderer says so by name. The page holds no generators.
 */
// spec: OVERSTORY-EARTH-R004
import { useCallback, useEffect, useRef, useState } from 'react'
import { Globe } from 'lucide-react'
import {
  browserIonToken,
  imageryProviders,
  loadCesium,
  type CesiumNamespace,
  type CesiumViewer,
} from '../cesiumLoader'
import {
  fetchBbox,
  fetchLayers,
  fetchNearby,
  fetchResolve,
  fetchTrack,
  fetchTimeline,
  type EarthEnvelope,
  type EarthReply,
} from '../transport'

type Mode = 'nearby' | 'track' | 'timeline' | 'layers' | 'resolve' | 'bbox'

const MODES: readonly Mode[] = ['nearby', 'track', 'timeline', 'layers', 'resolve', 'bbox']

const DEFAULT_PARAMS: Record<Mode, Record<string, string>> = {
  nearby: { latitude: '52.52', longitude: '13.405', radius_km: '50' },
  track: { asset: 'D-ABCD' },
  timeline: {
    start: '2024-12-06T00:00:00Z',
    end: '2024-12-07T00:00:00Z',
  },
  layers: {},
  resolve: { entity: '' },
  bbox: { west: '13', south: '52', east: '14', north: '53' },
}

/** Numeric params for the served family; the family validates the rest. */
function numericParams(values: Record<string, string>): Record<string, unknown> {
  const params: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(values)) {
    if (value.trim() === '') continue
    const numeric = Number(value)
    params[key] = Number.isFinite(numeric) ? numeric : value
  }
  return params
}

function itemsOf(envelope: EarthEnvelope): { id: string; class: string; label: string; when: string | null }[] {
  if ('items' in envelope) {
    return envelope.items.map((item) => ({
      id: item.id,
      class: item.class,
      label: item.name ?? item.id,
      when: item.observedAt ?? null,
    }))
  }
  if ('fixes' in envelope) {
    return envelope.fixes.map((item) => ({
      id: item.id,
      class: item.class,
      label: item.name ?? item.id,
      when: item.observedAt ?? null,
    }))
  }
  return []
}

export default function EarthPage() {
  const [mode, setMode] = useState<Mode>('nearby')
  const [values, setValues] = useState<Record<string, string>>(DEFAULT_PARAMS.nearby)
  const [reply, setReply] = useState<EarthReply<EarthEnvelope> | null>(null)
  const [running, setRunning] = useState(false)
  const [globeUnavailable, setGlobeUnavailable] = useState(false)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const viewerRef = useRef<CesiumViewer | null>(null)

  useEffect(() => {
    let disposed = false
    void loadCesium().then((cesium: CesiumNamespace | null) => {
      if (disposed) return
      if (!cesium || !containerRef.current) {
        setGlobeUnavailable(true)
        return
      }
      const token = browserIonToken()
      if (token) cesium.Ion.defaultAccessToken = token
      const viewer = new cesium.Viewer({
        animation: false,
        baseLayerPicker: false,
        geocoder: false,
        homeButton: false,
        sceneModePicker: false,
        selectionIndicator: false,
        timeline: false,
      })
      viewerRef.current = viewer
      const plans = imageryProviders(token)
      try {
        // The default viewer carries an ion base layer; keyless hosts drop it.
        if (!token) viewer.imageryLayers.remove(viewer.imageryLayers.get(0))
        const plan = plans[0]
        if (!plan.ion && plan.url) {
          viewer.imageryLayers.addImageryProvider(
            new cesium.UrlTemplateImageryProvider({
              url: plan.url,
              // Visible attribution: Cesium renders this in its credit
              // display (OSM tile usage policy / Esri imagery terms).
              credit: plan.attribution ?? undefined,
            }),
          )
        }
      } catch {
        // Imagery is decoration: the markers and the list carry the truth.
      }
    })
    return () => {
      disposed = true
      viewerRef.current?.destroy(false)
      viewerRef.current = null
    }
  }, [])

  const run = useCallback(async () => {
    setRunning(true)
    try {
      const params = numericParams(values)
      const next =
        mode === 'nearby'
          ? await fetchNearby(params)
          : mode === 'track'
            ? await fetchTrack(params)
            : mode === 'timeline'
              ? await fetchTimeline(params)
              : mode === 'layers'
                ? await fetchLayers()
                : mode === 'resolve'
                  ? await fetchResolve(params)
                  : await fetchBbox(params)
      setReply(next)
      const viewer = viewerRef.current
      if (next.kind === 'ready' && viewer) {
        const cesium = await loadCesium()
        if (cesium && viewerRef.current) {
          viewerRef.current.entities.removeAll()
          const plotted =
            'items' in next.envelope ? next.envelope.items : 'fixes' in next.envelope ? next.envelope.fixes : []
          try {
            for (const item of plotted) {
              if (item.geoLatitude == null || item.geoLongitude == null) continue
              viewerRef.current.entities.add({
                position: cesium.Cartesian3.fromDegrees(item.geoLongitude, item.geoLatitude),
                point: { pixelSize: 6, color: cesium.Color.YELLOW },
                label: {
                  text: item.name ?? item.id,
                  font: '12px monospace',
                  fillColor: cesium.Color.fromCssColorString('#ffffff'),
                  pixelOffset: { x: 0, y: -14 },
                },
              })
            }
          } catch {
            // Plotting is decoration: the served list below carries the truth.
          }
        }
      }
    } finally {
      setRunning(false)
    }
  }, [mode, values])

  const switchMode = (next: Mode) => {
    setMode(next)
    setValues(DEFAULT_PARAMS[next])
    setReply(null)
  }

  const census = reply?.kind === 'ready' && 'layers' in reply.envelope ? reply.envelope : null
  const items = reply?.kind === 'ready' ? itemsOf(reply.envelope) : []
  const empty = reply?.kind === 'ready' && !census && items.length === 0

  return (
    <div className="flex h-full flex-col gap-4 p-4" data-testid="earth-page">
      <header className="flex items-center gap-2">
        <Globe className="h-5 w-5" aria-hidden />
        <h1 className="text-lg font-semibold">Earth</h1>
        <span className="text-sm text-muted-foreground">
          The planet as the platform sees it — served by arbora&apos;s world queries.
        </span>
      </header>

      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-sm">
          Query
          <select
            className="rounded border p-1"
            value={mode}
            onChange={(event) => {
              switchMode(event.target.value as Mode)
            }}
          >
            {MODES.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
        {Object.entries(values).map(([key, value]) => (
          <label key={key} className="flex flex-col gap-1 text-sm">
            {key}
            <input
              className="rounded border p-1"
              value={value}
              onChange={(event) => {
                setValues((current) => ({ ...current, [key]: event.target.value }))
              }}
            />
          </label>
        ))}
        <button
          type="button"
          className="rounded border px-3 py-1 text-sm"
          onClick={() => {
            void run()
          }}
          disabled={running}
        >
          {running ? 'Reading…' : 'Run'}
        </button>
      </div>

      {globeUnavailable && (
        <p className="text-sm text-muted-foreground" role="status">
          The globe renderer is unavailable (the Cesium bundle could not load). Any served list data below is complete.
        </p>
      )}
      <div ref={containerRef} className="h-[26rem] w-full rounded border" aria-label="Globe" />

      {reply?.kind === 'refused' && (
        <p className="text-sm" role="status">
          Refused ({reply.code}): {reply.reason}
        </p>
      )}
      {reply?.kind === 'forbidden' && <p className="text-sm">{reply.message}</p>}
      {reply?.kind === 'unavailable' && <p className="text-sm">{reply.message}</p>}
      {reply?.kind === 'error' && <p className="text-sm">{reply.message}</p>}
      {empty && (
        <p className="text-sm text-muted-foreground" role="status">
          The platform reports no facts for this query.
        </p>
      )}

      {census && (
        <table className="w-full text-sm" aria-label="Layer census">
          <thead>
            <tr>
              <th className="text-left">Class</th>
              <th className="text-right">Count</th>
              <th className="text-left">Estimate kinds</th>
            </tr>
          </thead>
          <tbody>
            {census.layers.map((layer) => (
              <tr key={layer.class}>
                <td>{layer.class}</td>
                <td className="text-right">{layer.count}</td>
                <td>
                  {Object.entries(layer.estimate_kinds)
                    .filter(([, count]) => count > 0)
                    .map(([kind, count]) => `${kind}: ${count}`)
                    .join(', ') || '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {items.length > 0 && (
        <table className="w-full text-sm" aria-label="Served facts">
          <thead>
            <tr>
              <th className="text-left">Id</th>
              <th className="text-left">Class</th>
              <th className="text-left">Name</th>
              <th className="text-left">Observed</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td className="font-mono text-xs">{item.id}</td>
                <td>{item.class}</td>
                <td>{item.label}</td>
                <td>{item.when ?? 'untimed'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
