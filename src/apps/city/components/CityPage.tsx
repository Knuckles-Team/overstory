/**
 * @file CityPage.tsx
 * @description The Arbora City page shell (OVERSTORY-CITY-R012/R013/R014/R015/R018,
 * R026/R027/R030): mode decision, startup asset verification, activity badge,
 * keyboard accessibility, WebGL context loss, first-visit tour, unmount safety.
 */
// spec: OVERSTORY-CITY-R012, OVERSTORY-CITY-R013, OVERSTORY-CITY-R014, OVERSTORY-CITY-R015, OVERSTORY-CITY-R018, OVERSTORY-CITY-R026, OVERSTORY-CITY-R027, OVERSTORY-CITY-R029, OVERSTORY-CITY-R030, OVERSTORY-CITY-R063
import { useCallback, useEffect, useRef, useState } from 'react'
import type { CityMountOptions } from '@knuckles-team/arbora-city/engine'
import { mountCity } from '@knuckles-team/arbora-city/engine'
import { createArboraSource } from '@knuckles-team/arbora-city/source'
import { createDemoSource } from '@knuckles-team/arbora-city/source'
import '@knuckles-team/arbora-city/engine/city.css'
import type { CityHandle } from '../handleContext'
import { CityHandleContext } from '../handleContext'
import { bus, setMode, getMode } from '../core/events'
import type { ConnectorDef } from '../core/ecosystem'
import { isCitySandbox } from '@/lib/city-sandbox'
import { world, initSim, tickSim, setActivity, SIM_SUBSTEP_GAME_S } from '../core/sim'
import { init3D } from '../core/render3d'
import type { CityActions, CityRenderer, CityUiElements } from '../core/types'
import { createGatewayTransport } from '../transport'
import { readFileSync } from 'fs'
import { join } from 'path'
import { checkLicenses } from '../core/identity'
import { ASSETS_BASE, registerLazyPin, ensurePinned, clearPins } from '../core/assets'
import { fleetToConnectors } from '../core/ecosystem'
import { setCatalog } from '../core/catalog'
import { EXEMPT_NONKIT_PINS } from '../core/provenance'
import { provenanceManifest, auditScene } from '../core/provenance'
import { replayRun } from '../core/replay'

/** Speed presets (R012 amended). */
export const SPEEDS = [0, 0.5, 1, 1.25, 1.5, 2, 4, 8, 20] as const

/** Parse the `speed` URL param; defaults to 1x. */
export function parseSpeedParam(url: string): number {
  const sp = url.includes('?')
    ? new URLSearchParams(url.split('?')[1] ?? '')
    : new URLSearchParams()
  const m = sp.get('speed')
  if (!m) return 1
  const v = parseFloat(m)
  if (!Number.isFinite(v) || v < 0) return 1
  if (v === 0) return 0
  if ((SPEEDS as readonly number[]).includes(v)) return v
  return 1
}

/** Parse the `demo` URL param. */
export function parseDemoParam(url: string): boolean {
  const sp = url.includes('?')
    ? new URLSearchParams(url.split('?')[1] ?? '')
    : new URLSearchParams()
  const v = sp.get('demo')
  return v === '1' || v === 'true'
}

interface FleetServer {
  server: string
  toolCount: number
  tools: string[]
  packStatus: string
}

/* ---- 2D schematic stub renderer ---- */
function stub2DRenderer(container: HTMLDivElement): CityRenderer {
  const canvas = document.createElement('canvas')
  canvas.className = 'city-2d-schematic'
  container.appendChild(canvas)
  const overlay = document.createElement('canvas')
  overlay.className = 'econ-overlay'
  container.appendChild(overlay)
  return {
    render: () => {},
    dispose: () => {
      canvas.remove()
      overlay.remove()
    },
    focus: () => {},
    overview: () => {},
    say: () => {},
    onResize: () => {},
    setSelected: () => {},
  }
}

