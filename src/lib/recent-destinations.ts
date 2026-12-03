// spec: OVERSTORY-DESIGN-R003.1
/**
 * Recently opened workspace destinations, newest first, per owner.
 * Stores canonical in-app hrefs only; the palette shows one only while it is
 * still an admitted destination, so a stale or revoked entry never reappears.
 */
const KEY = 'overstory.recent-destinations'
export const RECENT_LIMIT = 8

type Store = Record<string, string[]>

function read(): Store {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? '{}')
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as Store) : {}
  } catch {
    return {}
  }
}

function isInAppHref(href: unknown): href is string {
  return typeof href === 'string' && href.startsWith('/') && !href.startsWith('//') && href.length <= 2048
}

export function readRecentDestinations(owner: string): string[] {
  const list = read()[owner]
  return Array.isArray(list) ? list.filter(isInAppHref).slice(0, RECENT_LIMIT) : []
}

export function recordRecentDestination(owner: string, href: string): void {
  if (!owner || !isInAppHref(href)) return
  const store = read()
  store[owner] = [href, ...readRecentDestinations(owner).filter((entry) => entry !== href)].slice(0, RECENT_LIMIT)
  try {
    window.localStorage.setItem(KEY, JSON.stringify(store))
  } catch {
    // Recents are a convenience; navigation never depends on storage.
  }
}
