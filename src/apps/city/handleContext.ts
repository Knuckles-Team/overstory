/**
 * @file handleContext.ts
 * @description The mounted engine handle, shared from the city page to the
 * WebMCP tools (OVERSTORY-CITYHOST-R003). It is null until the engine mounts
 * and again after the page disposes it.
 */
// spec: OVERSTORY-CITYHOST-R003
import { createContext } from 'react'
import type { CityHandle } from '@knuckles-team/arbora-city/engine'

export const CityHandleContext = createContext<CityHandle | null>(null)
