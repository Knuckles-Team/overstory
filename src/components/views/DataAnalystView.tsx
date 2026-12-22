/**
 * @file DataAnalystView.tsx
 * @description A question in plain language: the engine's planner writes a UQL text, and the page
 * shows that text, its rows and every attempt of the planner (OVERSTORY-API-R012.16).
 */
import { useEffect, useRef, useState } from 'react'
import { Database, Loader2, Send } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { StatusMessage } from '@/components/ui/status-message'
import { Textarea } from '@/components/ui/textarea'
import { askQuestion, planQuestion, type QuestionAnswer } from '@/lib/arbora-api/nl'
import { refusalText } from '@/lib/atlas/adapters/graph-rows'

type Outcome =
  | { kind: 'none' }
  | { kind: 'loading' }
  | { kind: 'planned'; uql: string }
  | { kind: 'answered'; answer: QuestionAnswer }
  | { kind: 'refused'; reason: string }

function QueryText({ text }: { text: string }) {
  return (
    <pre className="rounded bg-muted/40 p-3 text-xs font-mono overflow-x-auto whitespace-pre-wrap break-words">
      {text}
    </pre>
  )
}

function QueryCard({ uql, ran }: { uql: string; ran: boolean }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Query</CardTitle>
        <CardDescription>{ran ? 'The engine ran this UQL text.' : 'This UQL text was not run.'}</CardDescription>
      </CardHeader>
      <CardContent>
        <QueryText text={uql} />
      </CardContent>
    </Card>
  )
}

function RowsCard({ rows }: { rows: QuestionAnswer['rows'] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Results</CardTitle>
        <CardDescription>{rows.length} row(s)</CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <StatusMessage status="empty" label="No rows returned." />
        ) : (
          <div className="rounded-md border overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  {['Name', 'Type', 'Score', 'Id'].map((column) => (
                    <th key={column} className="text-left p-2 font-medium">
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => (
                  <tr key={`${row.id}-${String(index)}`} className="border-t">
                    <td className="p-2">{row.name}</td>
                    <td className="p-2">{row.type}</td>
                    <td className="p-2 tabular-nums">{row.score === null ? '' : row.score.toFixed(3)}</td>
                    <td className="p-2 font-mono text-xs break-all">{row.id}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function StepsCard({ steps, terms }: Pick<QuestionAnswer, 'steps' | 'terms'>) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">How the planner got there</CardTitle>
        <CardDescription>{steps.length} attempt(s)</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {steps.map((step, index) => (
          <div key={index} className="space-y-1">
            <p className="text-xs text-muted-foreground">
              {step.dialect.toUpperCase()}: {step.outcome}
            </p>
            <QueryText text={step.text} />
          </div>
        ))}
        {terms.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {terms.map((term) => (
              <Badge key={term} variant="secondary">
                {term}
              </Badge>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function OutcomeSection({ outcome }: { outcome: Outcome }) {
  if (outcome.kind === 'refused')
    return (
      <p role="alert" className="rounded border border-destructive/50 bg-destructive/5 p-3 text-sm text-destructive">
        {outcome.reason}
      </p>
    )
  if (outcome.kind === 'planned') return <QueryCard uql={outcome.uql} ran={false} />
  if (outcome.kind !== 'answered') return null
  const { uql, rows, steps, terms } = outcome.answer
  return (
    <div role="region" aria-label="Answer" aria-live="polite" className="space-y-4">
      <QueryCard uql={uql} ran />
      <RowsCard rows={rows} />
      <StepsCard steps={steps} terms={terms} />
    </div>
  )
}

export default function DataAnalystView() {
  const [question, setQuestion] = useState('')
  const [outcome, setOutcome] = useState<Outcome>({ kind: 'none' })
  const active = useRef<AbortController | null>(null)

  useEffect(
    () => () => {
      active.current?.abort()
    },
    [],
  )

  const start = (read: (text: string, signal: AbortSignal) => Promise<Outcome>): void => {
    const text = question.trim()
    if (!text) return
    active.current?.abort()
    const controller = new AbortController()
    active.current = controller
    setOutcome({ kind: 'loading' })
    void read(text, controller.signal)
      .catch((error: unknown): Outcome => ({ kind: 'refused', reason: refusalText(error) }))
      .then((next) => {
        if (active.current === controller && !controller.signal.aborted) setOutcome(next)
      })
  }

  const ask = () => {
    start(async (text, signal) => ({ kind: 'answered', answer: await askQuestion(text, signal) }))
  }
  const plan = () => {
    start(async (text, signal) => ({ kind: 'planned', uql: await planQuestion(text, signal) }))
  }
  const cancel = () => {
    active.current?.abort()
    setOutcome({ kind: 'none' })
  }
  const loading = outcome.kind === 'loading'
  const blank = question.trim() === ''

  return (
    <div className="space-y-6" data-testid="data-analyst-view" aria-busy={loading}>
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Database className="size-6" />
          Data Analyst
        </h1>
        <p className="text-muted-foreground text-sm">
          Ask in plain language. You see the query that the engine wrote and the rows it found.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Ask a question</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Textarea
            aria-label="Question"
            value={question}
            onChange={(event) => {
              setQuestion(event.target.value)
            }}
            placeholder="For example: Which agents ran last week?"
            rows={3}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) ask()
            }}
          />
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => {
                plan()
              }}
              disabled={blank}
            >
              Show the query only
            </Button>
            <Button
              onClick={() => {
                ask()
              }}
              disabled={blank}
            >
              {loading ? <Loader2 className="size-4 mr-2 animate-spin" /> : <Send className="size-4 mr-2" />}
              Ask
            </Button>
          </div>
        </CardContent>
      </Card>
      {loading && <StatusMessage status="loading" label="Asking..." onCancel={cancel} />}
      <OutcomeSection outcome={outcome} />
    </div>
  )
}
