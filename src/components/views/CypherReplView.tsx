/**
 * @file CypherReplView.tsx
 * @description Minimal UQL query REPL.
 *
 * Provides a Textarea-based editor for UQL queries, an execution button
 * that runs the Arbora query.uql operation, a JSON results table with
 * expandable rows, and a history sidebar that keeps the last 10 runs in
 * memory (and mirrors them to localStorage so refreshes persist).
 */

import { useEffect, useState } from 'react'
import { ChevronDown, ChevronRight, History, Loader2, Play, Terminal, Trash2 } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { ScrollArea } from '@/components/ui/scroll-area'
import { StatusMessage } from '@/components/ui/status-message'
import { toast } from 'sonner'
import { runUql } from '@/lib/arbora-api/uql'
import { isCypher, rewriteCypher } from '@/lib/atlas/adapters/property-graph-query'
import { CypherNote } from './CypherNote'

const DEFAULT_QUERY = 'MATCH () |> LIMIT 10 |> RETURN name, node_type'
const HISTORY_KEY = 'cypher-repl-history'
const HISTORY_LIMIT = 10
interface HistoryEntry {
  query: string
  timestamp: number
  durationMs: number
  rowCount: number
  error?: string
}

interface CypherResultRowProps {
  row: Record<string, unknown>
  index: number
}

function loadHistory(): HistoryEntry[] {
  try {
    const stored = window.localStorage.getItem(HISTORY_KEY)
    if (!stored) return []
    const parsed = JSON.parse(stored) as HistoryEntry[]
    return Array.isArray(parsed) ? parsed.slice(0, HISTORY_LIMIT) : []
  } catch {
    return []
  }
}

function saveHistory(entries: HistoryEntry[]): void {
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(entries.slice(0, HISTORY_LIMIT)))
  } catch {
    // localStorage can fail (quota, private mode); history remains in-memory.
  }
}

function CypherResultRow({ row, index }: CypherResultRowProps) {
  const [expanded, setExpanded] = useState(false)
  const keys = Object.keys(row)
  const preview = keys
    .slice(0, 3)
    .map((k) => {
      const v = row[k]
      const formatted = typeof v === 'string' ? v : v === null ? 'null' : JSON.stringify(v)
      const truncated = formatted.length > 48 ? `${formatted.slice(0, 48)}…` : formatted
      return `${k}: ${truncated}`
    })
    .join(' · ')

  return (
    <div className="rounded border">
      <button
        type="button"
        onClick={() => {
          setExpanded(!expanded)
        }}
        className="w-full flex items-center justify-between p-2 text-left text-sm hover:bg-muted/50"
      >
        <span className="flex items-center gap-2 min-w-0">
          {expanded ? <ChevronDown className="size-3 shrink-0" /> : <ChevronRight className="size-3 shrink-0" />}
          <span className="font-mono text-xs text-muted-foreground shrink-0">#{index + 1}</span>
          <span className="truncate font-mono text-xs">{preview || '(empty row)'}</span>
        </span>
        <Badge variant="outline" className="shrink-0">
          {keys.length} cols
        </Badge>
      </button>
      {expanded && (
        <pre className={'border-t bg-muted/30 p-2 text-xs overflow-x-auto ' + 'whitespace-pre-wrap break-words'}>
          {JSON.stringify(row, null, 2)}
        </pre>
      )}
    </div>
  )
}

