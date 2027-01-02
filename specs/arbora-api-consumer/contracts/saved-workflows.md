# Seam: a run saved as a workflow, at every front door

Provider: arbora ARBORA-FLEET-R099.13
Provider: arbora ARBORA-FLEET-R099.17
Provider: arbora ARBORA-FLEET-R099.22
Provider: arbora ARBORA-FLEET-R099.23
Provider: arbora ARBORA-FLEET-R099.25
Provider: arbora ARBORA-RELEASE-R003.4.13
Consumer: overstory OVERSTORY-API-R012.50
Consumer: overstory OVERSTORY-API-R012.51
Consumer: overstory OVERSTORY-API-R012.52

## Wire shape

`workflows.save_run` takes `run_id` and `name` and answers at once with `state` (`saving`, `saved`, `failed`), `reason`, `steps_done`, `steps_total`, `can_run`, `inputs`, `reads_message` and `steps`. `workflows.saved.get` takes `name` and answers the same; `.list` answers `items`; `.delete` is held with a plan. `agents.run` starts one with `workflow: {id, inputs}`. `agents.tasks.continue` takes the ended task, the `history_revision` read by `agents.tasks.get`, and `content`.

## Refusal codes

`INVALID_ARGUMENT` with `reason` `name_not_allowed`, `run_did_not_end_right`, `run_followed_no_graph`, `workflow_is_saving` or `workflow_was_not_saved`. `HISTORY_REVISION_CONFLICT` for a conversation that went on.

## Authoritative types

Arbora is authoritative for the workflows, their steps and their state. The browser keeps the last inputs and nothing else.

## Test vectors

`src/components/served/__tests__/saved-workflows.test.tsx` reads these shapes.
