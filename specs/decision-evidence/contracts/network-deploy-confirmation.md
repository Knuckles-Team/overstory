# Seam: the network deploy confirmation

Provider: arbora ARBORA-OPS-R995
Consumer: overstory OVERSTORY-DECIDE-R012.3

## Wire shape

The view sends `network.deploy.confirm` with `record_id`, `artifact_digest` and `device_profile_digest` through the shared `invoke`. The first call returns a plan preview. The call with the plan reference and `execute` returns a confirmation receipt. The receipt binds the record, both digests and the confirming person.

## Refusal codes

`CONFIRMATION_REQUIRED`, `PLAN_STALE`, `NETWORK_RECORD_NOT_FOUND` and `NETWORK_RECORD_STATE_INVALID`.

## Authoritative types

The operation and its receipt are owned by arbora (`arbora/api/ops/network_deploy.py`, planned).

## Test vectors

`src/test/fixtures/network/deploy_confirm_*.json` (planned) holds a preview, a receipt and a stale refusal. The arbora served test replays the same vectors.
