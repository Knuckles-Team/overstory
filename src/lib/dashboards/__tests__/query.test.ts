import { afterEach, describe, expect, it, vi } from 'vitest'

import { graphFetch, Refusal } from '@/__tests__/graph-ops'
import { runPanelQuery } from '../query'

const signal = new AbortController().signal

// spec: OVERSTORY-DASH-R004
describe('panel queries go through arbora (OVERSTORY-DASH-R004)', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('refuses unsafe text before any request', async () => {
    const fetchMock = vi.fn()
    global.fetch = fetchMock as unknown as typeof fetch
    const outcome = await runPanelQuery({ query: { kind: 'uql', text: 'MATCH (:Agent)' } }, [], signal)
    expect(outcome.state).toBe('error')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('refuses an unknown parameter before any request', async () => {
    const fetchMock = vi.fn()
    global.fetch = fetchMock as unknown as typeof fetch
    const outcome = await runPanelQuery(
      { query: { kind: 'uql', text: 'MATCH (:A) |> WHERE x = {{q}} |> LIMIT 5' } },
      [],
      signal,
    )
    expect(outcome).toMatchObject({ state: 'error', error: expect.stringContaining('unknown parameter') })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('shows the rows of query.uql, and a refusal as an error', async () => {
    const edges = { query: { kind: 'uql' as const, text: 'EDGES |> LIMIT 5' } }
    global.fetch = vi.fn(graphFetch(() => [{ source: 'a', type: 'R', target: 'b' }]))
    const shown = await runPanelQuery(edges, [], signal)
    expect(shown).toMatchObject({ state: 'ok', data: { rows: [{ source: 'a', target: 'b', rel: 'R' }] } })
    global.fetch = vi.fn(graphFetch(() => new Refusal(403, 'no read right')))
    expect(await runPanelQuery(edges, [], signal)).toEqual({ state: 'error', error: 'no read right' })
  })
})
