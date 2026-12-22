/**
 * @file cesiumLoader.ts
 * @description The CesiumJS seam (OVERSTORY-EARTH-R003): the globe renderer
 * is the `cesium` npm package, bundled into overstory's own build and loaded
 * as a lazy chunk on the earth route. Its static kit (workers, assets,
 * widgets) is served by the overstory host from `/earth-kit/cesium/` — the
 * page loads nothing from a CDN. The imagery is Natural Earth II, a
 * public-domain raster that ships inside the CesiumJS kit, so the globe
 * needs no token and no third-party tile host. The page never sets a Cesium
 * ion token. Attribution and license provenance: `public/earth-kit/SOURCES.md`.
 */
// spec: OVERSTORY-EARTH-R003
import type * as Cesium from 'cesium'

/** Where the overstory host serves the CesiumJS kit (same origin). */
export const CESIUM_BASE_PATH = '/earth-kit/cesium/'

/** The Natural Earth II tile set, relative to the kit's base path. */
export const NATURAL_EARTH_PATH = 'Assets/Textures/NaturalEarthII'

/** The imagery's visible credit, shown by Cesium's attribution display. */
export const NATURAL_EARTH_CREDIT = 'Natural Earth II imagery (public domain), naturalearthdata.com'

/** The CesiumJS namespace the page uses. */
export type CesiumNamespace = typeof Cesium

/**
 * How the page makes its base layer. CesiumJS documents `ImageryProvider` as the interface every provider
 * implements, but its declarations make it an unrelated class, so the parameter names the provider class the
 * page really passes.
 */
interface BaseLayerFactory {
  fromProviderAsync: (provider: Promise<Cesium.TileMapServiceImageryProvider>) => Cesium.ImageryLayer
}

/** The viewer handle the page keeps. */
export type CesiumViewer = Cesium.Viewer

/** How the namespace is imported; injected by tests. */
export type CesiumImporter = () => Promise<CesiumNamespace>

const importBundled: CesiumImporter = () => import('cesium')

let pending: Promise<CesiumNamespace | null> | null = null

/**
 * Load the bundled CesiumJS chunk once: point Cesium at the same-origin kit,
 * import the namespace, or resolve `null` when the chunk cannot load — never
 * throw. A failed load is not cached, so a later visit tries again.
 */
export function loadCesium(importer: CesiumImporter = importBundled): Promise<CesiumNamespace | null> {
  if (pending) return pending
  ;(globalThis as { CESIUM_BASE_URL?: string }).CESIUM_BASE_URL = CESIUM_BASE_PATH
  pending = importer().then(
    (cesium) => cesium,
    () => {
      pending = null
      return null
    },
  )
  return pending
}

/**
 * Build the viewer inside `container`: the Natural Earth II base layer from
 * the same-origin kit, and no widget that reaches a network service (no
 * geocoder, no base-layer picker). Throws when the renderer cannot start
 * (for example, no WebGL); the page turns that into its unavailable state.
 */
export function mountGlobe(cesium: CesiumNamespace, container: HTMLElement): CesiumViewer {
  const imagery = cesium.TileMapServiceImageryProvider.fromUrl(cesium.buildModuleUrl(NATURAL_EARTH_PATH), {
    credit: NATURAL_EARTH_CREDIT,
  })
  const layers: BaseLayerFactory = cesium.ImageryLayer
  return new cesium.Viewer(container, {
    baseLayer: layers.fromProviderAsync(imagery),
    animation: false,
    baseLayerPicker: false,
    geocoder: false,
    homeButton: false,
    infoBox: false,
    navigationHelpButton: false,
    sceneModePicker: false,
    selectionIndicator: false,
    timeline: false,
  })
}
