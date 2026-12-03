import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { BlockedState } from '@/components/renderers/BlockedState'
import { ServedState } from '@/components/served/ServedState'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { StatusMessage } from '@/components/ui/status-message'
import {
  highlightSegments,
  readContextSpans,
  readRetrievalComparison,
  refusalReason,
  type ContextSpan,
  type EvaluationInput,
  type RetrievalComparison as Comparison,
} from '@/lib/retrieval-compare'

export const NO_INPUT = 'No labeled evaluation input is loaded, so no retrieval quality is shown.'

function ComparisonTable({ comparison }: { comparison: Comparison }) {
  return (
    <div className="space-y-2">
      <table className="w-full text-sm">
        <caption className="sr-only">Hits at {comparison.k} by algorithm</caption>
        <thead>
          <tr>
            <th scope="col">Algorithm</th>
            <th scope="col">Hits at {comparison.k}</th>
            <th scope="col">Settings</th>
          </tr>
        </thead>
        <tbody>
          {comparison.rows.map((row) => (
            <tr key={row.algorithmId}>
              <td>
                {row.algorithmId} {row.version}
              </td>
              <td>
                {row.numerator} of {row.denominator}
              </td>
              <td className="font-mono text-xs">{row.settingsDigest}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-xs text-muted-foreground" data-testid="retrieval-evidence">
        k {comparison.k}, corpus {comparison.corpus.id} r{comparison.corpus.revision}, labels {comparison.labels.id} r
        {comparison.labels.revision}, queries {comparison.queryId}, evaluator r{comparison.evaluatorRevision}
      </p>
    </div>
  )
}

/** Text nodes only. The source text is never parsed as markup. */
export function SpanView({ span }: { span: ContextSpan }) {
  return (
    <li className="text-sm">
      <span className="text-xs text-muted-foreground">
        {span.document_id} r{span.document_revision}{' '}
      </span>
      {highlightSegments(span).map((segment, index) =>
        segment.match ? <mark key={index}>{segment.text}</mark> : <span key={index}>{segment.text}</span>,
      )}
    </li>
  )
}

function ContextSearch() {
  const [draft, setDraft] = useState('')
  const [query, setQuery] = useState<string | null>(null)
  const read = useQuery({
    queryKey: ['retrieval-context', query],
    queryFn: ({ signal }) => readContextSpans(query ?? '', signal),
    enabled: query !== null,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  })
  return (
    <section aria-label="Context search" className="space-y-2">
      <div className="flex gap-2">
        <Input
          aria-label="Context query"
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value)
          }}
        />
        <Button
          type="button"
          variant="outline"
          disabled={draft.trim() === ''}
          onClick={() => {
            setQuery(draft.trim())
          }}
        >
          Search context
        </Button>
      </div>
      {query === null ? null : read.isPending ? (
        <StatusMessage status="loading" />
      ) : read.data?.kind === 'ready' ? (
        <ul aria-label="Context spans">
          {read.data.result.map((span, index) => (
            <SpanView key={`${span.document_id}-${String(index)}`} span={span} />
          ))}
        </ul>
      ) : read.data ? (
        <ServedState reply={read.data} what="Context search" />
      ) : null}
    </section>
  )
}

/**
 * Side by side retrieval quality (OVERSTORY-APPS-R001.1). Every number is the engine's. Input
 * without labels, or with runs on another corpus revision, shows unavailable and no number.
 */
export function RetrievalComparison({
  evaluation,
  withContext = true,
}: {
  evaluation: EvaluationInput | null
  withContext?: boolean
}) {
  const read = useQuery({
    queryKey: ['retrieval-compare', evaluation],
    queryFn: ({ signal }) =>
      evaluation ? readRetrievalComparison(evaluation, signal) : Promise.reject(new Error('none')),
    enabled: evaluation !== null,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  })
  let body
  if (evaluation === null) body = <BlockedState status="unavailable" reason={NO_INPUT} />
  else if (read.isPending) body = <StatusMessage status="loading" />
  else if (!read.data) body = <BlockedState status="unavailable" reason="The comparison did not complete." />
  else if (read.data.kind === 'refused')
    body = <BlockedState status="unavailable" reason={refusalReason[read.data.code]} />
  else if (read.data.kind === 'ready') body = <ComparisonTable comparison={read.data.result} />
  else body = <ServedState reply={read.data} what="Retrieval evaluation" />
  return (
    <section aria-label="Retrieval quality comparison" className="space-y-3">
      {body}
      {withContext ? <ContextSearch /> : null}
    </section>
  )
}
