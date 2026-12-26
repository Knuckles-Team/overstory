/** Questions in plain language, answered by the engine's own planner (OVERSTORY-API-R012.16). */
import { z } from 'zod'
import { nodesById } from './graph'
import { invoke } from './invoke'

const planSchema = z.object({ uql: z.string() }).loose()
const answerSchema = z
  .object({
    uql: z.string(),
    rows: z.array(z.tuple([z.string(), z.number().nullable()])),
    steps: z.array(z.object({ dialect: z.string(), query_text: z.string(), outcome: z.string() }).loose()),
    certified_terms: z.array(z.object({ term: z.string(), version: z.string() }).loose()).default([]),
  })
  .loose()

export interface QuestionRow {
  id: string
  name: string
  type: string
  score: number | null
}

export interface QuestionAnswer {
  /** The UQL text the planner wrote and the engine ran. */
  uql: string
  rows: QuestionRow[]
  /** Every text the planner tried, with `accepted` or the reason of the refusal. */
  steps: { dialect: string; text: string; outcome: string }[]
  /** The certified terms the answer rests on, each with its version. */
  terms: string[]
}

/** The query the planner writes for this question; it is not run. */
export async function planQuestion(text: string, signal?: AbortSignal): Promise<string> {
  return (await invoke('eg.query.NlQueryPlan', { text }, planSchema, { signal })).uql
}

/** Plan and run the question; each row carries the name of its node. */
export async function askQuestion(text: string, signal?: AbortSignal): Promise<QuestionAnswer> {
  const answer = await invoke('eg.query.NlQueryExplain', { text }, answerSchema, { signal })
  const named = new Map((await nodesById([...new Set(answer.rows.map(([id]) => id))], signal)).map((n) => [n.id, n]))
  return {
    uql: answer.uql,
    rows: answer.rows.map(([id, score]) => ({
      id,
      name: named.get(id)?.name ?? id,
      type: named.get(id)?.type ?? '',
      score,
    })),
    steps: answer.steps.map(({ dialect, query_text, outcome }) => ({ dialect, text: query_text, outcome })),
    terms: answer.certified_terms.map(({ term, version }) => `${term} (${version})`),
  }
}
