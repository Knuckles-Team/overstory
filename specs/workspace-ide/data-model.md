# OVERSTORY-IDE — Data model

The lifecycles the page owns, as explicit state machines.

## Lifecycle: page host (OVERSTORY-IDE-R001.1, R001.3)

States: Checking, Unsupported, Listing, Choosing, Opening, Reading, Mounted, Refused(code), Disposed. Events: ContractChecked(ok), SandboxEntered, Listed, ListRefused(code), Chosen, Opened, OpenRefused(code), CapabilitiesRead, CapabilitiesDenied(code), Left. One reducer, `pageReduce` in `src/lib/ide/machines.ts`; an illegal pair keeps the state and refuses `PAGE_STATE_ILLEGAL`. Bound test: `machines.test.ts::every_page_transition_is_taken_and_every_other_pair_is_refused`.

## Lifecycle: trust and elevation (OVERSTORY-IDE-R001.4)

States: Quiet, Prompting, Deciding(grant), Trusted, Declined, Failed(code), ElevationNeeded(code, planRef). Events: WorkspaceUntrusted, Decide(grant), Decided, DecisionRefused(code), ElevationRefused(code, planRef), Cleared. One reducer, `trustReduce`; an illegal pair refuses `TRUST_STATE_ILLEGAL`. Bound test: `machines.test.ts::every_trust_transition_is_taken_and_every_other_pair_is_refused`.

## Lifecycle: workspace connection

Owned by the package channel machine (Connecting, Open, Resuming, Closed; IDE-PACKAGE-R002.2). The page reuses it through the source and keeps no second copy.
