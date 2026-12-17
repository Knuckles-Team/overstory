# OVERSTORY-IDE — Research

Governing plan: [plan.md](plan.md).

Decision: one native editor package, not an embedded extension-host workbench. Rationale: the three interfaces host one package through one transport, so there is one auth path and one review view. A full workbench in a frame is a second shell with its own sign-in, and it has no touch layout.

Decision: the page connects streams to a same-origin path. The host relays the upgrade after `workspace.channel.open` issues the ticket. Rationale: the frame policy and the connect policy stay at `'self'`. The browser never holds a credential for a second origin.

## Grounding

- Frame view: `src/components/views/WorkspaceIDEView.tsx:35` holds `IDE_ORIGIN` and `:38` holds `EDITOR_CONTEXT_POLL_MS`; `:84` listens for the `frame-src` violation; `:103` polls `api.getEditorContext`; `:129` calls `usePageContextPublisher`. `OVERSTORY-IDE-R001.2` deletes them and `OVERSTORY-IDE-R001.1` replaces the view.
- Route: `src/lib/nav-registry.ts:279` declares `workspace.ide` at `/ide`, with the Reload action at `:287`, for `OVERSTORY-IDE-R001.1`.
- Editor context client: `src/lib/api.ts:594` `getEditorContext`, `:1289` `EditorContext` and `:1316` `editorContextSchema`, deleted by `OVERSTORY-IDE-R001.2`.
- Host store: `agent/overstory/api_extensions.py:1569` and `:1583` serve `/editor-context`; `agent/overstory/auth_policy.py:86` reserves `/api/editor-context`; `src/lib/arbora-api/route-census.json:48` lists the route. `OVERSTORY-IDE-R001.2` deletes all of them.
- Frame policy: `agent/overstory/server.py:310` sets `frame-src 'none'` and `:326` maps `OVERSTORY_CSP_FRAME_SOURCES`. `OVERSTORY-IDE-R001.2` drops the editor origin from the setting.
- Origin setting: `.env.example:51` and `src/vite-env.d.ts:8` declare `VITE_IDE_ORIGIN`, deleted by `OVERSTORY-IDE-R001.2`.
- Served call path: `src/lib/arbora-api/served.ts:43` `callServed` and `:33` `classifyServedError` carry every transport result for `OVERSTORY-IDE-R001.1`.
- Page-context: `src/lib/page-context.tsx:205` `usePageContextPublisher` takes the editor contribution for `OVERSTORY-IDE-R001.5`.
- Shortcuts and tokens: `src/lib/shortcuts.ts:16` `SHORTCUTS` and `src/index.css:622` the more-contrast block feed `OVERSTORY-IDE-R001.3`.
- Sandbox model: `src/lib/city-sandbox.ts:6` `isCitySandbox` is the shape for `OVERSTORY-IDE-R001.7`.
- Elevation views: `OVERSTORY-IDENTITY-R007` renders the elevation request that `OVERSTORY-IDE-R001.4` links to.
- Hosting model: `OVERSTORY-CITYHOST-R003` mounts and disposes a package engine with one call each, and `OVERSTORY-CITYHOST-R001.1` is the sandbox row this spec follows.
- Retired rows: the history shows `OVERSTORY-APPS-R001.4` and `OVERSTORY-APPS-R034` with children `.1` to `.6` in the `Spec:` trailers of commits `4e51d50a`, `fa64dc9c`, `76c003e0`, `c25ba541` and `9a3309dd`. Those commits landed the compatibility panel and the served-contract test files. The aliases in `.config/spec-aliases.toml` keep every old trailer resolvable.
- Cross-repo rows: `IDE-PACKAGE-R001.2`, `IDE-PACKAGE-R003.1` to `IDE-PACKAGE-R003.4`, `ARBORA-OPS-R995.1` to `ARBORA-OPS-R995.6` and `ARBORA-OPS-R995.10`.
- Contracts: `contracts/ide-host.md:1` and `contracts/workspace-operations.md:1`.

## Assumptions

- A-1: The package `@knuckles-team/arbora-ide` exports `./ide`, `./source` and `./embed` with the API of `IDE-PACKAGE-R001.2`. Status: decided D-1. Decision: the rows name the published API and the package spec owns its delivery.
- A-2: The overstory host proxy that carries `/api/v1` can relay a WebSocket upgrade. Status: decided D-2. Decision: the relay is a new file, `agent/overstory/workspace_channel.py`. The host holds a WebSocket route for browser control (`agent/overstory/browser_control.py:25`) and no `/api/v1` relay today.
- A-3: The retired compatibility rows have commit trailers that name them. Status: resolved-by-fact `.config/spec-aliases.toml:229` and commit `4e51d50a`. Decision: the aliases keep those trailers resolvable.
- A-4: The old frame deployment has no consumer after the cutover. Status: decided D-3. Decision: the plan records that the separately deployed browser editor service is retired with the cutover. Its removal is an operations task outside this repository.
- A-5: Arbora enforces trust, elevation and tenancy; the page only shows the state. Status: resolved-by-fact `ARBORA-OPS-R995.3` and `ARBORA-OPS-R995.4`. Decision: no row of this spec decides trust.

## Decisions

- D-1: Rows for the unbuilt package and the unbuilt operations keep their specified shape. Status stays computed. Rejected: waiting for the package before writing the host rows. The cutover and the aliases must land in one reviewed change.
- D-2: The channel path is same-origin and relayed by the host. Rejected: a direct browser connection to arbora. It adds a second origin, and the one-door rule keeps every browser call on the host. The relay is needed. The host has no `/api/v1` WebSocket route today. Arbora issues the ticket (`ARBORA-OPS-R995.2`), so the relay only forwards the upgrade, the subprotocol and the frames.
- D-3: The cutover deletes the old frame rather than keeping a fallback. Rejected: a flag that keeps the frame for one release, because hard cutover leaves no legacy path.
- D-4: The IDE is a `nav-registry` route and not an `AppSurface`. Rejected: moving it under `/apps/ide`, because the route `/ide` and its navigation entry already exist and carry bookmarks.

