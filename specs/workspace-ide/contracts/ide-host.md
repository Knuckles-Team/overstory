# Contract: the editor package that the overstory page hosts

Seam between the `@knuckles-team/arbora-ide` package and the overstory `/ide` page.

Provider: arbora-ide IDE-PACKAGE-R001.2
Provider: arbora-ide IDE-PACKAGE-R003.1
Provider: arbora-ide IDE-PACKAGE-R003.2
Provider: arbora-ide IDE-PACKAGE-R003.3
Provider: arbora-ide IDE-PACKAGE-R003.4
Consumer: overstory OVERSTORY-IDE-R001.1
Consumer: overstory OVERSTORY-IDE-R001.3

## Wire shape

- The page calls `mountIde(container, options): IdeHandle` from `@knuckles-team/arbora-ide/ide`. The options are `source: WorkspaceSource`, `shell?: ShellBridge`, `layout?: 'auto' | 'wide' | 'compact'`, `keymap?`, `platform?` and `viewers?`. The page sets `platform.kind` to `web`. The kinds are `web`, `desktop` and `phone`.
- The handle offers `open(path)`, `dispatch(action)`, `getState()`, `on('context' | 'dirty' | 'review' | 'connection' | 'detach' | 'confirm', fn)` and `dispose()`. `dispose` closes the source, so the page never closes it.
- The source takes an injected transport with `invoke(op, params)` and `openChannel(kind, params)`. The page builds the transport over `callServed`. The page and the transport hold no credential.
- The page declares the design tokens, the reserved shortcuts and the expected bundle version through the host embedding of `IDE-PACKAGE-R003`. The page sends the actions `theme`, `review.open` and `connection.update` through `handle.dispatch`. `window.arboraIde` belongs to the embed page and the page does not use it. The editor never swallows a reserved shortcut. Two presses of Escape move focus to the shell.
- The page supplies a `ShellBridge` that declares only the capabilities a browser has. Each absent capability has one declared fallback.
- In the sandbox the page mounts `createDemoSource()` from `@knuckles-team/arbora-ide/source`. Every element carries the label `demo`.

## Refusal codes

- `HOST_CONTRACT_UNSUPPORTED`: the major of the expected bundle version differs from `HOST_CONTRACT_MAJOR`. The page mounts no editor.
- `HOST_ORIGIN_REFUSED`: the embed page refuses an origin the host did not declare. The overstory page sets no `allowedOrigins` and never meets it.
- `SHELL_CAPABILITY_ABSENT`: a request needs a shell capability the page did not declare.
- `OP_NOT_ALLOWED` and `CHANNEL_KIND_UNKNOWN`: from the page transport, for an operation or channel kind that the package does not list. `OP_NOT_ALLOWED` is the existing overstory transport code and keeps its meaning.

## Authoritative types

The package exports `mountIde`, `IdeHandle`, `WorkspaceSource`, `ShellBridge` and the closed records of `IDE-PACKAGE-R002.1`. The package file `source/operations.json` lists the operations that the transport allows.

## Test vectors

`src/lib/ide/__tests__/transport.test.ts` and `src/lib/ide/__tests__/host-embedding.test.ts` in overstory. The package holds the matching vectors in its own tests.