export default function CypherReplView() {
  const [query, setQuery] = useState(DEFAULT_QUERY)
  const [results, setResults] = useState<Record<string, unknown>[]>([])
  const [loading, setLoading] = useState(false)
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [lastError, setLastError] = useState<string | null>(null)

  useEffect(() => {
    setHistory(loadHistory())
  }, [])

  const runQuery = async () => {
    const trimmed = query.trim()
    if (!trimmed) {
      toast.warning('Enter a UQL query to run.')
      return
    }

    if (isCypher(trimmed)) return

    const started = Date.now()
    setLoading(true)
    setLastError(null)
    try {
      const rows = await runUql(trimmed)
      setResults(rows)
      appendHistory({
        query: trimmed,
        timestamp: started,
        durationMs: Date.now() - started,
        rowCount: rows.length,
      })
      if (rows.length === 0) {
        toast.info('Query returned no rows.')
      } else {
        toast.success(`Returned ${rows.length} row(s).`)
      }
    } catch (err) {
      const message = String(err)
      setLastError(message)
      setResults([])
      appendHistory({
        query: trimmed,
        timestamp: started,
        durationMs: Date.now() - started,
        rowCount: 0,
        error: message,
      })
      toast.error(`UQL query failed: ${message}`)
    } finally {
      setLoading(false)
    }
  }

  const appendHistory = (entry: HistoryEntry) => {
    setHistory((prev) => {
      const next = [entry, ...prev].slice(0, HISTORY_LIMIT)
      saveHistory(next)
      return next
    })
  }

  const clearHistory = () => {
    setHistory([])
    saveHistory([])
    toast.success('History cleared.')
  }

  const loadHistoryEntry = (entry: HistoryEntry) => {
    setQuery(entry.query)
  }

  const cypher = isCypher(query) ? rewriteCypher(query) : null

  return (
    <div className="space-y-6" data-testid="cypher-repl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Terminal className="size-6" />
            UQL REPL
          </h1>
          <p className="text-muted-foreground text-sm">Read the knowledge graph with your own UQL queries.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_18rem] gap-6">
        <div className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>Query</CardTitle>
                <CardDescription>
                  Default: <span className="font-mono text-xs">{DEFAULT_QUERY}</span>
                </CardDescription>
              </div>
              <Button
                onClick={() => {
                  void runQuery()
                }}
                disabled={loading || cypher !== null}
              >
                {loading ? <Loader2 className="size-4 mr-2 animate-spin" /> : <Play className="size-4 mr-2" />}
                Run
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              <Textarea
                aria-label="UQL query"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                }}
                rows={8}
                className="font-mono text-sm"
                spellCheck={false}
              />
              {cypher && <CypherNote {...cypher} onUse={setQuery} />}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Results</CardTitle>
              <CardDescription>
                {lastError
                  ? 'Last query returned an error.'
                  : results.length === 0
                    ? 'No rows returned yet.'
                    : `Returned ${results.length} row(s). Click a row to expand.`}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {lastError ? (
                <pre
                  className={
                    'rounded border border-destructive/50 bg-destructive/5 p-3 ' +
                    'text-xs text-destructive whitespace-pre-wrap break-words'
                  }
                >
                  {lastError}
                </pre>
              ) : results.length === 0 ? (
                <StatusMessage status="empty" label="No results." />
              ) : (
                <div className="space-y-2">
                  {results.map((row, idx) => (
                    <CypherResultRow key={`row-${idx}`} row={row} index={idx} />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <Card className="h-fit">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div className="flex items-center gap-2">
              <History className="size-4" />
              <CardTitle className="text-base">History</CardTitle>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={clearHistory}
              disabled={history.length === 0}
              aria-label="Clear history"
            >
              <Trash2 className="size-3" />
            </Button>
          </CardHeader>
          <CardContent>
            {history.length === 0 ? (
              <p className="text-muted-foreground text-sm">No queries yet. Run a query to populate history.</p>
            ) : (
              <ScrollArea className="max-h-[60vh]">
                <div className="space-y-2">
                  {history.map((entry, idx) => (
                    <button
                      type="button"
                      key={`${entry.timestamp}-${idx}`}
                      onClick={() => {
                        loadHistoryEntry(entry)
                      }}
                      className={'w-full text-left rounded border p-2 ' + 'hover:bg-muted/50 transition-colors'}
                    >
                      <div className={'flex items-center justify-between ' + 'text-xs text-muted-foreground mb-1'}>
                        <span>{new Date(entry.timestamp).toLocaleTimeString()}</span>
                        <span>
                          {entry.error ? (
                            <Badge variant="destructive">error</Badge>
                          ) : (
                            <Badge variant="outline">{entry.rowCount} rows</Badge>
                          )}
                        </span>
                      </div>
                      <p className="font-mono text-xs line-clamp-2 break-words">{entry.query}</p>
                    </button>
                  ))}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
