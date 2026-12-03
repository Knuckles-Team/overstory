/**
 * Per-principal dashboard layout, kept through the Arbora preference
 * operations (OVERSTORY-APPS-R005.2). A refused or absent operation reads as
 * `unavailable`; the layout is never invented from another source.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { readPreferences, savePreferences, type PreferenceRecord } from '@/lib/arbora-api/preferences'

/** The key inside the preference record that holds the dashboard layout. */
export const DASHBOARD_LAYOUT_KEY = 'dashboardLayout'

export const savedLayoutSchema = z.object({
  columns: z.number().int().min(1).max(12),
  cardSize: z.enum(['small', 'medium', 'large']),
  theme: z.string().min(1).max(32),
  refreshInterval: z.number().int().min(1).max(3600),
  collapsed: z.record(z.string(), z.boolean()),
})
export type SavedLayout = z.infer<typeof savedLayoutSchema>

export type LayoutPreferenceState =
  { status: 'loading' } | { status: 'unavailable' } | { status: 'ready'; layout: SavedLayout | null }

/** Read the layout out of a preference record; a malformed entry counts as unsaved. */
export function layoutFromRecord(record: PreferenceRecord): SavedLayout | null {
  const parsed = savedLayoutSchema.safeParse(record.value[DASHBOARD_LAYOUT_KEY])
  return parsed.success ? parsed.data : null
}

/** Merge the layout into the record, keeping every other preference as saved. */
export function mergeLayout(record: PreferenceRecord, layout: SavedLayout): Record<string, unknown> {
  return { ...record.value, [DASHBOARD_LAYOUT_KEY]: layout }
}

export function useDashboardLayoutPreference(userKey: string): {
  state: LayoutPreferenceState
  save: (layout: SavedLayout) => void
  saveFailed: boolean
} {
  const queryClient = useQueryClient()
  const queryKey = useMemo(() => ['preferences', userKey], [userKey])
  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) => readPreferences(signal),
    retry: false,
    staleTime: 60_000,
  })
  const [saveFailed, setSaveFailed] = useState(false)
  useEffect(() => {
    setSaveFailed(false)
  }, [userKey])

  const save = useCallback(
    (layout: SavedLayout) => {
      const current = queryClient.getQueryData<PreferenceRecord>(queryKey)
      if (!current) return
      void savePreferences(mergeLayout(current, layout), current.version)
        .then((swapped) => {
          setSaveFailed(!swapped)
          return queryClient.invalidateQueries({ queryKey })
        })
        .catch(() => {
          setSaveFailed(true)
        })
    },
    [queryClient, queryKey],
  )

  let state: LayoutPreferenceState
  if (query.isError) state = { status: 'unavailable' }
  else if (query.data === undefined) state = { status: 'loading' }
  else state = { status: 'ready', layout: layoutFromRecord(query.data) }
  return { state, save, saveFailed }
}
