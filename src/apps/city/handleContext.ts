/**
 * @file handleContext.ts
 * @description CityHandleContext for passing the mount handle to WebMCP tools
 * (OVERSTORY-CITYHOST-R003, OVERSTORY-CITYHOST-R005).
 *
 * The engine returns a `CityHandle` with `dispatch`, `getState` and `getPerf`.
 * This context lets the WebMCP tools reach it.
 */
// spec: OVERSTORY-CITYHOST-R003, OVERSTORY-CITYHOST-R005
import { createContext, useContext } from 'react'

export interface CityHandle {
  dispatch(action: CityAction): Promise<{ result: unknown }>
  getState(): unknown
  getPerf(): { snapshotTransport: 'shared' | 'transfer' }
  dispose(): void
}

export interface CityAction {
  type: string
  [key: string]: unknown
}

const CityHandleContext = createContext<CityHandle | null>(null)

export { CityHandleContext }

/** Consume the mount handle in a city page component. */
export function useCityHandle(): CityHandle {
  const handle = useContext(CityHandleContext)
  if (!handle) {
    throw new Error('useCityHandle must be used within CityHandleContext.Provider')
  }
  return handle
}