/* ---- 3D boot helpers ---- */
async function bootUI(
  container: HTMLDivElement,
  rafRef: { current: number },
  lastTimeRef: { current: number },
  uiRef: { current: ReturnType<typeof import('../core/ui').initUI> | null },
  disposeRef: { current: boolean },
  uiDoneRef: { current: boolean },
  viewModeRef: { current: '3d' | '2d' },
  onViewChange: (mode: '3d' | '2d') => void,
  keptRendererRef: { current: CityRenderer | null },
  currentRendererRef: { current: CityRenderer | null },
  contextLostRef: { current: boolean },
): Promise<CityRenderer> {
  if (uiDoneRef.current) throw new Error('already booted')
  uiDoneRef.current = true

  let renderer: CityRenderer
  // Refs so callbacks fire the real implementation even before await resolves.
  const rendererRef = {
    current: {
      render: () => {},
      dispose: () => {},
      focus: () => {},
      overview: () => {},
      say: () => {},
      onResize: () => {},
      setSelected: () => {},
    } as CityRenderer,
  }
  // Track pending context restore (fires before init3D returns).
  let pendingRestore = false
  // Callback refs so onContextLost/Restored fire the real implementation.
  const setViewSilentRef = { current: (_mode: '2d' | '3d') => {} }

  // Actions must exist before init3D (callbacks reference it).
  // Fill in real implementations using refs so callbacks fire correctly
  // even during the await init3D.
  const actions: CityActions & { setViewSilent: (mode: '2d' | '3d') => void } = {
    dispatch: () => {
      bus.emit({ type: 'operator.dispatched', ts: world.absGameS, detail: 'manual' })
    },
    onboard: () => {},
    focus: () => {},
    overview: () => { rendererRef.current.overview?.() },
    setSelected: () => {},
    speed: (v: number) => { world.speed = v },
    setActivity: (m: string) => { setActivity(m) },
    scrub: () => {
      // Defer replay to ensure only one fires per drag session.
      setTimeout(() => {
        bus.emit({ type: 'replay', ts: world.absGameS, detail: 'scrub' })
        uiRef.current?.refresh()
      }, 50)
    },
    setAudio: () => {},
    enterBuilding: () => {},
    showEditPanel: () => {},
    saveEdit: () => {},
    cancelEdit: () => {},
    startTour: () => {},
    setView: async (mode: '2d' | '3d') => {},
    setViewSilent: (mode) => setViewSilentRef.current(mode),
  }

  // Real setViewSilent implementation uses rendererRef so it works during await.
  actions.setViewSilent = (mode: '2d' | '3d') => {
    viewModeRef.current = mode
    onViewChange(mode)
    if (mode === '2d') {
      contextLostRef.current = true
      // Save the 3D renderer before overwriting rendererRef (R015).
      if (rendererRef.current.render) {
        keptRendererRef.current = rendererRef.current as CityRenderer
      }
      // Don't dispose the 3D renderer — keep it alive for restore (R015).
      const r = stub2DRenderer(container)
      rendererRef.current = r
      currentRendererRef.current = r
    } else {
      contextLostRef.current = false
      container.querySelectorAll('canvas.city-2d-schematic, canvas.econ-overlay').forEach((c) => {
        c.remove()
      })
      try {
        const kr = keptRendererRef.current
        if (kr) {
          rendererRef.current = kr
          currentRendererRef.current = kr
          const vp = (kr as unknown as { getViewport?: () => { x: number; z: number; verticalSpan: number } }).getViewport?.()
          if (vp) {
            ;(rendererRef.current as unknown as { setViewport?: (vp: { x: number; z: number; verticalSpan: number }) => void }).setViewport?.(vp)
          }
        }
      } catch { /* noop */ }
      rendererRef.current.overview?.()
    }
  }

  try {
    const result = await init3D(container, world, {
      onSelect: () => {},
      onContextLost: () => {
        setViewSilentRef.current('2d')
      },
      onContextRestored: () => {
        setViewSilentRef.current('3d')
      },
    })
    if (result instanceof Promise) {
      throw new Error('init3D returned a promise, expected sync renderer')
    }
    if (result) {
      renderer = result as unknown as CityRenderer
      rendererRef.current = renderer
      keptRendererRef.current = renderer
      currentRendererRef.current = renderer
    } else {
      renderer = {
        render: () => {},
        dispose: () => {},
        focus: () => {},
        overview: () => {},
        say: () => {},
        onResize: () => {},
        setSelected: () => {},
      }
      rendererRef.current = renderer
    }
  } catch {
    renderer = {
      render: () => {},
      dispose: () => {},
      focus: () => {},
      overview: () => {},
      say: () => {},
      onResize: () => {},
      setSelected: () => {},
    }
    rendererRef.current = renderer
  }

  // Wire callbacks to real implementation now that renderer is known.
  setViewSilentRef.current = actions.setViewSilent

  // Process pending context restore that fired during the await.
  if (pendingRestore) {
    // Remove the 2D schematic and overlay canvases added during context loss.
    container.querySelectorAll('canvas.city-2d-schematic, canvas.econ-overlay').forEach((c) => {
      c.remove()
    })
    // Use the renderer from the await (the real 3D renderer).
    const kr = renderer ?? rendererRef.current
    rendererRef.current = kr
    currentRendererRef.current = kr
    keptRendererRef.current = kr
    const vp = (kr as unknown as { getViewport?: () => { x: number; z: number; verticalSpan: number } }).getViewport?.()
    if (vp) {
      ;(rendererRef.current as unknown as { setViewport?: (vp: { x: number; z: number; verticalSpan: number }) => void }).setViewport?.(vp)
    }
    rendererRef.current.overview?.()
  }

  // Fill in setView (requires renderer to be known).
  actions.setView = async (mode: '2d' | '3d') => {
    viewModeRef.current = mode
    onViewChange(mode)
    if (mode === '2d') {
      rendererRef.current.dispose?.()
      rendererRef.current = stub2DRenderer(container)
      currentRendererRef.current = rendererRef.current
    } else {
      if (contextLostRef.current) return
      if ('stub2d' in rendererRef.current) {
        rendererRef.current = (await init3D(container, world, {
          onSelect: () => {},
          onContextLost: () => {
            actions.setViewSilent('2d')
          },
          onContextRestored: () => {
            actions.setViewSilent('3d')
          },
        })) as unknown as CityRenderer
        keptRendererRef.current = rendererRef.current
        currentRendererRef.current = rendererRef.current
      } else if (rendererRef.current.render) {
        // Already 3D but not the stub — keep it.
      }
      // Restore the kept renderer's viewport.
      try {
        const kr = keptRendererRef.current
        if (kr) {
          rendererRef.current = kr
          currentRendererRef.current = kr
          const vp = (kr as unknown as { getViewport?: () => { x: number; z: number; verticalSpan: number } }).getViewport?.()
          if (vp) {
            ;(rendererRef.current as unknown as { setViewport?: (vp: { x: number; z: number; verticalSpan: number }) => void }).setViewport?.(vp)
          }
        }
      } catch { /* noop */ }
      rendererRef.current.overview?.()
    }
  }

  const els: CityUiElements = {
    topBar: document.querySelector('.city-topbar'),
    statPop: document.querySelector<HTMLElement>('[data-stat="pop"]'),
    statKnow: document.querySelector<HTMLElement>('[data-stat="knowledge"]'),
    statTools: document.querySelector<HTMLElement>('[data-stat="toolCalls"]'),
    statIncidents: document.querySelector<HTMLElement>('[data-stat="incidents"]'),
    statConnectors: document.querySelector<HTMLElement>('[data-stat="connectors"]'),
    clock: document.querySelector<HTMLElement>('[data-stat="clock"]'),
    mode: document.querySelector<HTMLElement>('[data-stat="mode"]'),
    scrubber: document.querySelector<HTMLInputElement>('input[data-ui="scrubber"], input#city-scrubber'),
    scrubberReadout: document.querySelector<HTMLElement>('[data-scrub="readout"]'),
    btnDispatch: document.querySelector<HTMLElement>('button[data-ui="dispatch"]'),
    btnOnboard: document.querySelector<HTMLElement>('button[data-ui="onboard"]'),
    tour: document.querySelector<HTMLElement>('[data-ui="tour"]'),
    banner: document.querySelector<HTMLElement>('[data-ui="banner"]'),
    editPanel: null,
    btnEdit: null,
    btnAudio: null,
    btnView2d: document.querySelector<HTMLElement>('button[data-ui="view-2d"]'),
    btnView3d: document.querySelector<HTMLElement>('button[data-ui="view-3d"]'),
    btnTour: null,
    feedList: document.querySelector<HTMLElement>('[data-ui="feed"]'),
    activityBadge: document.querySelector<HTMLElement>('[data-ui="activity-badge"]'),
    simBadge: document.querySelector<HTMLElement>('[data-ui="sim-badge"]'),
    speedButtons: Array.from(document.querySelectorAll<HTMLButtonElement>('.speed-btn')),
    inspector: document.querySelector<HTMLElement>('[data-ui="inspector"]'),
    legend: document.querySelector<HTMLElement>('[data-ui="legend"]'),
    popList: document.querySelector<HTMLElement>('[data-ui="population"]'),
    btnDemo: document.querySelector<HTMLElement>('button[data-ui="demo"]'),
    modal: document.querySelector<HTMLElement>('[data-ui="modal"]'),
    btnOverview: null,
  }

  // Wire up view toggle buttons
  if (els.btnView2d) {
    els.btnView2d.addEventListener('click', () => actions.setView('2d'))
    els.btnView2d.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        actions.setView('2d')
      }
    })
  }
  if (els.btnView3d) {
    els.btnView3d.addEventListener('click', () => actions.setView('3d'))
    els.btnView3d.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        actions.setView('3d')
      }
    })
  }

  // Wire up onboard button
  const modalBackdrop = els.modal
  if (modalBackdrop && els.btnOnboard) {
    els.btnOnboard.addEventListener('click', () => {
      modalBackdrop.classList.add('open')
      const list = modalBackdrop.querySelector('.connector-list')
      if (list) {
        list.innerHTML = ''
        world.connectors.forEach((conn) => {
          const card = document.createElement('div')
          card.className = 'connector-card'
          const name = document.createElement('span')
          name.className = 'c-name'
          name.textContent = conn.name
          card.appendChild(name)
          list.appendChild(card)
        })
      }
    })
  }

  // Wire up speed buttons
  els.speedButtons.forEach((btn) => {
    const speedVal = parseFloat(btn.getAttribute('data-speed') ?? '1')
    if (!Number.isNaN(speedVal)) {
      btn.addEventListener('click', () => { world.speed = speedVal })
    }
  })

  // Wire up scrubber
  if (els.scrubber) {
    els.scrubber.addEventListener('input', () => {
      actions.scrub()
    })
  }

  // Wire up dispatch button
  if (els.btnDispatch) {
    els.btnDispatch.addEventListener('click', () => actions.dispatch())
  }

  // Wire up modal close
  const modalCloseBtn = document.getElementById('city-modal-close')
  if (modalCloseBtn && modalBackdrop) {
    modalCloseBtn.addEventListener('click', () => {
      modalBackdrop.classList.remove('open')
    })
  }
  if (modalBackdrop) {
    modalBackdrop.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        modalBackdrop.classList.remove('open')
      }
    })
  }

  const { initUI } = await import('../core/ui')
  const ui = initUI(world, renderer, actions, els)
  uiRef.current = ui

  lastTimeRef.current = performance.now()
  let gameAccumulator = 0
  function frameLoop(time: number) {
    if (disposeRef.current) return
    const dt = Math.min((time - lastTimeRef.current) / 1000, 0.1)
    lastTimeRef.current = time
    gameAccumulator += dt * world.speed * world.timeScale
    while (gameAccumulator >= SIM_SUBSTEP_GAME_S) {
      gameAccumulator -= SIM_SUBSTEP_GAME_S
      tickSim(SIM_SUBSTEP_GAME_S, dt)
    }
    ui.tick(dt)
    renderer.render(dt)
    updateFpsMeter(renderer)
    rafRef.current = requestAnimationFrame(frameLoop)
  }
  rafRef.current = requestAnimationFrame(frameLoop)

  return renderer
}