## Gap sweep

- crud: n/a: the page reads and sends operations and stores no record of its own
- consumers: OVERSTORY-IDE-R001.5
- config: OVERSTORY-IDE-R001.7
- docs: OVERSTORY-IDE-R001.2
- observability: OVERSTORY-IDE-R001.1
- security-privacy: OVERSTORY-IDE-R001.1
- performance: n/a: the editor budgets belong to the arbora-ide package. This spec only keeps the editor out of the shell bundle (plan Build contract)
- deploy: OVERSTORY-IDE-R001.2
- non-goals: n/a: the page adds no WebMCP tool set and no extension host. It adds no direct host connection and no offline store. The package and the other interfaces own those (decided D-4).

## Contradictions

- same-repo: C-1 below
- cross-repo-index: C-2 below
- constitution: none found. `R-I` holds because the page sends operations only through `callServed`. `R-IV` binds apps, not this route (decided D-4).
- ecosystem-boundaries: C-3 below
- C-1: `OVERSTORY-API-R012.11` listed `editor-context` in the allowed host routes, while `OVERSTORY-IDE-R001.2` deletes the route. Resolution: decided D-3. The row now omits it.
- C-2: The cross-repo ID index does not yet list `IDE-PACKAGE-R001.2` or `ARBORA-OPS-R995.1`, because the owning rows are written in parallel. Resolution: decided D-1.
- C-3: The boundaries table lists no `arbora-ide` row, so the import of `@knuckles-team/arbora-ide` by overstory has no row to cite. Resolution: decided D-1; the pipelines change adds the row in the same program.

## Alternatives

- Keep the embedded workbench frame and extend its bridge. Rejected: it has no touch layout. It is a second shell with a second sign-in. It contradicts the native goal.
- Poll the editor context on a timer. Rejected: the handle `context` event is exact and costs nothing between changes.
- Connect each stream straight from the browser to the workspace host. Rejected: the page holds a second credential in that design. The door does not admit the stream.
- Build the page as a hosted app under `/apps/ide`. Rejected: the route `/ide` and its navigation entry exist already.

## Review

- Author: spec author agent OV-IDE (overstory)
- Reviewer: reviewer-overstory
- R-1: The cutover list missed the `EditorCompatibilityPanel.tsx` entry in `src/lib/__tests__/nav-registry.test.ts` and the `workspace.ide` leaf and control entries of `leaf-census.json`. Row `R001.2` now deletes the first and re-points or deletes the others. Closed by: OVERSTORY-IDE-R001.2
- R-2: The bridge comment blocks and the `_latest_editor_context` store survived the list. Row `R001.2` names them, and the cutover test scans tracked files outside `specs/`. Closed by: OVERSTORY-IDE-R001.2
- R-3: `OP_NOT_ALLOWED` is not in the design taxonomy. It is an existing overstory transport code, and `R001.1` and the contract now say it keeps its meaning. Closed by: OVERSTORY-IDE-R001.1
- R-4: Long sentences in `R001.1`, `R001.2`, `R001.5` and `R001.8`, and a product name in the nav blurb text. The rows are split into shorter sentences and name no product. Closed by: OVERSTORY-IDE-R001.5
- R-5: A-4 and `R001.2` disagreed on who tears down the old service. `R001.2` now says this repository drops the origin and settings and that the teardown is an operations task. Closed by: decided D-3
- R-6: `R001.3` refused `HOST_ORIGIN_REFUSED` for a wrong bundle version. The package emits `HOST_CONTRACT_UNSUPPORTED` for that case (`IDE-PACKAGE-R003.4`) and `HOST_ORIGIN_REFUSED` only for an undeclared origin in the embed page. Closed by: OVERSTORY-IDE-R001.3
- R-7: The channel route was singular and the row ignored the ticket. Arbora serves `/api/v1/workspaces/{id}/channel/{kind}` and the upgrade presents `arbora.channel.<channel_id>` as its subprotocol (`ARBORA-OPS-R995.2`). Closed by: OVERSTORY-IDE-R001.1
- R-8: The host contract lists the events `detach` and `confirm`, the platform kinds, the actions and `workspace.changeset.list`, and no row used them. The rows and contracts now name each. Closed by: OVERSTORY-IDE-R001.3, OVERSTORY-IDE-R001.4, OVERSTORY-IDE-R001.6
- R-9: `OVERSTORY-API-R012.11` still listed `editor-context` as allowed. The row is edited in the same commit. Closed by: OVERSTORY-IDE-R001.2
- R-10: The contract omitted `PATH_ESCAPE`, `FILE_NOT_FOUND`, `FILE_TOO_LARGE`, `CHANNEL_STATE_ILLEGAL`, `HOST_CONTRACT_UNSUPPORTED` and `RECORD_INVALID`. Closed by: OVERSTORY-IDE-R001.1
- R-11: `HOST_CONTRACT_MAJOR` sits in the package file `src/embed/host.ts`, and the `./ide` entry point does not list it. The row names the published constant and the package owner exports it from `./ide`. Closed by: decided D-1
- R-12: wording pass: long sentences, one person form, one modal hedge and one term cluster rewritten. Meaning unchanged. Closed by: wording pass of OVERSTORY-IDE-R001
- The review verified all 36 grounding cites, all 14 aliases and the absence of dangling `R001.4` or `R034` text in `specs/` and `.config`. No finding there.
