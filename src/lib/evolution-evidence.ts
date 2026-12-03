/**
 * Evolution proposals over the served `evolution.proposals.list` operation (OVERSTORY-APPS-R004.7 and
 * R032). The engine serves each proposal's identity, review state and digest. It serves no source runs,
 * no trace references and no progress for a proposal, so those parts are `unavailable` and are never
 * inferred from a trace count or from decision coverage. Measured run metrics stay in their own read.
 */
import { z } from 'zod'
import { callServed, type ServedReply } from '@/lib/arbora-api/served'

export const EVOLUTION_PROPOSALS_OP = 'evolution.proposals.list'

/** The served proposal row. Strict: a calibration or coverage field is not part of it. */
export const proposalSchema = z
  .object({
    id: z.string().min(1).max(256),
    state: z.string().min(1).max(64),
    digest: z.string().min(1).max(256),
  })
  .strict()
export type EvolutionProposal = z.infer<typeof proposalSchema>

const listSchema = z.object({
  value: z.object({ items: z.array(proposalSchema).max(1000), next_cursor: z.string().nullish() }).loose(),
})

export interface ProposalPage {
  proposals: EvolutionProposal[]
  nextCursor: string | null
}

export const readProposals = (signal?: AbortSignal): Promise<ServedReply<ProposalPage>> =>
  callServed(EVOLUTION_PROPOSALS_OP, { limit: 50 }, listSchema, { signal }).then((reply) =>
    reply.kind === 'ready'
      ? {
          kind: 'ready',
          result: { proposals: reply.result.value.items, nextCursor: reply.result.value.next_cursor ?? null },
        }
      : reply,
  )

/** What a proposal row cannot show today, each with the reason it is unavailable. */
export const UNSERVED_PROVENANCE = [
  { part: 'source runs', reason: 'no operation serves a proposal-to-run join' },
  { part: 'trace digests', reason: 'no operation serves proposal trace references' },
  { part: 'progress', reason: 'no operation serves proposal progress' },
] as const
