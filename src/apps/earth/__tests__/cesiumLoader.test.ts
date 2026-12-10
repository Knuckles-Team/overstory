/**
 * @file cesiumLoader.test.ts
 * @description The Cesium seam (OVERSTORY-EARTH-R003): the renderer is the
 * bundled npm package pointed at the same-origin kit, the globe's imagery is
 * the public-domain Natural Earth II set from that kit, no ion token is ever
 * set, and a chunk that cannot load resolves `null` — never throws.
 */
// spec: OVERSTORY-EARTH-R003
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { CesiumNamespace } from '../cesiumLoader'

afterEach(() => {
  vi.resetModules()
  delete (globalThis as { CESIUM_BASE_URL?: string }).CESIUM_BASE_URL
})

/** A namespace double that records what the page asks of Cesium. */
function recordingCesium() {
  const calls: { viewer?: { container: unknown; options: Record<string, unknown> }; url?: string; credit?: unknown } =
    {}
  const ion = { defaultAccessToken: 'library-default' }
  const cesium = {
    Ion: ion,
    buildModuleUrl: (path: string) => `${(globalThis as { CESIUM_BASE_URL?: string }).CESIUM_BASE_URL}${path}`,
    TileMapServiceImageryProvider: {
      fromUrl: (url: string, options: { credit: unknown }) => {
        calls.url = url
        calls.credit = options.credit
        return Promise.resolve({ tms: url })
      },
    },
    ImageryLayer: { fromProviderAsync: (provider: unknown) => ({ layer: provider }) },
    Viewer: function Viewer(container: unknown, options: Record<string, unknown>) {
      calls.viewer = { container, options }
    },
  }
  return { cesium: cesium as unknown as CesiumNamespace, calls, ion }
}

describe('the cesium loader (R003)', () => {
  it('the_globe_is_bundled_keyless_and_same_origin', async () => {
    const loader = await import('../cesiumLoader')
    // The kit is served by the overstory host; nothing names a CDN or a tile host.
    expect(loader.CESIUM_BASE_PATH).toBe('/earth-kit/cesium/')
    expect(loader.NATURAL_EARTH_CREDIT).toContain('Natural Earth')

    // A loaded chunk resolves the namespace once, with the base URL set first.
    const { cesium, calls, ion } = recordingCesium()
    const importer = vi.fn(() => Promise.resolve(cesium))
    await expect(loader.loadCesium(importer)).resolves.toBe(cesium)
    await expect(loader.loadCesium(importer)).resolves.toBe(cesium)
    expect(importer).toHaveBeenCalledTimes(1)
    expect((globalThis as { CESIUM_BASE_URL?: string }).CESIUM_BASE_URL).toBe('/earth-kit/cesium/')

    // The viewer is built inside the container the page passes, over the
    // Natural Earth II tiles from the same-origin kit, with no network widget.
    const container = { nodeName: 'DIV' } as unknown as HTMLElement
    loader.mountGlobe(cesium, container)
    expect(calls.viewer?.container).toBe(container)
    expect(calls.url).toBe('/earth-kit/cesium/Assets/Textures/NaturalEarthII')
    expect(calls.credit).toBe(loader.NATURAL_EARTH_CREDIT)
    expect(calls.viewer?.options).toMatchObject({ geocoder: false, baseLayerPicker: false })
    expect(calls.viewer?.options.baseLayer).toBeDefined()
    // The page never sets an ion token.
    expect(ion.defaultAccessToken).toBe('library-default')
  })

  it('the_loader_is_honest_when_the_chunk_cannot_load', async () => {
    const loader = await import('../cesiumLoader')
    const failing = vi.fn(() => Promise.reject(new Error('chunk failed')))
    await expect(loader.loadCesium(failing)).resolves.toBeNull()
    // A failed load is not cached: the next visit tries again.
    const { cesium } = recordingCesium()
    await expect(loader.loadCesium(() => Promise.resolve(cesium))).resolves.toBe(cesium)
    expect(failing).toHaveBeenCalledTimes(1)
  })
})
