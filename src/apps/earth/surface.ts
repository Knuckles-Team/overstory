/**
 * @file surface.ts
 * @description The Earth {@link AppSurface} (OVERSTORY-EARTH-R001): the
 * surface declares the WebMCP page binding that carries the earth tools and
 * the typed client module; it ships no Atlas renderers. The surface exists
 * so the shell can place the app, beside the city surface.
 */
// spec: OVERSTORY-EARTH-R001
import { Globe } from 'lucide-react'
import { appCapability, type AppSurface } from '@/lib/apps/contract'
import { APP_ROUTES } from './routes'

export const earthSurface: AppSurface = {
  id: 'earth',
  label: 'Earth',
  blurb:
    'The planet through the served world queries: fixes, events, places and the census on a globe.',
  icon: Globe,
  routes: APP_ROUTES,
  capability: appCapability('earth'),
  webmcpPageIds: ['apps.earth'],
  atlasRenderers: [],
  client: 'src/apps/earth/transport.ts',
}
