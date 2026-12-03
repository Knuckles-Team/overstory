import type { FeedState } from '@/lib/graph-changes'

/**
 * What the live change feed is doing and what it measured: the snapshot revision, the held cursor and the
 * commit-to-visible latency against the owner limit. A feed that is not live says why, and never reads as quiet.
 */
export function LiveFeedStatus({ feed }: { feed: FeedState }) {
  if (feed.phase === 'unavailable')
    return <p>Live updates unavailable: {feed.reason}. Use Refresh to read the current sample.</p>
  if (feed.phase === 'revoked') return <p role="alert">Live updates stopped. Access to the graph was withdrawn.</p>
  if (feed.phase === 'resnapshot') return <p role="status">Live updates are re-reading a snapshot ({feed.reason}).</p>
  if (feed.phase !== 'live') return null
  const e = feed.evidence
  return (
    <p role="status" data-testid="live-evidence" className="text-sm">
      {`Live updates on · snapshot revision ${String(e.snapshotRevision)}, incarnation ${String(e.snapshotIncarnation)} · cursor ${feed.cursor} · applied ${String(e.applied)} · slowest commit to visible ${String(e.maxCommitToVisibleMs)} ms · over limit ${String(e.exceededLimit)}`}
    </p>
  )
}
