/**
 * @file CityPage.tsx
 * @description The Arbora City page (OVERSTORY-CITYHOST-R003).
 *
 * The React shell mounts the engine via `mountCity` from `@knuckles-team/arbora-city/engine`,
 * passing an Arbora source whose transport posts to `POST /api/apps/city/invoke`.
 * The effect cleanup calls `handle.dispose()` then `source.close()`, each once.
 * A remount builds a new source and handle.
 *
 * In sandbox mode (R001.1), mounts `createDemoSource()` with provenance `demo`.
 */
// spec: OVERSTORY-CITYHOST-R003, OVERSTORY-CITYHOST-R001.1
import { useEffect, useRef, useState } from 'react'
import { isCitySandbox } from '@/lib/city-sandbox'
import { CityHandleContext, type CityHandle } from '../handleContext'
import { CityWebMcp } from './CityWebMcp'
import { createGatewayTransport } from '../transport'
import '../city.css'

// Package imports — loaded only in the city route chunk.
import { mountCity } from '@knuckles-team/arbora-city/engine'
import type { CityMountOptions } from '@knuckles-team/arbora-city/engine'
import { createArboraSource } from '@knuckles-team/arbora-city/source'
import { createDemoSource } from '@knuckles-team/arbora-city/source'
import '@knuckles-team/arbora-city/engine/city.css'

interface CityHandleState {
  handle: CityHandle
  dispose: () => void
}

export default function CityPage() {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const handleStateRef = useRef<CityHandleState | null>(null)
  const [mounted, setMounted] = useState(false)
  const [handle, setHandle] = useState<CityHandle | null>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const sandbox = isCitySandbox()
    let disposed = false
    const reducedMotion =
      typeof window !== 'undefined'
        ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
        : false

    // Build the source: demo in sandbox mode, Arbora otherwise.
    const source = sandbox
      ? createDemoSource({ provenance: 'demo' })
      : createArboraSource(createGatewayTransport())

    // Mount the engine.
    const handle = mountCity(container, {
      source,
      kitBaseUrl: '/city-kit/',
      quality: 'auto',
      reducedMotion,
    } satisfies CityMountOptions)

    handleStateRef.current = { handle, dispose: () => {} }
    setHandle(handle)
    setMounted(true)

    return () => {
      disposed = true
      handle.dispose()
      source.close()
      handleStateRef.current = null
    }
  }, [])

  if (!handle || !containerRef.current) {
    return (
      <div className="city-scope">
        <div className="city-holder">
          <div className="city-booting" role="status">
            Booting the city…
          </div>
        </div>
      </div>
    )
  }

  return (
    <CityHandleContext.Provider value={handle}>
      <div className="city-scope">
        <CityWebMcp />
        <div ref={containerRef} className="city-holder" />
      </div>
    </CityHandleContext.Provider>
  )
}
