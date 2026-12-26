// spec: OVERSTORY-APPS-R049.1.3
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api-validation'
import { currentPlanRunId } from '../current-plan'
import { workApi, retryWorkTaskRead } from '../work-workspace'
afterEach(() => vi.unstubAllGlobals())
const taskRecord = (task_id: string) => ({
  task_id,
  agent_id: null,
  state: 'active',
  step: 0,
  updated_at_ms: null,
  error_code: null,
})
describe('Work existing contract adapters', () => {
  const meta = { registry_digest: 'installed-contract', api_version: 'v1' }
  const envelope = (value: unknown) => Response.json({ ok: true, result: { value }, meta })
  it('binds the plan and the graph to the run id of the record and to nothing else', async () => {
    const read = async (value: unknown) => {
      vi.stubGlobal(
        'fetch',
        vi.fn<typeof globalThis.fetch>().mockResolvedValueOnce(session()).mockResolvedValueOnce(envelope(value)),
      )
      return currentPlanRunId(await workApi.getTask('task-a'))
    }
    expect(await read({ ...taskRecord('task-a'), run_id: 'run-a' })).toBe('run-a')
    expect(await read({ ...taskRecord('task-a'), run_id: null })).toBeNull()
    expect(await read(taskRecord('task-a'))).toBeNull()
  })
  const session = () => Response.json({ authenticated: true, csrf_token: 'disposable-csrf' })
  it('reads canonical envelopes and preserves distinct task/context/run identities', async () => {
    // The answer of a running arbora, except for the shortened digits of the id.
    const record = {
      task_id: 'work-item:' + 'a'.repeat(64),
      agent_id: null,
      state: 'active',
      step: 0,
      updated_at_ms: 1797950544576,
      error_code: null,
    }
    const task = {
      id: record.task_id,
      agentId: null,
      status: { state: 'active', errorCode: null },
      step: 0,
      updatedAtMs: 1797950544576,
    }
    const signal = new AbortController().signal
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(session())
      .mockResolvedValueOnce(envelope({ items: [record], next_cursor: 'opaque-next' }))
      .mockResolvedValueOnce(session())
      .mockResolvedValueOnce(envelope(record))
    vi.stubGlobal('fetch', fetch)
    expect(await workApi.listTaskPage(signal, 'opaque-before')).toEqual({ tasks: [task], nextCursor: 'opaque-next' })
    expect(await workApi.getTask(task.id, signal)).toEqual(task)
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      '/auth/session',
      '/api/v1/ops/agents.tasks.list',
      '/auth/session',
      '/api/v1/ops/agents.tasks.get',
    ])
    expect(JSON.parse(String(fetch.mock.calls[1][1]?.body))).toEqual({ limit: 50, cursor: 'opaque-before' })
    expect(JSON.parse(String(fetch.mock.calls[3][1]?.body))).toEqual({ task_id: task.id })
    for (const index of [1, 3])
      expect(fetch.mock.calls[index][1]).toMatchObject({
        method: 'POST',
        credentials: 'same-origin',
        signal,
        headers: { 'X-CSRF-Token': 'disposable-csrf' },
      })
  })
  it('keeps the existing list bounded to the first page', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(session())
      .mockResolvedValueOnce(envelope({ items: [taskRecord('task-a')], next_cursor: 'more' }))
    vi.stubGlobal('fetch', fetch)
    expect(await workApi.listTasks()).toMatchObject([{ id: 'task-a' }])
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(JSON.parse(String(fetch.mock.calls[1][1]?.body))).toEqual({ limit: 50 })
  })
  it.each([
    { sessions: [] },
    { tasks: [], nextCursor: null },
    { items: [] },
    { items: [], next_cursor: 12 },
    { items: [{ id: 'task-a', status: { state: 'working' } }], next_cursor: null },
    { items: [{ ...taskRecord('task-a'), state: 'working' }], next_cursor: null },
  ])('rejects malformed pages without legacy fallback: %j', async (value) => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(session())
      .mockResolvedValueOnce(envelope(value))
    vi.stubGlobal('fetch', fetch)
    await expect(workApi.listTasks()).rejects.toThrow()
    expect(fetch).toHaveBeenCalledTimes(2)
  })
  it('rejects mismatched task identity and never falls back', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(session())
      .mockResolvedValueOnce(envelope(taskRecord('other-task')))
    vi.stubGlobal('fetch', fetch)
    await expect(workApi.getTask('task-a')).rejects.toThrow('identity')
    expect(fetch).toHaveBeenCalledTimes(2)
  })
  it.each([401, 403, 404, 501])('preserves canonical refusal %i without retry or fallback', async (status) => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(session())
      .mockResolvedValueOnce(
        Response.json(
          { ok: false, error: { code: 'ACCESS_DENIED', source: 'arbora', message: 'denied', retryable: false }, meta },
          { status },
        ),
      )
    vi.stubGlobal('fetch', fetch)
    const error = await workApi.getTask('task-a').catch((error: unknown) => error)
    expect(error).toMatchObject({ status, code: 'ACCESS_DENIED' })
    expect(retryWorkTaskRead(0, error)).toBe(false)
    expect(fetch).toHaveBeenCalledTimes(2)
  })
  it('does not issue a task operation without admitted browser session', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(async () => Response.json({ authenticated: false }))
    vi.stubGlobal('fetch', fetch)
    await expect(workApi.listTasks()).rejects.toThrow()
    expect(fetch.mock.calls.map(([url]) => url)).toEqual(['/auth/session'])
  })
  it('rejects invalid task IDs and cursors before any request', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>()
    vi.stubGlobal('fetch', fetch)
    await expect(workApi.getTask('x'.repeat(81))).rejects.toThrow()
    await expect(workApi.listTaskPage(undefined, '')).rejects.toThrow()
    expect(fetch).not.toHaveBeenCalled()
  })
  it('decodes the existing graph trace envelope and does not create missing latency', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({
          status: 'success',
          result: {
            surface: 'traces',
            action: 'waterfall',
            result: { trace: { id: 'trace-a' }, nodes: [{ id: 'node-a', parentId: null, kind: 'span' }] },
          },
        }),
      ),
    )
    const result = await workApi.getRun('trace-a')
    expect(result.ok).toBe(true)
    expect(result.data?.result.nodes[0].latencyMs).toBeUndefined()
  })
  it('distinguishes unavailable trace capability from malformed successful data', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(new Response('', { status: 501 }))
      .mockResolvedValueOnce(Response.json({ result: null }))
    vi.stubGlobal('fetch', fetch)
    expect(await workApi.listRuns()).toMatchObject({ ok: false, unavailable: true })
    expect(await workApi.listRuns()).toMatchObject({ ok: false, unavailable: false })
  })
})

