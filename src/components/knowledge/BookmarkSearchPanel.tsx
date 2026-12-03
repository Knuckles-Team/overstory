import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { BlockedState } from '@/components/renderers/BlockedState'
import { StatusMessage } from '@/components/ui/status-message'
import {
  bookmarkRefusal,
  buildBookmarkExport,
  readBookmarkRelationships,
  readBookmarkSearch,
  type BookmarkAnswer,
  type BookmarkExportFormat,
  type BookmarkQuery,
} from '@/lib/bookmarks-served'

const NO_EMBEDDING = 'Meaning-based search is unavailable. No served operation turns a typed query into an embedding.'

async function readAnswer(query: BookmarkQuery, signal: AbortSignal) {
  const search = await readBookmarkSearch(query, signal)
  return search.kind === 'ready' ? readBookmarkRelationships(search.result, signal) : search
}

function download(file: { mime: string; filename: string; content: string }): void {
  const url = URL.createObjectURL(new Blob([file.content], { type: file.mime }))
  const link = document.createElement('a')
  link.href = url
  link.download = file.filename
  link.click()
  URL.revokeObjectURL(url)
}

function AnswerBody({ answer }: { answer: BookmarkAnswer }) {
  const [digest, setDigest] = useState<string | null>(null)
  const save = async (format: BookmarkExportFormat) => {
    const file = await buildBookmarkExport(answer.hits, format, answer.evidence)
    setDigest(file.evidence.contentDigest)
    download(file)
  }
  const { evidence } = answer
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground" data-testid="bookmark-evidence">
        Snapshot revision {evidence.queryRevision}, index generation {evidence.indexGeneration}
      </p>
      <ul aria-label="Bookmark hits" className="space-y-1">
        {answer.hits.map((hit) => (
          <li key={hit.id} className="text-sm">
            {hit.id} <span className="text-muted-foreground">score {hit.score}</span>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">
        {answer.relationships === null
          ? 'Relationships not read.'
          : `${answer.relationships.length} authorized relationships.`}
      </p>
      <div className="flex gap-2">
        {(['csv', 'json'] as const).map((format) => (
          <Button
            key={format}
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              void save(format)
            }}
          >
            Export {format.toUpperCase()}
          </Button>
        ))}
      </div>
      {digest ? <p className="text-xs text-muted-foreground">Export digest {digest.slice(0, 12)}</p> : null}
    </div>
  )
}

/**
 * Bookmark meaning search with relationships and export (OVERSTORY-APPS-R036). Hits and their
 * authorized relationships are separate. A denied or unavailable index shows a labelled state and
 * no count. An export holds only the rows shown.
 */
export function BookmarkSearchPanel({ query }: { query: BookmarkQuery | null }) {
  const read = useQuery({
    queryKey: ['bookmark-search', query?.sourceIds, query?.embedding],
    queryFn: ({ signal }) => (query ? readAnswer(query, signal) : Promise.reject(new Error('no query'))),
    enabled: query !== null,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  })
  if (query === null) return <BlockedState status="unavailable" reason={NO_EMBEDDING} />
  if (read.isPending) return <StatusMessage status="loading" />
  if (!read.data) return <BlockedState status="unavailable" reason="The bookmark read did not complete." />
  if (read.data.kind !== 'ready') return <BlockedState {...bookmarkRefusal(read.data)} />
  return <AnswerBody answer={read.data.result} />
}
