/**
 * @file cesiumLoader.ts
 * @description The CesiumJS seam (OVERSTORY-EARTH-R003): the globe renderer
 * loads client-side from a version-pinned CDN bundle, so the npm lockfile
 * stays untouched by this change. Imagery is keyless by default — the Esri
 * World Imagery and OpenStreetMap template providers — and the Cesium ion
 * token is optional, read browser-side only (`VITE_CESIUM_ION_TOKEN`), never
 * committed and never requested from a server. A bundle that cannot load
 * resolves `null`: the page says the renderer is unavailable by name.
 * Attribution and license provenance for the CDN bundle and the tile
 * services: `public/earth-kit/SOURCES.md`.
 */
// spec: OVERSTORY-EARTH-R003

/** The pinned Cesium version; the only place the CDN URL is derived. */
export const CESIUM_VERSION = '1.132.0'

/** The bundle's base URL: Cesium reads it for its workers and assets. */
export const CESIUM_BASE_URL = `https://cdn.jsdelivr.net/npm/cesium@${CESIUM_VERSION}/Build/Cesium/`

/** The bundle script URL. */
export const CESIUM_SCRIPT_URL = `${CESIUM_BASE_URL}Cesium.js`

/** The viewer stylesheet URL. */
export const CESIUM_STYLE_URL = `${CESIUM_BASE_URL}Widgets/widgets.css`

/** One imagery provider in the page's plan. */
export interface ImageryPlan {
  readonly label: string
  /** `null` for the ion-hosted provider. */
  readonly url: string | null
  readonly ion: boolean
  /**
   * The provider's credit, shown by Cesium's attribution display. OSM's tile
   * usage policy requires visible attribution; Esri's terms require the
   * imagery-source credit. `null` only for ion, whose layers carry their own
   * attribution.
   */
  readonly attribution: string | null
}

/**
 * The imagery plan: with an ion token, the ion world imagery; without one,
 * the keyless Esri and OpenStreetMap template providers, in that order.
 */
export function imageryProviders(ionToken: string | null | undefined): readonly ImageryPlan[] {
  if (ionToken) {
    return [{ label: 'Cesium World Imagery', url: null, ion: true, attribution: null }]
  }
  return [
    {
      label: 'Esri World Imagery (keyless)',
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      ion: false,
      attribution: 'Imagery © Esri — Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community',
    },
    {
      label: 'OpenStreetMap (keyless)',
      url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      ion: false,
      attribution: '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>',
    },
  ]
}

/** The browser-side ion token, `null` when unset. Never a server read. */
export function browserIonToken(): string | null {
  const env = import.meta.env as unknown as Record<string, string | undefined>
  const token = env.VITE_CESIUM_ION_TOKEN
  return typeof token === 'string' && token.trim().length > 0 ? token : null
}

/** The minimal Cesium surface the page uses; the full namespace is opaque. */
export interface CesiumViewer {
  imageryLayers: {
    get(index: number): unknown
    remove(layer: unknown): unknown
    addImageryProvider(provider: unknown): unknown
  }
  entities: {
    removeAll(): unknown
    add(options: Record<string, unknown>): unknown
  }
  camera: { flyTo(options: Record<string, unknown>): unknown }
  destroy: (shouldDestroyResources?: boolean) => unknown
}

export interface CesiumNamespace {
  Viewer: new (options: Record<string, unknown>) => CesiumViewer
  Ion: { defaultAccessToken: string | undefined }
  UrlTemplateImageryProvider: new (options: Record<string, unknown>) => unknown
  Cartesian3: { fromDegrees(lon: number, lat: number, height?: number): unknown }
  Color: { YELLOW: unknown; fromCssColorString(css: string): unknown }
}

let pending: Promise<CesiumNamespace | null> | null = null

/**
 * Load the Cesium bundle once: inject the pinned script, resolve the
 * namespace, or resolve `null` on failure — never throw, never retry.
 */
export function loadCesium(): Promise<CesiumNamespace | null> {
  if (pending) return pending
  pending = new Promise<CesiumNamespace | null>((resolve) => {
    const scope = globalThis as unknown as {
      Cesium?: CesiumNamespace
      document?: Document
      CESIUM_BASE_URL?: string
    }
    if (scope.Cesium) {
      resolve(scope.Cesium)
      return
    }
    if (!scope.document) {
      pending = null
      resolve(null)
      return
    }
    scope.CESIUM_BASE_URL = CESIUM_BASE_URL
    const script = scope.document.createElement('script')
    script.src = CESIUM_SCRIPT_URL
    script.async = true
    script.onload = () => {
      resolve(scope.Cesium ?? null)
    }
    script.onerror = () => {
      pending = null
      resolve(null)
    }
    const style = scope.document.createElement('link')
    style.rel = 'stylesheet'
    style.href = CESIUM_STYLE_URL
    scope.document.head.appendChild(style)
    scope.document.head.appendChild(script)
  })
  return pending
}
