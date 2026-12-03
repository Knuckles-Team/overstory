/**
 * @file CityPage.tsx
 * @description The Arbora City page (OVERSTORY-CITYHOST-R003, R001.1). The
 * page mounts the engine of `@knuckles-team/arbora-city` with one call and
 * disposes it in the effect cleanup; the engine owns its own DOM, frame loop
 * and source. `dispose` also closes the source, so the page never calls
 * `close`. The explicit local sandbox mounts the labelled demo source; every
 * other build mounts the Arbora source over the host gateway transport.
 */
// spec: OVERSTORY-CITYHOST-R003, OVERSTORY-CITYHOST-R001.1
import { useEffect, useRef, useState } from 'react'
import { mountCity, type CityHandle } from '@knuckles-team/arbora-city/engine'
import { createArboraSource, createDemoSource, type CitySource } from '@knuckles-team/arbora-city/source'
import '@knuckles-team/arbora-city/engine/city.css'
import { isCitySandbox } from '@/lib/city-sandbox'
import { CityHandleContext } from '../handleContext'
import { createGatewayTransport } from '../transport'
import { CityWebMcp } from './CityWebMcp'

/** Where the host serves the asset kit the engine verifies. */
export const CITY_KIT_BASE_URL = '/city-kit/'

/** The one source choice: the labelled demo in the sandbox, Arbora otherwise. */
export function citySourceFor(sandbox: boolean, fetchImpl: typeof fetch = fetch): CitySource {
  return sandbox ? createDemoSource() : createArboraSource(createGatewayTransport(fetchImpl))
}

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export default function CityPage() {
  const containerRef = useRef<HTMLDivElement>(null)
  const [handle, setHandle] = useState<CityHandle | null>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return undefined
    const mounted = mountCity(container, {
      source: citySourceFor(isCitySandbox()),
      kitBaseUrl: CITY_KIT_BASE_URL,
      quality: 'auto',
      reducedMotion: prefersReducedMotion(),
    })
    setHandle(mounted)
    return () => {
      setHandle(null)
      mounted.dispose()
    }
  }, [])

  return (
    <CityHandleContext.Provider value={handle}>
      <div ref={containerRef} className="city-mount" data-testid="city-mount" />
      <CityWebMcp />
    </CityHandleContext.Provider>
  )
}
