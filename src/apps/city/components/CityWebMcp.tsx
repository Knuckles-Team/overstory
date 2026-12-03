/**
 * @file CityWebMcp.tsx
 * @description Registers the city's WebMCP tools while an engine handle is
 * mounted (OVERSTORY-CITYHOST-R005, constitution R-IV). The set is built from
 * the handle in `CityHandleContext` and retires with the page.
 */
// spec: OVERSTORY-CITYHOST-R005
import { useContext, useMemo } from 'react'
import { useWebMcpToolSet } from '@/lib/webmcp/provider'
import { CityHandleContext } from '../handleContext'
import { buildCityTools } from '../webmcp'

export function CityWebMcp(): null {
  const handle = useContext(CityHandleContext)
  const tools = useMemo(() => (handle ? buildCityTools(handle) : []), [handle])
  useWebMcpToolSet(tools)
  return null
}