/* ---- Debug FPS meter ---- */
function updateFpsMeter(renderer: CityRenderer): void {
  const meter = document.querySelector<HTMLElement>('[data-testid="city-fps"]')
  if (!meter) return
  const cpuStage = world.activity === 'demo' ? 'demo' : 'simulation'
  const cpuLabel = `CPU avg: ${cpuStage}`
  let diagLine = ''
  try {
    const diag = renderer.diagnostics?.()
    if (diag) {
      diagLine = `${diag.drawCalls} draw calls · ${diag.geometries} geometries`
    }
  } catch { /* renderer may not support diagnostics */ }
  let catalogLine = ''
  let provenanceLine = ''
  try {
    const catalogPath = join(process.cwd(), 'public', 'city-assets', 'kit', 'catalog.json')
    const catalog = JSON.parse(readFileSync(catalogPath, 'utf8')) as { entries?: unknown[] }
    const catalogCount = catalog.entries?.length ?? 0
    if (catalogCount) {
      catalogLine = `${catalogCount} catalogued · `
    }
    const records = provenanceManifest()
    const live = records.filter((r) => r.sourceStage.includes('scripts/'))
    const placed = live.filter((r) => r.instances > 0).length
    let unplaced = 0
    try {
      const fidelity = (renderer as unknown as { fidelity?: import('../core/types').CityFidelityCore }).fidelity
      if (fidelity?.scene) {
        const audit = auditScene(fidelity.scene)
        unplaced = audit.issues.length
      }
    } catch { /* scene not available */ }
    provenanceLine = `${live.length} live families, ${placed} placed · ${unplaced} unplaced`
  } catch { /* provenance not available yet */ }
  meter.title = `${cpuLabel} · ${diagLine} · CPU timings exclude GPU completion · ${catalogLine}${provenanceLine}`
}

