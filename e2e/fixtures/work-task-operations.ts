// Synthetic envelopes for UI-only journeys, never installed-provider evidence. The records
// have the shape arbora answers; `checked-test` refuses one that arbora would not.
export const taskReadFixture = 'synthetic-task-read'
const meta = { registry_digest: 'synthetic-task-read', api_version: 'v1' }
export const operation = (value: unknown) => ({ ok: true, result: { value }, meta })
/** One TaskRecord; the run id equals the task id unless a journey names another. */
export const taskRecord = (task_id: string, fields: Record<string, unknown> = {}) => ({
  task_id,
  agent_id: 'synthetic-agent',
  state: 'done',
  step: 1,
  updated_at_ms: 1_700_000_000_000,
  error_code: null,
  run_id: task_id,
  ...fields,
})
export const taskPage = (items: unknown[]) => operation({ items, next_cursor: null })
export const refusal = () => ({
  ok: false,
  error: { code: 'ACCESS_DENIED', source: 'arbora', message: 'Denied', retryable: false },
  meta,
})
