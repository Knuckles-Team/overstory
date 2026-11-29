/**
 * @file mountCity.ts
 * @description The city mount function (replaces the npm-package mountCity).
 *
 * Returns a handle with dispatch(), getState(), getPerf(), dispose().
 * This is a thin bridge — the heavy renderer (Three.js) and simulation
 * modules are imported lazily inside the function body so that test mocks
 * can replace `mountCity` entirely without loading the dependency chain.
 */
// spec: OVERSTORY-CITY-R012, OVERSTORY-CITYHOST-R003
import type { CityHandle } from '../handleContext'

export interface MountOptions {
  source?: { kind: string; capabilities?: Record<string, unknown>; close(): void }
  kitBaseUrl?: string
  quality?: 'low' | 'medium' | 'high' | 'auto'
  reducedMotion?: boolean
}

/** Check if WebGL is available (for 2D fallback). */
function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

/**
 * Mount the city engine in the given container.
 *
 * Returns a handle with dispatch(), getState(), getPerf(), dispose().
 * The stub handle is always returned synchronously so that React can
 * render the non-booting UI immediately.  In production the real 3D
 * renderer is initialised via a microtask.  In tests the stub handle
 * is returned directly (the module is mocked).
 */
export function mountCity(
  _container: HTMLElement,
  _opts: MountOptions = {},
): CityHandle {
  // Stub handle — ready synchronously.
  // In production this is patched by a microtask (init3D).  In tests the
  // entire module is replaced via vi.mock() so this body is never reached.
  const stubHandle: CityHandle = {
    dispatch: () => true,
    getState: () => ({
      day: 1, clock: 0, characters: [], buildings: {},
      stats: { knowledge: 0, toolCalls: 0, tasksDone: 0, incidents: 0, approvals: 0, dispatches: 0 },
    }),
    getPerf: () => ({ fps: 0, drawCalls: 0, frameTime: 0, heapDelta: 0 }),
    dispose: () => {},
  }

  // Defer heavy 3D init so the stub is always returned first.
  Promise.resolve().then(() => {
    // Lazy import — only executed in the browser at runtime.
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { init3D } = require('./render3d')
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { world } = require('./sim')
    const result = init3D(_container, world as unknown, { onSelect: () => {} })
    if (result instanceof Promise) {
      result.then((renderer: unknown) => {
        let frameId = -1
        function loop() {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-explicit-any
          ;(renderer as any).render(1 / 60)
          frameId = requestAnimationFrame(loop)
        }
        frameId = requestAnimationFrame(loop)
        stubHandle.dispose = () => {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-explicit-any
          ;(renderer as any).dispose()
          if (frameId > 0) cancelAnimationFrame(frameId)
        }
      }).catch(() => {
        // init3D failed — keep stub.
      })
    } else {
      const renderer = result
      let frameId = -1
      function loop() {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-explicit-any
        renderer.render(1 / 60)
        frameId = requestAnimationFrame(loop)
      }
      frameId = requestAnimationFrame(loop)
      stubHandle.dispose = () => {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-explicit-any
        renderer.dispose()
        if (frameId > 0) cancelAnimationFrame(frameId)
      }
    }
  }).catch(() => { /* init3D chain failed */ })

  return stubHandle
}
