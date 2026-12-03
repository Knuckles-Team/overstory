// spec: OVERSTORY-DESIGN-R006.2
/**
 * Saved views are named deep links: a name plus the in-app path and query.
 * No record content is stored, so a saved view is exactly as shareable as its URL.
 */
const KEY = 'overstory.saved-views'
export const SAVED_VIEW_LIMIT = 20
export const SAVED_VIEW_NAME_LIMIT = 80

export interface SavedView {
  id: string
  name: string
  href: string
}

type Store = Record<string, SavedView[]>

function read(): Store {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? '{}')
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as Store) : {}
  } catch {
    return {}
  }
}

function write(store: Store) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(store))
  } catch {
    // Saved views stay usable for this session through the returned list.
  }
}

/** Keep only the path and query of a same-origin workspace location. */
export function viewHref(location: string): string | null {
  if (!location.startsWith('/') || location.startsWith('//')) return null
  const url = new URL(location, 'https://workspace.invalid')
  if (!url.pathname.startsWith('/workspace/')) return null
  return url.pathname + url.search
}

function isSavedView(value: unknown): value is SavedView {
  if (!value || typeof value !== 'object') return false
  const view = value as Record<string, unknown>
  return (
    typeof view.id === 'string' &&
    typeof view.name === 'string' &&
    typeof view.href === 'string' &&
    viewHref(view.href) === view.href
  )
}

export function listSavedViews(owner: string): SavedView[] {
  const list = read()[owner]
  return Array.isArray(list) ? list.filter(isSavedView).slice(0, SAVED_VIEW_LIMIT) : []
}

/** Save or rename the view for this location. Returns the updated list. */
export function saveView(owner: string, name: string, location: string): SavedView[] {
  const href = viewHref(location)
  const label = name.trim().slice(0, SAVED_VIEW_NAME_LIMIT)
  if (!owner || !href || !label) return listSavedViews(owner)
  const others = listSavedViews(owner).filter((view) => view.href !== href && view.name !== label)
  const views = [{ id: crypto.randomUUID(), name: label, href }, ...others].slice(0, SAVED_VIEW_LIMIT)
  write({ ...read(), [owner]: views })
  return views
}

export function removeSavedView(owner: string, id: string): SavedView[] {
  const views = listSavedViews(owner).filter((view) => view.id !== id)
  write({ ...read(), [owner]: views })
  return views
}
