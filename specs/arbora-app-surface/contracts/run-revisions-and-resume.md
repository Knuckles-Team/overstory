# Seam: run revisions, fork and resume

Provider: arbora ARBORA-A2A-R028
Provider: arbora ARBORA-A2A-R029
Provider: arbora ARBORA-A2A-R030
Consumer: overstory OVERSTORY-APPS-R056
Consumer: overstory OVERSTORY-APPS-R057
Consumer: overstory OVERSTORY-APPS-R058

## Wire shape

The browser calls served arbora operations through `src/lib/arbora-api/served.ts` and holds no copy of run state.

- `runs.checkpoints`: request `{run_id, limit, cursor?}`; reply `{revisions: [{revision, payload_digest, phase, size_bytes, published_at_ms, lease_epoch}], next_cursor}`. The producer retains the last 64 revisions per run.
- `runs.checkpoint.get`: request `{run_id, revision, include_content}`; reply the revision record plus `content`, at most 1,048,576 bytes. The members `task_outputs`, `pending_interrupts` and `effects` of `content` feed the revision panel.
- `runs.fork`: preview request `{run_id, revision, patch?}` with `patch` a JSON merge patch object of at most 65,536 bytes; preview reply `{plan_ref, kept_steps, will_run: [{step_id, tool, effect_class}]}`; confirm request `{plan_ref, execute: true}` with an idempotency key; reply `{run_id, forked_from: {run_id, revision}}`.
- `runs.suspended`: request `{since?, limit?}`; reply `{items, resolved, cursor}` where each item is `{interrupt_id, run_id, payload, approver_role, deadline_ms, checkpoint_revision}` and `resolved` lists the ids resolved since the cursor. The listing operation is not yet named by the provider rows, so its name is pinned here and in the generated schema once the provider row names it.
- `runs.resume`: request `{run_id, interrupt_id, value}` with an idempotency key; reply `{resumed}`.
- Pending approvals use the existing `approvals.list` and `approvals.decide` operations.

## Refusal codes

A refusal reaches the browser as the typed arbora refusal and shows inline with its code. The provider codes the consumer shows are `RUN_REVISION_UNKNOWN`, `RUN_REVISION_PRUNED`, `FORK_PATCH_INVALID`, `FORK_REVISION_NOT_FORKABLE`, `STALE_REVISION`, `APPROVAL_REQUIRED`, `INTERRUPT_VALUE_INVALID`, `INTERRUPT_NOT_SUSPENDED`, `INTERRUPT_STALE` and `ACCESS_DENIED`. The consumer adds the client-side codes `STATE_OVER_CAP` and `INVALID_MERGE_PATCH`. The provider rows own the producer codes.

## Authoritative types

The generated arbora schemas in `src/lib/arbora-api/generated/schema.ts` once the provider rows land; until then the zod schemas in `src/lib/run-revisions.ts`, `src/lib/run-fork.ts` and `src/lib/inbox.ts` state the shapes above.

## Test vectors

`src/lib/__tests__/run-revisions.test.ts`, `src/lib/__tests__/run-fork.test.ts` and `src/lib/__tests__/inbox.test.ts` hold the recorded replies of the consumer side; the provider rows hold the producer side.
