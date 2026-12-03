/**
 * The owner-published live graph bounds, read once while the graph view is active (OVERSTORY-APPS-R030.8.5).
 * Until they arrive, and whenever they are refused or invalid, live mode is unavailable and the change
 * feed makes no request.
 */
import { useEffect, useState } from 'react'
import { readLiveLimits, readPublishedLimits, type LiveLimitsState } from '@/lib/graph-changes'

export function usePublishedLiveLimits(active: boolean): LiveLimitsState {
  const [limits, setLimits] = useState<LiveLimitsState>(() => readLiveLimits(undefined))
  useEffect(() => {
    if (!active) {
      setLimits(readLiveLimits(undefined))
      return
    }
    const abort = new AbortController()
    readPublishedLimits(abort.signal).then(
      (next) => {
        if (!abort.signal.aborted) setLimits(next)
      },
      () => undefined,
    )
    return () => {
      abort.abort()
    }
  }, [active])
  return limits
}
