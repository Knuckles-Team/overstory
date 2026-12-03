export interface RouteRecord {
  id: string
  path: string
  visibility: string
  indexable: boolean
  canonicalPath?: string
  isolation?: string
}

export interface SpaRouteManifest {
  schema_version: number
  routes: string[]
  isolated_routes: string[]
}

export function readRouteRegistry(root: string): Promise<RouteRecord[]>
export function projectSpaRouteManifest(routes: RouteRecord[]): SpaRouteManifest
