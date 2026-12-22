# OVERSTORY-IDE — Native IDE

Owner: overstory. Cross-repo IDs: `IDE-PACKAGE-R001.2`, `IDE-PACKAGE-R003.1`, `IDE-PACKAGE-R003.2`, `IDE-PACKAGE-R003.3`, `IDE-PACKAGE-R003.4`, `ARBORA-OPS-R946.1`, `ARBORA-OPS-R946.2`, `ARBORA-OPS-R946.3`, `ARBORA-OPS-R946.4`, `ARBORA-OPS-R946.5`, `ARBORA-OPS-R946.6`.
Public provenance: this specification. All required detail is below.

## Delivery mapping

Component: Native IDE
Part: webui.ide — Native IDE
Depends-on: IDE-PACKAGE-R001.2, ARBORA-OPS-R946.1, ARBORA-OPS-R946.5

## Outcome

The `/ide` page is a native editor, not a frame. It hosts the `@knuckles-team/arbora-ide` package, the same editor that axil and understory host. Overstory keeps the page shell, the transport over `callServed`, the trust and elevation notices, the page-context feed and the sandbox demo. The embedded browser editor frame, its origin setting and its context polling are deleted. The editor reaches workspaces only through arbora's served operations and one admitted channel endpoint.

## User Scenarios & Testing

### User Story 1 - Open a workspace and edit in the browser (Priority: P1)

An operator opens the IDE, picks a workspace and edits a file with diagnostics, search and review. They want one place to build, without a second sign-in or a second shell.

**Acceptance Scenarios**:

1. **Given** a signed-in operator, **When** they pick a workspace in `/ide`, **Then** the header shows repository, branch, location, state and trust. The editor opens its files.
2. **Given** an open file, **When** the operator saves a stale copy, **Then** the page shows the `FILE_CONFLICT` state and overwrites nothing.
3. **Given** the editor has focus, **When** the operator presses a reserved shell shortcut, **Then** the shell handles it.

### User Story 2 - Trust the workspace and let the assistant help (Priority: P1)

An operator must decide whether a workspace may run processes. The assistant sees the open file and proposes changes as a draft they review.

**Acceptance Scenarios**:

1. **Given** an untrusted workspace, **When** the operator opens a terminal, **Then** the page shows the trust prompt. It starts no process.
2. **Given** a foreign workspace, **When** the operator opens a terminal, **Then** the page shows the elevation notice. The notice links to the exact plan.
3. **Given** a selection in the editor, **When** the operator asks the assistant, **Then** the page-context envelope holds the selection. The answer opens the review view.

### User Story 3 - Try the IDE without an account (Priority: P2)

A visitor in the local sandbox sees a labelled demo workspace and learns what the IDE does. The demo has no process and no backend authority.

**Acceptance Scenarios**:

1. **Given** the sandbox build, **When** the visitor opens `/ide`, **Then** the page mounts the demo workspace and sends no workspace request.
2. **Given** an anonymous visitor on a normal build, **When** the page asks for a workspace, **Then** arbora refuses with `WORKSPACE_ANONYMOUS_REFUSED`. The page shows the worded state.

### User Story 4 - The cutover leaves no second editor (Priority: P2)

A maintainer finds one editor path. The old frame, its origin and the retired rows are gone, and old trailers still resolve.

**Acceptance Scenarios**:

1. **Given** the cutover commit, **When** the spec gates run, **Then** no `OVERSTORY-APPS-R001.4` or `OVERSTORY-APPS-R034` row remains. Each old ID resolves through an alias.
2. **Given** the built host, **When** it serves `/ide`, **Then** the frame policy names no editor origin.

### Edge Cases

- A build without the package operation list refuses every workspace call with `OP_NOT_ALLOWED`.
- A failed live read shows an error state, never the demo workspace.
- A channel kind that the package does not list is refused before any request leaves the page.
- A workspace of another tenant answers `WORKSPACE_NOT_FOUND`, the same as a workspace that does not exist.
- A selection of a secret-looking path is withheld from the assistant context with `CONTEXT_WITHHELD`.

## Requirements

- **FR-001**: The `/ide` route mounts and disposes the package editor with one call each, over one transport. Rows: `OVERSTORY-IDE-R001`, `OVERSTORY-IDE-R001.1`.
- **FR-002**: The embedded frame, its origin, the polling and the bridge store are deleted, with one alias per retired row. Rows: `OVERSTORY-IDE-R001.2`.
- **FR-003**: Theme tokens and reserved shortcuts reach the editor. Rows: `OVERSTORY-IDE-R001.3`.
- **FR-004**: Trust and elevation use the existing approvals flow. Rows: `OVERSTORY-IDE-R001.4`.
- **FR-005**: The assistant reads the editor through page-context and a proposal opens the review view. Rows: `OVERSTORY-IDE-R001.5`.
- **FR-006**: The operator picks a workspace and sees its repository, branch, location, state and trust. Rows: `OVERSTORY-IDE-R001.6`.
- **FR-007**: The sandbox mounts the labelled demo workspace and nothing else. Rows: `OVERSTORY-IDE-R001.7`.
- **FR-008**: One browser journey proves the page and its five refusals. Rows: `OVERSTORY-IDE-R001.8`.

## Success Criteria

- **SC-001**: Zero files, settings or routes of the embedded frame remain after the cutover. Rows: `OVERSTORY-IDE-R001.2`.
- **SC-002**: Zero operations outside the package list leave the page. Rows: `OVERSTORY-IDE-R001.1`.
- **SC-003**: A context event updates the assistant context with zero timers. Rows: `OVERSTORY-IDE-R001.5`.
- **SC-004**: Five of five refusals show their worded state in the served journey. Rows: `OVERSTORY-IDE-R001.8`.

## Assumptions

- The package `@knuckles-team/arbora-ide` publishes the entry points `./ide`, `./source` and `./embed` (`IDE-PACKAGE-R001.1`) before `R001.1` lands.
- Arbora serves the `workspace.*` operations and the channel endpoint (`ARBORA-OPS-R946.1`, `ARBORA-OPS-R946.2`) before `R001.8` runs.
- The host relay (`R001.1`) forwards a WebSocket upgrade and its frames unchanged, and adds no credential.

## Why a new spec

The editor page is a capability that no overstory spec owns. The search `git grep -n -i "WorkspaceIDEView\|editor-context\|workbench\|VITE_IDE_ORIGIN\|overstory-bridge" -- specs` found only two sets of compatibility rows in `specs/arbora-app-surface`. They are `OVERSTORY-APPS-R001.4` with children `.1` to `.6`, and `OVERSTORY-APPS-R034` with children `.1` to `.6`. It also found their mentions in the plan, the test spec, the tasks, the research notes and `workspace-coverage.md`. Those rows only described compatibility of the embedded frame with extensions and shortcuts. They own no page. This spec replaces them. The cutover can delete them in one change. `.config/spec-aliases.toml` maps each deleted ID to the row here. The search `git grep -n "arbora-ide\|/ide" -- specs` found no other owner. The package hosting follows `OVERSTORY-CITYHOST`.

## Scope and interfaces

Owned: the `/ide` route and page, the transport over `callServed` and the channel relay, the trust and elevation notices. Also owned: the page-context feed, the workspace picker and status, the sandbox demo choice, the cutover and the served acceptance. Not owned: the editor, the source contract and the shell bridge (`arbora-ide`). Also not owned: the operations, scopes and the channel endpoint (arbora), and the workspace host (repository-manager). Contracts: [contracts/ide-host.md](contracts/ide-host.md) and [contracts/workspace-operations.md](contracts/workspace-operations.md).
