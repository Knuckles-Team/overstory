# OVERSTORY-APPS quickstart

Run the served proof for `OVERSTORY-APPS-R030.2` with these commands from the repository root.

1. `pnpm run test -- src/__tests__/graph-edit-types.test.ts` proves the graph edit request types.
2. `pnpm run test -- src/__tests__/graph-edit-send.test.ts` (planned) proves `sendGraphEdit` posts the Arbora operation request through `gatewayPost`.
3. `pnpm run test -- src/lib/__tests__/run-revisions.test.ts` (planned) proves the revision list, the state at a revision and the two-revision diff (OVERSTORY-APPS-R056).
4. `pnpm run test -- src/lib/__tests__/run-fork.test.ts` (planned) proves the patch validation, the preview, the confirm and the first event (OVERSTORY-APPS-R057).
5. `pnpm run test -- src/lib/__tests__/inbox.test.ts` (planned) proves the inbox list, the generated form and the resume (OVERSTORY-APPS-R058).
6. `pnpm run test -- src/lib/__tests__/timeline-layout.test.ts` (planned) proves the two-axis layout and the closed intervals (OVERSTORY-APPS-R059).
