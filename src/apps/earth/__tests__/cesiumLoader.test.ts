/**
 * @file cesiumLoader.test.ts
 * @description The Cesium seam (OVERSTORY-EARTH-R003): the bundle URLs pin
 * the version, the imagery plan is ion with a token and Esri-then-OSM
 * without, and a load that cannot complete resolves `null` — never throws.
 */
// spec: OVERSTORY-EARTH-R003
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  CESIUM_SCRIPT_URL,
  CESIUM_STYLE_URL,
  CESIUM_VERSION,
  browserIonToken,
  imageryProviders,
  type CesiumNamespace,
} from '../cesiumLoader'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
})

describe('the cesium loader (R003)', () => {
  it('the_loader_is_keyless_by_default_and_honest_when_unavailable', async () => {
    // The URLs pin the version on the CDN.
    expect(CESIUM_VERSION).toMatch(/^\d+\.\d+\.\d+$/)
    expect(CESIUM_SCRIPT_URL).toBe(`https://cdn.jsdelivr.net/npm/cesium@${CESIUM_VERSION}/Build/Cesium/Cesium.js`)
    expect(CESIUM_STYLE_URL).toContain(CESIUM_VERSION)
    // Keyless by default: Esri first, OpenStreetMap second, no ion.
    const keyless = imageryProviders(null)
    expect(keyless).toHaveLength(2)
    expect(keyless[0]).toMatchObject({ ion: false })
    expect(keyless[0].url).toContain('arcgisonline.com')
    expect(keyless[1]).toMatchObject({ ion: false })
    expect(keyless[1].url).toContain('openstreetmap.org')
    // Every keyless provider carries a visible credit (Esri imagery terms;
    // OSM tile usage policy) so Cesium's attribution display can show it.
    expect(keyless[0].attribution).toContain('Esri')
    expect(keyless[1].attribution).toContain('OpenStreetMap contributors')
    // With a browser-side token: the ion provider, no URL, ion's own credit.
    const withToken = imageryProviders('ion-token')
    expect(withToken).toHaveLength(1)
    expect(withToken[0]).toMatchObject({ ion: true, url: null, attribution: null })
    // The token reads browser-side only; unset is null.
    expect(browserIonToken()).toBeNull()
    // A failed load resolves null, never throws.
    vi.resetModules()
    vi.stubGlobal('document', {
      head: {
        appendChild(node: { onerror?: () => void }) {
          queueMicrotask(() => node.onerror?.())
        },
      },
      createElement: () => ({}),
    })
    const failed = await import('../cesiumLoader')
    await expect(failed.loadCesium()).resolves.toBeNull()
    // A load that completes resolves the namespace the bundle published.
    vi.resetModules()
    const fake = { Ion: { defaultAccessToken: undefined } } as unknown as CesiumNamespace
    vi.stubGlobal('document', {
      head: {
        appendChild(node: { onload?: () => void }) {
          queueMicrotask(() => {
            vi.stubGlobal('Cesium', fake)
            node.onload?.()
          })
        },
      },
      createElement: () => ({}),
    })
    const loaded = await import('../cesiumLoader')
    await expect(loaded.loadCesium()).resolves.toBe(fake)
  })
})
