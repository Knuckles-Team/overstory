# OVERSTORY-IDE — Implementation plan

Governing spec: [spec.md](spec.md). Rows: [requirements.md](requirements.md).

## Summary

The `/ide` page calls `mountIde` from `@knuckles-team/arbora-ide/ide` with a source whose transport sends each `workspace.*` operation through `callServed`. The transport opens each stream as a same-origin WebSocket at the arbora channel endpoint. First `workspace.channel.open` returns a ticket. The upgrade presents the ticket as its subprotocol. The page keeps the trust and elevation notices. It feeds page-context from the editor context event. It mounts the labelled demo workspace in the sandbox. The cutover deletes the embedded frame, its origin setting, the context polling and the bridge store. The same cutover retires the private deployment of the old embedded server. The separately deployed browser editor service has no consumer after it. No environment keeps a frame origin for it.

## Technical Context

- **Language/Version**: TypeScript 6.0 (strict) with React 19 in the browser; Python 3.14 with FastAPI in the host
- **Primary Dependencies**: `@knuckles-team/arbora-ide` (the package pins the editor core, the terminal emulator and the grammars), `zod` 4.6, `vite` 8, `vitest` 5, `@playwright/test`. FastAPI in the host for the channel relay
- **Storage**: N/A: the page keeps the chosen workspace identifier in session storage only. Durable state lives in the workspace host and the engine
- **Testing**: Vitest under `src/**/__tests__/`, node tests under `scripts/`, Playwright under `e2e/`, pytest under `agent/overstory/__tests__/`
- **Target Platform**: Evergreen desktop and phone browsers; the overstory FastAPI host
- **Project Type**: web application (React page shell plus Python host)
- **Performance Goals**: the editor and its parts load only in the `/ide` route chunk. The shell bundle holds none of them. The package budgets apply to the editor
- **Constraints**: the browser never holds a token. Only operations in the package list pass. No frame, no polling, no second shell
- **Scale/Scope**: 1 route, 1 transport, 1 channel relay, 2 notices, 1 picker, 1 sandbox flag, the cutover deletions

## Constitution Check

- `R-I` The browser shows; arbora decides: pass. The page sends operations through `callServed` and decides nothing. Trust and elevation stay with the workspace host and arbora.
- R-II No fabricated data in the interface: pass. A failed read shows an error state; only the explicit sandbox shows the labelled demo workspace.
- R-III The frontend type-checks, lints and builds: pass. Each row names its test and the build proof.
- R-IV The full operator surface is WebMCP: pass with a note. The IDE is a `nav-registry` route and not an `AppSurface`. R-IV binds the apps and not this page. The editor `dispatch(action)` is the one action seam. A WebMCP tool set over it is out of scope (see the non-goals item in `research.md`).
- R-V The city engine belongs to arbora-city: pass. This spec adds no city code.

## Project Structure

```text
src/components/ide/IdePage.tsx             (new)     mount and dispose, source choice
src/components/ide/TrustPrompt.tsx         (new)
src/components/ide/ElevationNotice.tsx     (new)
src/components/ide/WorkspacePicker.tsx     (new)
src/components/ide/WorkspaceStatus.tsx     (new)
src/lib/ide/transport.ts                   (new)     ArboraTransport over callServed
src/lib/ide/channel.ts                     (new)     same-origin WebSocket channels
src/lib/ide/host-embedding.ts              (new)     tokens and reserved shortcuts
src/lib/ide/page-context.ts                (new)     event to PageContextContribution
src/lib/ide/sandbox.ts                     (new)     isIdeSandbox
src/lib/nav-registry.ts                    (edit)    workspace.ide element and blurb
agent/overstory/workspace_channel.py       (new)     WebSocket upgrade relay
scripts/ide-cutover.test.mjs               (new)
e2e/ide-served.spec.ts, .config.ts         (new)
src/components/views/WorkspaceIDEView.tsx  (delete)
src/components/views/EditorCompatibilityPanel.tsx, src/lib/editor-compat.ts  (delete)
EditorContext and getEditorContext in src/lib/api.ts  (delete)
/api/enhanced/editor-context in agent/overstory/api_extensions.py, auth_policy.py  (delete)
```

## Phase 0: Research

[research.md](research.md) holds the unknowns and their resolutions. They cover the editor package, the channel path through the host and the frame policy.

