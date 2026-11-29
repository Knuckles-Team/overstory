/**
 * @file CityWebMcp.tsx
 * @description Registers the city's WebMCP tools while the city page is
 * mounted (OVERSTORY-CITYHOST-R005), bound to the engine handle.
 * The set retires with the page: no tool survives the city route.
 */
// spec: OVERSTORY-CITYHOST-R005
import { useMemo } from 'react'
import { useWebMcpToolSet } from '@/lib/webmcp/provider'
import { useCityHandle } from '../handleContext'
import { buildCityTools } from '../webmcp'

export function CityWebMcp(): null {
  const handle = useCityHandle()
  const tools = useMemo(() => buildCityTools(handle), [handle])
  useWebMcpToolSet(tools)
  return null
}
