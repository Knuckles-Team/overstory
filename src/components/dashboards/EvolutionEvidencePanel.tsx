import { useQuery } from '@tanstack/react-query'
import { ServedState } from '@/components/served/ServedState'
import { BlockedState } from '@/components/renderers/BlockedState'
import { StatusMessage } from '@/components/ui/status-message'
import { UNSERVED_PROVENANCE, readProposals, type EvolutionProposal } from '@/lib/evolution-evidence'

function ProposalRow({ proposal }: { proposal: EvolutionProposal }) {
  return (
    <li className="py-2 text-sm space-y-1" data-testid="evolution-proposal">
      <p>
        <span className="font-medium">{proposal.id}</span>
        {` · ${proposal.state}`}
      </p>
      <p className="text-xs text-muted-foreground break-all">{`Revision digest ${proposal.digest}`}</p>
      <ul className="text-xs" aria-label={`Unavailable provenance of ${proposal.id}`}>
        {UNSERVED_PROVENANCE.map((item) => (
          <li key={item.part}>{`${item.part}: unavailable (${item.reason})`}</li>
        ))}
      </ul>
    </li>
  )
}

/**
 * Prompt optimization proposals as the engine serves them (OVERSTORY-APPS-R004.7, R032). The panel is
 * read only: it offers no promote action, and a proposal keeps the review state the engine reports.
 */
export function EvolutionEvidencePanel() {
  const read = useQuery({
    queryKey: ['evolution-proposals'],
    queryFn: ({ signal }) => readProposals(signal),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  })
  if (read.isPending) return <StatusMessage status="loading" label="Reading evolution proposals" />
  if (read.isError) return <StatusMessage status="error" label="Evolution proposals could not be read" />
  const reply = read.data
  if (reply.kind === 'unavailable')
    return (
      <BlockedState
        status="unavailable"
        reason="Evolution proposals are not served, so no proposal, run or progress is shown."
      />
    )
  if (reply.kind !== 'ready') return <ServedState reply={reply} what="Evolution proposals" />
  return (
    <section aria-label="Evolution evidence" className="min-w-0 space-y-2">
      <h3 className="text-sm font-semibold">Evolution proposals</h3>
      <p className="text-xs text-muted-foreground">Proposals are review only. Nothing here promotes a prompt.</p>
      {reply.result.proposals.length === 0 ? (
        <StatusMessage status="empty" label="No proposals returned" />
      ) : (
        <ul className="divide-y divide-border/20">
          {reply.result.proposals.map((proposal) => (
            <ProposalRow key={proposal.id} proposal={proposal} />
          ))}
        </ul>
      )}
      {reply.result.nextCursor && <StatusMessage status="stale" label="More proposals exist than this page shows" />}
    </section>
  )
}
