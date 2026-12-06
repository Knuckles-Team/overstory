/**
 * @file routes.ts
 * @description The Earth app's one page. `APP_ROUTES` is merged into the one
 * route registry (`src/lib/nav-registry.ts`), so this literal is the only
 * place the earth page is declared (OVERSTORY-EARTH-R001), beside the city
 * page's own declaration (OVERSTORY-CITYHOST-R001).
 */
// spec: OVERSTORY-EARTH-R001
import { lazy } from 'react'
import { Globe } from 'lucide-react'
import type { RouteDef } from '@/lib/nav-registry'

export const APP_ROUTES: readonly RouteDef[] = [
  {
    id: 'apps.earth',
    path: '/apps/earth',
    label: 'Earth',
    section: 'apps',
    blurb:
      'See the planet as the platform sees it: fixes, events, places and the layer census, served from the world model.',
    icon: Globe,
    minRole: 'user',
    capability: 'app:earth',
    mobile: 'adapted',
    actions: [],
    element: lazy(() => import('./components/EarthPage')),
  },
]