// spec: OVERSTORY-APPS-R049.1.3
it('cancels through the existing facade with an encoded ID and validates the response', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ status: 'cancelled', task: { id: 'task/a' } }))
    .mockResolvedValueOnce(Response.json({ status: 'success' }))
  vi.stubGlobal('fetch', fetch)
  expect(await workApi.cancelTask('task/a')).toMatchObject({ status: 'cancelled' })
  expect(fetch.mock.calls[0][0]).toBe('/api/enhanced/sessions/task%2Fa/cancel')
  expect(fetch.mock.calls[0][1]).toMatchObject({ method: 'POST' })
  await expect(workApi.cancelTask('task/a')).rejects.toThrow()
})
it('rejects malformed cancellation IDs before any request and preserves provider denial', async () => {
  const fetch = vi.fn(async () => new Response('Denied', { status: 403 }))
  vi.stubGlobal('fetch', fetch)
  expect(() => workApi.cancelTask('')).toThrow()
  expect(fetch).not.toHaveBeenCalled()
  await expect(workApi.cancelTask('task-a')).rejects.toThrow('403')
})

// spec: OVERSTORY-APPS-R049.1.3
it('does not retry explicit task refusal but bounds transient retries', function checkTaskRefusalRetries() {
  for (const status of [401, 403, 404, 501]) expect(retryWorkTaskRead(0, new ApiError(status, 'refused'))).toBe(false)
  expect(retryWorkTaskRead(0, new ApiError(503, 'temporarily unavailable'))).toBe(true)
  expect(retryWorkTaskRead(0, new Error('network'))).toBe(true)
  expect(retryWorkTaskRead(3, new Error('network'))).toBe(false)
})
