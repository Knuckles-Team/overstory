/**
 * Browser adapter for the Arbora workflow operations (`workflows.list|create|run`).
 * The list answer is whatever the connected workflow service says, so its form is
 * checked here and a different form is refused with its own message.
 */
import { z } from 'zod'
import type { SavedWorkflow, WorkflowCanvas, WorkflowRunResult } from '@/lib/workflow'
import { ApiError } from '@/lib/api-validation'
import { ArboraApiError, invoke } from './invoke'

export const UNKNOWN_WORKFLOW_FORM = 'The workflow service answered in a form this page does not know.'

export class WorkflowFormError extends Error {}

export const NEEDS_CONFIRMATION =
  'This needs your confirmation, and this page cannot ask for it yet. Nothing was changed.'

const replySchema = z.object({ value: z.unknown() })
const savedSchema: z.ZodType<SavedWorkflow> = z.object({
  id: z.string(),
  name: z.string(),
  steps: z.array(z.string()).default([]),
  orchestrates: z.array(z.string()).default([]),
  canvas: z.unknown().optional().nullable() as z.ZodType<WorkflowCanvas | null | undefined>,
})
const createdSchema = z.object({ id: z.string() })
const startedSchema = z.object({ run_id: z.string() })

/** One operation; a refusal keeps its HTTP status so a view can name it. */
async function workflowOp(op: string, params: Record<string, unknown>, write: boolean): Promise<unknown> {
  try {
    const reply = await invoke(op, params, replySchema, write ? { idempotencyKey: crypto.randomUUID() } : {})
    return reply.value
  } catch (error) {
    if (!(error instanceof ArboraApiError)) throw error
    const status = error.code.endsWith('UNAVAILABLE') ? 501 : error.status
    throw new ApiError(status, status === 428 ? NEEDS_CONFIRMATION : error.code)
  }
}

function known<T>(schema: z.ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value)
  if (!parsed.success) throw new WorkflowFormError(UNKNOWN_WORKFLOW_FORM)
  return parsed.data
}

export async function listServedWorkflows(): Promise<SavedWorkflow[]> {
  return known(z.array(savedSchema), await workflowOp('workflows.list', { limit: 100 }, false))
}

export async function createServedWorkflow(definition: object): Promise<{ id: string; saved: boolean }> {
  const created = known(createdSchema, await workflowOp('workflows.create', { definition }, true))
  return { id: created.id, saved: true }
}

export async function runServedWorkflow(id: string): Promise<WorkflowRunResult> {
  const started = known(startedSchema, await workflowOp('workflows.run', { workflow_id: id, inputs: {} }, true))
  return { run_id: started.run_id, status: 'submitted' }
}
