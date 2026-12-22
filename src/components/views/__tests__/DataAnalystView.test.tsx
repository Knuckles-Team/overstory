// spec: OVERSTORY-API-R012.16
import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import DataAnalystView from '@/components/views/DataAnalystView'

const meta = { registry_digest: 'digest', api_version: 'v1' }
const reply = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }))

/** Arbora with one answer for each operation; an operation without one is refused with `reason`. */
function serve(answers: Record<string, unknown>, reason = ''): string[] {
  const asked: string[] = []
  vi.stubGlobal('fetch', (input: RequestInfo | URL) => {
    const url = input instanceof Request ? input.url : String(input)
    if (url === '/auth/session') return reply({ authenticated: true, csrf_token: 'csrf-test' })
    const op = url.replace('/api/v1/ops/', '')
    asked.push(op)
    if (op in answers) return reply({ ok: true, result: answers[op], meta })
    const error = { code: 'REFUSED', source: 'engine', message: reason, retryable: false, details: { reason } }
    return reply({ ok: false, error, meta }, 503)
  })
  return asked
}

async function askFor(button: string) {
  render(<DataAnalystView />)
  await userEvent.type(screen.getByLabelText('Question'), 'which agents')
  await userEvent.click(screen.getByRole('button', { name: button }))
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('DataAnalystView', () => {
  it('shows the query, the named rows and every attempt', async () => {
    serve({
      'eg.query.NlQueryExplain': {
        uql: 'MATCH (:Agent) |> LIMIT 2',
        rows: [
          ['agent:one', 0.5],
          ['agent:hidden', null],
        ],
        steps: [
          { dialect: 'uql', query_text: 'MATCH Agent', outcome: 'PARSE_FAILED' },
          { dialect: 'uql', query_text: 'MATCH (:Agent) |> LIMIT 2', outcome: 'accepted' },
        ],
      },
      'query.sql': { columns: ['id', 'name', 'node_type'], rows: [['agent:one', 'Agent One', 'Agent']], warnings: [] },
    })
    await askFor('Ask')
    expect(await screen.findByText('Agent One')).toBeInTheDocument()
    expect(screen.getByText('0.500')).toBeInTheDocument()
    expect(screen.getAllByText('agent:hidden')).toHaveLength(2)
    expect(screen.getByText('UQL: PARSE_FAILED')).toBeInTheDocument()
    expect(screen.getByText('The engine ran this UQL text.')).toBeInTheDocument()
  })

  it('shows the query without running it', async () => {
    const asked = serve({ 'eg.query.NlQueryPlan': { uql: 'MATCH (:Agent)' } })
    await askFor('Show the query only')
    expect(await screen.findByText('MATCH (:Agent)')).toBeInTheDocument()
    expect(screen.getByText('This UQL text was not run.')).toBeInTheDocument()
    expect(asked).toEqual(['eg.query.NlQueryPlan'])
  })

  it('shows why the planner did not answer', async () => {
    serve({}, 'no planner model is set')
    await askFor('Ask')
    expect(await screen.findByRole('alert')).toHaveTextContent('no planner model is set')
  })
})
