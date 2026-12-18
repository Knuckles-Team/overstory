# OVERSTORY-IDE — Data model

The lifecycles the page owns, as explicit state machines.

## Lifecycle: page host (OVERSTORY-IDE-R001.1, R001.3)

States: Checking, Unsupported, Listing, Choosing, Opening, Reading, Mounted, Refused(code), Disposed. Events: ContractChecked(ok), SandboxEntered, Listed, ListRefused(code), Chosen, Opened, OpenRefused(code), CapabilitiesRead, CapabilitiesDenied(code), Left. One reducer, `pageReduce` in `src/lib/ide/machines.ts`; an illegal pair keeps the state and refuses `PAGE_STATE_ILLEGAL`. `IdePage` holds the state with `useReducer(pageReduce)`; the picker emits Listed, ListRefused, Chosen, Opened and OpenRefused, and the page emits the rest. Bound test: `machines.test.ts::every_page_transition_is_taken_and_every_other_pair_is_refused`.

## Lifecycle: trust and elevation (OVERSTORY-IDE-R001.4)

States: Quiet, Prompting, Deciding, Trusted, Declined, Failed(code), ElevationNeeded(code, planRef). Events: WorkspaceUntrusted, Grant, Decline, Granted, GrantRefused(code), ElevationRefused(code, planRef), Cleared. `Grant` is the only event that sends a request (`workspace.trust.set`); `Decline` goes to Declined and sends nothing. One reducer, `trustReduce`; an illegal pair refuses `TRUST_FLOW_STATE_ILLEGAL`. `IdePage` holds the state with `useTrustFlow`, and `TrustPrompt` and `ElevationNotice` render from it. Bound test: `machines.test.ts::every_trust_transition_is_taken_and_every_other_pair_is_refused`.

## Lifecycle: workspace connection

Owned by the package channel machine (Connecting, Open, Resuming, Closed; IDE-PACKAGE-R002.2). The page reuses it through the source and keeps no second copy.

## Refusal codes this page emits

`PAGE_STATE_ILLEGAL` (the page machine, `pageReduce`) and `TRUST_FLOW_STATE_ILLEGAL` (the trust machine, `trustReduce`). Both are registered in the scion-sdk refusal registry with the emitter overstory. An illegal event keeps the state and answers the code; the page never shows it as a result. Bound test: `machines.test.ts::the_illegal_transition_codes_are_the_registered_ones`.
