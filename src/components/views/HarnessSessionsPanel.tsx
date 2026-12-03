/**
 * Unified harness sessions (OVERSTORY-APPS-R006.4). Shows discovery and
 * synchronization for every declared harness, searches the authorized index and
 * summarizes cost across sessions. Each source stays individually visible and a
 * missing cost reads `not available`, never zero. The browser keeps no index.
 */
import { useCallback, useEffect, useState, type SyntheticEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { StatusMessage } from '@/components/ui/status-message'
import { ArboraApiError } from '@/lib/arbora-api/invoke'
import { useIdentity } from '@/lib/auth'
import {
  readDiscovery,
  readHarnessManifest,
  readSessionCost,
  readSessionPage,
  type DiscoveryEntry,
  type HarnessManifestEntry,
  type SessionCost,
  type SessionCoverage,
  type SessionPage,
} from '@/lib/harness-sessions'

type Served<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: T }

/** One served read, aborted when the principal or the panel goes away. */
function useServed<T>(read: (signal: AbortSignal) => Promise<T>): Served<T> {
  const [state, setState] = useState<Served<T>>({ status: 'loading' })
  useEffect(() => {
    const controller = new AbortController()
    setState({ status: 'loading' })
    read(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setState({ status: 'ready', data })
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: 'error' })
      })
    return () => {
      controller.abort()
    }
  }, [read])
  return state
}

const readAllCost = (signal: AbortSignal) => readSessionCost({}, signal)

function HarnessRow({ entry, discovery }: { entry: HarnessManifestEntry; discovery: DiscoveryEntry | undefined }) {
  return (
    <li className="py-2 text-sm" data-testid="harness-row">
      <span className="font-medium">{entry.harnessId}</span>
      {` · server ${entry.server} · sync ${entry.syncState}`}
      {` · ${entry.records === null ? 'records not available' : `${entry.records} records`}`}
      {discovery
        ? ` · discovery ${discovery.state}${discovery.reason ? ` (${discovery.reason})` : ''}`
        : ' · discovery not available'}
      {discovery?.indexedRevision != null ? ` · index revision ${discovery.indexedRevision}` : ''}
    </li>
  )
}

function Coverage({ coverage, page }: { coverage: SessionCoverage | null; page: SessionPage }) {
  return (
    <p className="text-xs" data-testid="session-evidence">
      {coverage
        ? `Index revision ${coverage.indexRevision} · declared ${coverage.declared} · received ${coverage.received} · indexed ${coverage.indexed} · unavailable ${coverage.unavailable} · pending ${coverage.pending} · watermark ${coverage.watermark || 'none'}`
        : 'Coverage not available on this page'}
      {` · cursor ${page.nextCursor ?? 'none'}`}
      {` · window ${page.window.fromMs ?? 'open'} to ${page.window.toMs ?? 'open'}`}
      {page.partial ? ' · partial result' : ' · complete page'}
    </p>
  )
}

function CostSummary({ cost }: { cost: SessionCost }) {
  if (cost.status === 'unknown') {
    return <p data-testid="session-cost">{`Cost not available (${cost.reason})`}</p>
  }
  return (
    <p data-testid="session-cost">
      {cost.amountMinor === null
        ? 'Cost not available'
        : `Cost ${cost.amountMinor} ${cost.currency ?? 'unknown currency'} minor units`}
    </p>
  )
}

export default function HarnessSessionsPanel() {
  const { identity } = useIdentity()
  const tenant = identity.raw?.tenant ?? null
  const manifest = useServed(readHarnessManifest)
  const discovery = useServed(readDiscovery)
  const cost = useServed(readAllCost)
  const readFirst = useCallback((signal: AbortSignal) => readSessionPage({}, tenant, signal), [tenant])
  const first = useServed(readFirst)

  const [text, setText] = useState('')
  const [searched, setSearched] = useState<SessionPage | null>(null)
  const [searchError, setSearchError] = useState<string | null>(null)

  const run = (query: { text?: string; cursor?: string }) => {
    setSearchError(null)
    readSessionPage(query, tenant)
      .then((page) => {
        setSearched((previous) =>
          query.cursor && previous ? { ...page, sessions: [...previous.sessions, ...page.sessions] } : page,
        )
      })
      .catch((error: unknown) => {
        if (error instanceof ArboraApiError && error.code === 'STALE_CURSOR') {
          // The cursor did not advance: restart explicitly from the first page.
          setSearched(null)
          setSearchError('The page cursor expired. Search again to restart.')
          return
        }
        setSearchError('Search is not available')
      })
  }

  const submit = (event: SyntheticEvent) => {
    event.preventDefault()
    run({ text })
  }

  const shown = searched ?? (first.status === 'ready' ? first.data : null)
  const discoveryByHarness = new Map(
    (discovery.status === 'ready' ? discovery.data : []).map((entry) => [entry.harnessId, entry]),
  )

  return (
    <Card aria-labelledby="harness-sessions-title">
      <CardHeader>
        <CardTitle id="harness-sessions-title">Harness sessions</CardTitle>
        <CardDescription>Discovery, search and cost across every declared harness.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {manifest.status === 'loading' ? (
          <StatusMessage status="loading" label="Loading harnesses" />
        ) : manifest.status === 'error' ? (
          <StatusMessage status="empty" label="Harness manifest not available" />
        ) : manifest.data.length === 0 ? (
          <StatusMessage status="empty" label="No harnesses declared" />
        ) : (
          <ul className="divide-y divide-border/20" aria-label="Declared harnesses">
            {manifest.data.map((entry) => (
              <HarnessRow
                key={`${entry.server}/${entry.harnessId}`}
                entry={entry}
                discovery={discoveryByHarness.get(entry.harnessId)}
              />
            ))}
          </ul>
        )}
        {discovery.status === 'error' && <StatusMessage status="empty" label="Discovery progress not available" />}
        {cost.status === 'error' ? (
          <StatusMessage status="empty" label="Cost summary not available" />
        ) : (
          cost.status === 'ready' && <CostSummary cost={cost.data} />
        )}
        <form onSubmit={submit} className="flex gap-2" role="search">
          <label htmlFor="harness-session-search" className="sr-only">
            Search sessions
          </label>
          <Input
            id="harness-session-search"
            type="search"
            value={text}
            placeholder="Search sessions by harness or session id"
            onChange={(event) => {
              setText(event.target.value)
            }}
          />
          <Button type="submit" size="sm">
            Search
          </Button>
        </form>
        {searchError && <StatusMessage status="error" label={searchError} />}
        {first.status === 'error' && !searched && <StatusMessage status="empty" label="Sessions not available" />}
        {shown && (
          <>
            {shown.sessions.length === 0 ? (
              <StatusMessage status="empty" label="No sessions returned" />
            ) : (
              <ul className="divide-y divide-border/20" aria-label="Sessions">
                {shown.sessions.map((session) => (
                  <li
                    key={`${session.id.harnessId}/${session.id.sourceSessionId}`}
                    className="py-2 text-sm"
                    data-testid="harness-session"
                  >
                    {`${session.id.harnessId} · ${session.id.sourceSessionId} · ${session.status}${session.reason ? ` (${session.reason})` : ''}`}
                  </li>
                ))}
              </ul>
            )}
            <Coverage coverage={shown.coverage} page={shown} />
            {shown.nextCursor && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  run({ text, cursor: shown.nextCursor ?? undefined })
                }}
              >
                Load more
              </Button>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}