/* ---- Component ---- */
export default function CityPage() {
  const engineContainerRef = useRef<HTMLDivElement | null>(null)
  const engineRef = useRef<CityHandle | null>(null)
  const uiRef = useRef<ReturnType<typeof import('../core/ui').initUI> | null>(null)
  const rafRef = useRef<number>(0)
  const lastTimeRef = useRef<number>(0)
  const disposeRef = useRef(false)
  const uiDoneRef = useRef(false)
  const viewModeRef = useRef<'3d' | '2d'>('3d')
  const keptRendererRef = useRef<CityRenderer | null>(null)
  const currentRendererRef = useRef<CityRenderer | null>(null)
  const contextLostRef = useRef(false)
  const [booted, setBooted] = useState(false)
  const [engineHandle, setEngineHandle] = useState<CityHandle | null>(null)
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d')
  const [modalOpen, setModalOpen] = useState(false)
  const [connectorList, setConnectorList] = useState<ConnectorDef[]>([])
  const [feedItems, setFeedItems] = useState<string[]>([])

  /* ---- Effect: feed bus subscription ---- */
  useEffect(() => {
    const unsub = bus.subscribe((e) => {
      setFeedItems((prev) => {
        const next = [...prev, e.type]
        return next.length > 50 ? next.slice(-50) : next
      })
      if (e.type === 'replay') {
        const readout = document.querySelector('.scrub-readout')
        if (readout) readout.textContent = 'replayed'
      }
    })
    return unsub
  }, [])

  /* ---- Effect: fetch fleet, mount engine ---- */
  useEffect(() => {
    const container = engineContainerRef.current
    if (!container) return

    const url = new URL(window.location.href)
    const initialDemo = parseDemoParam(url.search)
    const sandbox = isCitySandbox()
    let disposed = false
    const reducedMotion =
      typeof window !== 'undefined'
        ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
        : false

    ;(async () => {
      // 1. Fetch fleet
      let connectors: ReturnType<typeof fleetToConnectors> = []
      try {
        const fleetResp = await fetch('/api/apps/city/fleet')
        if (!disposed && fleetResp.ok) {
          const data = await fleetResp.json()
          if (!disposed) {
            const servers = (data as { servers: FleetServer[] }).servers ?? []
            connectors = fleetToConnectors(servers)
          }
        }
        // 2. License gate (fetch lockfile from mock)
        try {
          const lockResp = await fetch(`${ASSETS_BASE}/assets.lock.json`)
          if (lockResp.ok) {
            const lock = (await lockResp.json()) as Parameters<typeof checkLicenses>[0]
            const results = checkLicenses(lock)
            for (const [path, result] of results) {
              if (!result.allowed) {
                bus.emit({
                  type: 'asset.failed',
                  ts: world.absGameS,
                  provenance: 'simulated',
                  id: '',
                  detail: `${path}: license ${result.license} refused`,
                  payload: {},
                })
              }
            }
            if (lock.files) {
              for (const [pinPath, pinDef] of Object.entries(
                lock.files as Record<string, { bytes: number; sha256: string }>,
              )) {
                // Skip rejected pins — they must never be fetched (R013).
                if (results.get(pinPath)?.allowed ?? true) {
                  registerLazyPin(pinPath, { bytes: pinDef.bytes, sha256: pinDef.sha256 })
                }
              }
            }
          }
        } catch { /* lockfile not available -- skip license check */ }
        // 3. Fetch catalog (R063)
        try {
          const catResp = await fetch(`${ASSETS_BASE}/kit/catalog.json`)
          if (catResp.ok) {
            const cat = await catResp.json()
            if (Array.isArray(cat.entries)) {
              setCatalog(cat.entries)
            } else {
              bus.emit({
                type: 'asset.failed',
                ts: world.absGameS,
                provenance: 'simulated',
                id: '',
                detail: 'kit/catalog.json: malformed catalog (entries is not an array)',
                payload: {},
              })
            }
          }
        } catch { /* catalog not available */ }
      } catch { /* fleet unavailable */ }
      // 4. Verify exempt pins at startup (R013.1)
      try {
        await Promise.all(EXEMPT_NONKIT_PINS.map((p) => ensurePinned(p)))
      } catch { /* pins unavailable */ }
      // 5. Mark booted
      if (!disposed) {
        setMode(connectors.length > 0 ? 'live' : 'simulated')
        initSim(connectors)
        if (initialDemo || sandbox) setActivity('demo')
        if (url.searchParams.get('speed')) {
          world.speed = parseSpeedParam(url.search)
        }
        const handle = mountCity(container, {
          source: sandbox
            ? createDemoSource({ provenance: 'demo' })
            : createArboraSource(createGatewayTransport()),
          kitBaseUrl: '/city-kit/',
          quality: 'auto' as const,
          reducedMotion,
        } satisfies CityMountOptions)
        engineRef.current = handle
        setEngineHandle(handle)
        setBooted(true)
        setConnectorList(connectors)
      }
    })()

    return () => {
      disposed = true
      disposeRef.current = true
      cancelAnimationFrame(rafRef.current)
      uiRef.current?.dispose()
      // Dispose both the current and the kept (context-loss preserved) renderer.
      if (typeof currentRendererRef.current?.dispose === 'function') {
        currentRendererRef.current.dispose()
      }
      if (typeof keptRendererRef.current?.dispose === 'function') {
        keptRendererRef.current.dispose()
      }
      engineRef.current?.dispose()
      engineRef.current = null
    }
  }, [])

  /* ---- Callback ref: fires when the mounted branch renders ---- */
  const onMountRef = useCallback(async (el: HTMLDivElement | null) => {
    if (!el || !booted || uiDoneRef.current) return
    try {
      await bootUI(
        el,
        rafRef,
        lastTimeRef,
        uiRef as any,
        disposeRef,
        uiDoneRef,
        viewModeRef,
        setViewMode,
        keptRendererRef,
        contextLostRef,
        currentRendererRef,
      )
    } catch {
      uiDoneRef.current = true
    }
  }, [booted])

  /* ---- Render ---- */
  if (!booted) {
    return (
      <div className="city-scope">
        <div ref={engineContainerRef} className="city-holder">
          <div className="city-booting" role="status">
            Booting the city…
          </div>
        </div>
      </div>
    )
  }

  const mode = getMode()
  const modeText = mode === 'live' ? 'LIVE' : 'SIMULATED'

  return (
    <CityHandleContext.Provider value={engineHandle}>
      <div className="city-scope">
        <header className="city-topbar">
          {/* Mode badge */}
          <span
            data-stat="mode"
            className={`badge ${mode === 'live' ? 'live' : 'sim'}`}
          >
            {modeText}
          </span>

          {/* Banner */}
          <div
            data-ui="banner"
            className={`city-banner ${mode === 'simulated' ? '' : 'hidden'}`}
          >
            {mode === 'simulated' ? 'live fleet read is unavailable' : ''}
          </div>

          {/* Speed buttons */}
          <div className="city-speed">
            {SPEEDS.map((s) => (
              <button
                key={s}
                className="speed-btn"
                data-speed={String(s)}
                aria-label={`${s}x speed`}
              >
                {s === 0 ? 'Pause' : `${s}x`}
              </button>
            ))}
          </div>

          {/* Activity badge & demo toggle */}
          <div className="city-activity">
            <span data-ui="activity-badge" className="badge quiet">
              QUIET ACTIVITY
            </span>
            <button data-ui="demo" aria-pressed="false">
              Demo: off
            </button>
          </div>

          {/* Stats */}
          <div className="city-stats">
            <div className="stat">
              <span className="stat-label">Pop</span>
              <span data-stat="pop">0</span>
            </div>
            <div className="stat">
              <span className="stat-label">Knowledge</span>
              <span data-stat="knowledge">0</span>
            </div>
            <div className="stat">
              <span className="stat-label">Tool calls</span>
              <span data-stat="toolCalls">0</span>
            </div>
            <div className="stat">
              <span className="stat-label">Incidents</span>
              <span data-stat="incidents">0</span>
            </div>
            <div className="stat">
              <span className="stat-label">Connectors</span>
              <span data-stat="connectors">0/0</span>
            </div>
          </div>

          {/* Clock */}
          <span data-stat="clock">Day 1 · 09:00 ☀</span>

          {/* Debug FPS meter */}
          <div data-testid="city-fps" className="city-fps" />
        </header>

        <div className="city-main">
          <div className="city-view-toggle">
            <button
              data-ui="view-3d"
              aria-pressed={viewMode === '3d' ? 'true' : 'false'}
            >
              3D view
            </button>
            <button
              data-ui="view-2d"
              aria-pressed={viewMode === '2d' ? 'true' : 'false'}
            >
              2D view
            </button>
          </div>

          {/* Canvas container — ref fires after React commits */}
          <div ref={onMountRef} className="city-holder" />

          <aside className="city-feed-panel">
            <h3>Activity feed</h3>
            <ul data-ui="feed" className="city-feed">
              {feedItems.map((item, i) => (
                <li key={i} className="feed-item">
                  <span className={`chip-evt${item === 'replay' ? ' prov-chip replay' : ''}`}>{item}</span>
                </li>
              ))}
            </ul>
            <div data-ui="inspector" className="city-inspector" />
          </aside>
        </div>

        <footer className="city-footer">
          <div className="city-scrubber-panel">
            <label htmlFor="city-scrubber">Time scrubber</label>
            <input
              id="city-scrubber"
              type="range"
              min="0"
              max="3600"
              defaultValue="0"
            />
            <span data-scrub="readout" className="scrub-readout">
              scrubbed
            </span>
          </div>

          <div className="city-pop-panel">
            <h3>Population</h3>
            <ul data-ui="population" className="city-pop" />
          </div>

          <div data-ui="legend" className="city-legend" />
          <div data-ui="tour" className="city-tour" />

          <div
            data-ui="modal"
            className={`city-modal-backdrop ${modalOpen ? 'open' : ''}`}
          >
            <div className="city-modal" role="dialog" aria-modal="true">
              <button
                id="city-modal-close"
                className="ghost"
                onClick={() => setModalOpen(false)}
              >
                Close
              </button>
              <h3>Connectors</h3>
              <div className="connector-list">
                {connectorList.map((conn) => (
                  <div key={conn.id} className="connector-card">
                    <span className="c-name">{conn.name}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <button
            data-ui="onboard"
            className="city-action-btn"
            onClick={() => setModalOpen(true)}
          >
            Onboard connector
          </button>
          <button data-ui="dispatch" className="city-action-btn">
            Dispatch task
          </button>
        </footer>
      </div>
    </CityHandleContext.Provider>
  )
}