## Phase 1: Design

- **Owner.** This repository owns the page, the transport, the notices, the relay and the cutover. The `arbora-ide` package owns the editor, the source contract and the shell bridge. Arbora owns the operations, the scopes and the channel endpoint.
- **Cohesion.** The mount, the transport and the page-context mapping change when the package API changes. The relay and the frame policy change with the host.
- **Dependency direction.** The page depends on the package; the package depends on nothing in this repository. The transport depends on `callServed`.
- **Interface depth.** `ArboraTransport` hides the served call path and the channel relay. `IdeHandle` hides the editor. The page has two call sites of the package: `mountIde` and the source constructors.
- **Special cases.** One: the sandbox mounts the demo source. No other branch picks a source.
- **State.** The page holds the handle and the chosen workspace identifier. The connection lifecycle belongs to the package source. Workspace trust is kept by the host and the engine, never in the browser.
- **Environment.** `VITE_IDE_SANDBOX` is the only build flag. `VITE_IDE_ORIGIN` is deleted. The channel path is `/api/v1/workspaces/{id}/channel/{kind}`. Secrets stay out of every response, log, trace and error of this spec. The transport adds no credential to a message. The relay logs the workspace identifier, the kind and the frame count only. No row returns a secret path or file content in an error.

## Phase 2: Task approach

Land the package dependency and the transport first. Then land the page and the host embedding. Then land the trust, context, picker and sandbox rows. Then land the cutover deletions, then the served proof. The cutover lands in the change that lands `R001.1`. So no build has two editors.

### Amendments

#### 2026-12-17: the remote editor compatibility rows retire

The application surface spec held two remote editor compatibility rows, each with six children. They described compatibility of the embedded frame with extensions and keyboard shortcuts. This change deletes them from `specs/arbora-app-surface`. The browser no longer embeds a second editor. `workspace.capabilities.get` (`ARBORA-OPS-R946.6`) replaces the compatibility manifest. Exact aliases in `.config/spec-aliases.toml` map each deleted ID to the row here. Both parents map to `R001`. The model rows and the wiring rows map to `R001.1`. The behaviour rows map to `R001.3`. The refusal rows map to `R001.4`. The evidence rows map to `R001.6`. The served acceptance rows map to `R001.8`. The allowed-route sentence of `OVERSTORY-API-R012.11` no longer lists the editor-context route. The same change that adds this family edits that row.

## Complexity Tracking

none

## Build contract

Gates: `pnpm run typecheck`, `pnpm run lint`, `pnpm test`, `pnpm build`, `pytest`, `pipelines-hook spec-standard`. The organization limits apply. The `/ide` route chunk holds the editor and its parts; the shell chunk holds none.

## Production caller chain

`/ide` -> `src/lib/nav-registry.ts` route `workspace.ide` -> `IdePage` -> `mountIde` (`@knuckles-team/arbora-ide/ide`) -> `createIdeTransport` -> `callServed` (`src/lib/arbora-api/served.ts`) -> `invoke` -> arbora `workspace.*`. Streams: `openChannel` -> same-origin WebSocket -> `agent/overstory/workspace_channel.py` -> arbora `GET /api/v1/workspaces/{id}/channel/{kind}` -> the workspace host. Assistant: handle `context` event -> `usePageContextPublisher` (`src/lib/page-context.tsx`). Obsolete paths deleted by `R001.2`: the frame in `src/components/views/WorkspaceIDEView.tsx` (the `IDE_ORIGIN` constant, the `EDITOR_CONTEXT_POLL_MS` timer), `api.getEditorContext` in `src/lib/api.ts` and `/api/enhanced/editor-context` in `agent/overstory/api_extensions.py`.

## Cross-repo seams

- `IDE-PACKAGE-R001.2` and `IDE-PACKAGE-R003.1` to `R003.4` provide the mount, the host embedding and the shell bridge that `R001.1` and `R001.3` consume. Contract: [contracts/ide-host.md](contracts/ide-host.md).
- `ARBORA-OPS-R946.1` to `ARBORA-OPS-R946.6` provide the operations, the channel endpoint, the exec rights, the anonymous refusal, the context operations and the capabilities read. `R001.1`, `R001.4`, `R001.5`, `R001.6` and `R001.7` consume them. Contract: [contracts/workspace-operations.md](contracts/workspace-operations.md).
