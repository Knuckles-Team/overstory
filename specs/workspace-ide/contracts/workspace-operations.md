# Contract: the workspace operations that the overstory page calls

Seam between arbora's served workspace operations and the overstory `/ide` page.

Provider: arbora ARBORA-OPS-R996.1
Provider: arbora ARBORA-OPS-R996.5
Provider: arbora ARBORA-OPS-R996.6
Provider: arbora ARBORA-OPS-R996.2
Provider: arbora ARBORA-OPS-R996.3
Provider: arbora ARBORA-OPS-R996.4

Consumer: overstory OVERSTORY-IDE-R001.1
Consumer: overstory OVERSTORY-IDE-R001.5
Consumer: overstory OVERSTORY-IDE-R001.6
Consumer: overstory OVERSTORY-IDE-R001.4
Consumer: overstory OVERSTORY-IDE-R001.7
Consumer: overstory OVERSTORY-IDE-R001.3

## Wire shape

- The page calls each `workspace.*` operation as `POST /api/v1/ops/<op>` through `callServed`. The browser session adds credentials host side. The scopes are `workspace:read`, `workspace:write` and `workspace:exec`.
- `workspace.list` and `workspace.open` give the workspace record: repository, branch, location, state and trust.
- `workspace.context.set` and `workspace.context.get` carry the `WorkspaceContext` snapshot. The lifetime is 60 s and the bound is 16 KiB. Secret-looking paths are withheld.
- `workspace.capabilities.get` replaces the retired compatibility manifest. It carries keybinding profiles, reserved shortcuts, protocol versions, host features and limits.
- `workspace.changeset.list` returns the caller's own pending drafts as summaries with no path and no line text.
- The channel endpoint is `GET /api/v1/workspaces/{id}/channel/{kind}`, upgraded to a WebSocket. Admission happens through `workspace.channel.open`, which returns a one-use `channel_id` ticket valid 30 s. The upgrade presents the ticket as the subprotocol `arbora.channel.<channel_id>`. The host relays the upgrade and forwards each frame unchanged. It adds no credential.
- A frame is the ChannelFrame wire form: one WebSocket text message holding JSON `{"seq": n, "payload": ...}`, or `{"heartbeat": true}` which the page drops. A string payload reaches the source as it is; any other payload reaches it as its JSON text. After a drop the page calls `workspace.channel.open` again with the `session_id` and the last delivered `seq` as `last_seq`, then connects with the new ticket as the subprotocol `arbora.channel.<channel_id>`.
- The first call of a plan-confirmed operation answers a `pending` reply with `plan_ref`, `summary` and `expires_at` (the plan preview). The page hands them to the editor as its preview, and the editor resends the call with `plan_ref` and `execute: true` after the person approves. A `pending` reply without all three parts is a refusal.
- The page hands its per-response style nonce to the editor as the mount option `cspNonce`, so the editor's style elements pass the strict style policy.
- Declining trust sends nothing: an untrusted workspace stays `Untrusted`. Only a grant calls `workspace.trust.set` (event `Grant`).
- A terminal, task or port forward needs `workspace:exec`, workspace trust and, for a foreign workspace, an elevation lease. A missing lease answers a `pending` reply that names the plan.
- An anonymous caller reaches no workspace operation.

## Refusal codes

- `WORKSPACE_NOT_FOUND`: no such workspace, or a workspace of another tenant.
- `WORKSPACE_FORBIDDEN`, `WORKSPACE_LOCATION_UNREACHABLE`: the caller lacks the scope, or the location does not answer.
- `WORKSPACE_ANONYMOUS_REFUSED`: an anonymous caller.
- `WORKSPACE_TRUST_REQUIRED`, `TERMINAL_ELEVATION_REQUIRED`: trust or elevation is missing.
- `CONTEXT_WITHHELD`, `CONTEXT_TOO_LARGE`: the context snapshot is refused.
- `FILE_CONFLICT`: a save carried a stale `if_match` precondition.
- `PATH_ESCAPE`, `FILE_NOT_FOUND`, `FILE_TOO_LARGE`: the path leaves the workspace root, the file is absent, or the file is over the limit.
- `CHANNEL_STATE_ILLEGAL`: a channel ticket is used, expired or mismatched. One answer covers all three.
- `HOST_CONTRACT_UNSUPPORTED`, `RECORD_INVALID`: the host declares no tool for the operation, or its answer breaks the closed record.

## Authoritative types

The typed registry entries in `arbora/api/ops/workspace.py` and the closed records `Workspace`, `WorkspaceContext` and `WorkspaceCapabilities`. The browser reads them through `callServed` in `src/lib/arbora-api/served.ts`.

## Test vectors

`e2e/ide-served.spec.ts` in overstory, and the hot-path proof of `ARBORA-OPS-R996.10` in arbora.
