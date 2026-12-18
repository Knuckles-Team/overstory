// spec: OVERSTORY-IDE-R001.1
// spec: OVERSTORY-IDE-R001.3
// spec: OVERSTORY-IDE-R001.4
// spec: OVERSTORY-IDE-R001.5
// spec: OVERSTORY-IDE-R001.6
// spec: OVERSTORY-IDE-R001.7
/**
 * @file IdePage.tsx
 * @description The native `/ide` page. It hosts the `@knuckles-team/arbora-ide` editor in this origin through one
 * transport over `callServed`; it holds no token, no cookie value and no secret path, and the editor imports nothing
 * from this repository. The page owns the picker and status line, the trust and elevation notices, the theme and
 * shortcut routing, and the assistant context. The editor owns every buffer, terminal and review view.
 */
import '@knuckles-team/arbora-ide/ide/ide.css'
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { mountIde, type IdeHandle } from '@knuckles-team/arbora-ide/ide'
import { createArboraSource, createDemoSource, WorkspaceCapabilitiesSchema } from '@knuckles-team/arbora-ide/source'
import type { WorkspaceCapabilities, WorkspaceSource } from '@knuckles-team/arbora-ide/source'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { callServed } from '@/lib/arbora-api/served'
import { cspNonce } from '@/lib/csp-nonce'
import { useIdentity } from '@/lib/auth'
import {
  bindHostEnvironment,
  checkHostContract,
  contractUnsupportedText,
  mountEmbedding,
} from '@/lib/ide/host-embedding'
import { contributionFor, EMPTY_IDE_CONTEXT, nextContextState, type IdeContextEvent } from '@/lib/ide/page-context'
import { PAGE_INITIAL, pageReduce, type PageEvent, type PageState } from '@/lib/ide/machines'
import { refusalText } from '@/lib/ide/refusal-text'
import { isIdeSandbox } from '@/lib/ide/sandbox'
import { browserShell } from '@/lib/ide/shell'
import { createIdeTransport, type IdeRefusal } from '@/lib/ide/transport'
import type { PickedWorkspace } from '@/lib/ide/workspace-record'
import { usePageContextPublisher } from '@/lib/page-context'
import { ElevationNotice, needsElevationNotice } from './ElevationNotice'
import { TrustPrompt, useTrustFlow } from './TrustPrompt'
import { WorkspacePicker } from './WorkspacePicker'
import { WorkspaceFacts, WorkspaceStatus } from './WorkspaceStatus'

/** The operations whose refusal belongs to the assistant context, not to the elevation notice. */
const CONTEXT_OPERATIONS = new Set(['workspace.context.set', 'workspace.context.get'])

function pageStep(state: PageState, event: PageEvent): PageState {
  return pageReduce(state, event).state
}

function contextReducer(state: typeof EMPTY_IDE_CONTEXT, event: IdeContextEvent) {
  return nextContextState(state, event)
}

export function IdePage() {
  const sandbox = isIdeSandbox()
  const { identity } = useIdentity()
  const contract = useMemo(() => checkHostContract(), [])
  const [workspace, setWorkspace] = useState<PickedWorkspace | null>(null)
  const [caps, setCaps] = useState<WorkspaceCapabilities | null>(null)
  const [page, dispatchPage] = useReducer(pageStep, PAGE_INITIAL)
  const [trust, dispatchTrust] = useTrustFlow()
  const [notice, setNotice] = useState<string | null>(null)
  const [reviewing, setReviewing] = useState<{ draftId: string; hunks: number } | null>(null)
  const [context, applyContext] = useReducer(contextReducer, EMPTY_IDE_CONTEXT)
  const container = useRef<HTMLDivElement>(null)
  const handleRef = useRef<IdeHandle | null>(null)

  usePageContextPublisher(useMemo(() => contributionFor(context), [context]))

  // The host handshake: the contract major decides whether anything mounts at all.
  useEffect(() => {
    if (!contract.ok) dispatchPage({ type: 'ContractChecked', ok: false })
    else dispatchPage(sandbox ? { type: 'SandboxEntered' } : { type: 'ContractChecked', ok: true })
  }, [contract.ok, sandbox])

  const opened = useCallback(
    (record: PickedWorkspace | null) => {
      setWorkspace(record)
      setCaps(null)
      setNotice(null)
      setReviewing(null)
      dispatchTrust({ type: 'Cleared' })
      if (record?.trust === 'Untrusted') dispatchTrust({ type: 'WorkspaceUntrusted' })
    },
    [dispatchTrust],
  )

  // Read the served capabilities of the opened workspace: keybinding profiles and reserved chords.
  const workspaceId = workspace?.id
  const reading = page.kind === 'Reading'
  useEffect(() => {
    if (!reading || !workspaceId) return
    let current = true
    void callServed('workspace.capabilities.get', { workspace_id: workspaceId }, WorkspaceCapabilitiesSchema).then(
      (reply) => {
        if (!current) return
        if (reply.kind === 'ready') setCaps(reply.result)
        // A denied read mounts no editor; a missing answer keeps the default profile.
        dispatchPage(
          reply.kind === 'denied' ? { type: 'CapabilitiesDenied', code: reply.code } : { type: 'CapabilitiesRead' },
        )
      },
    )
    return () => {
      current = false
    }
  }, [reading, workspaceId])

  const mountable = page.kind === 'Mounted'

  // A grant that the host accepted makes the workspace trusted on the page too.
  useEffect(() => {
    if (trust.kind === 'Trusted') setWorkspace((current) => (current ? { ...current, trust: 'Trusted' } : current))
  }, [trust.kind])

  useEffect(() => {
    const target = container.current
    if (!mountable || !target) return
    const transport = createIdeTransport({
      onRefusal: (reply) => {
        if (CONTEXT_OPERATIONS.has(reply.op)) applyContext({ type: 'refused', code: reply.code })
        else if (needsElevationNotice(reply))
          dispatchTrust({ type: 'ElevationRefused', code: reply.code, planRef: reply.planRef })
        else setNotice(refusalText(reply.code))
      },
    })
    // The sandbox mounts the in-memory demo source and never builds a live one.
    const source: WorkspaceSource = sandbox ? createDemoSource() : createArboraSource(transport)
    const handle = mountIde(target, {
      source,
      shell: browserShell(),
      layout: 'auto',
      ...mountEmbedding(caps),
      // The editor puts its style elements under this nonce, so the strict style policy holds.
      ...{ cspNonce: cspNonce() },
      ...(sandbox || !workspaceId ? {} : { workspaceId }),
    })
    handleRef.current = handle
    const unbind = bindHostEnvironment(target, handle)
    // `detach` is ignored: a browser has no second window. `confirm` stays with the editor's own dialog.
    const offContext = handle.on('context', ({ context: next }) => {
      applyContext({ type: 'context', context: next })
    })
    const offReview = handle.on('review', (draft) => {
      setReviewing({ draftId: draft.draft_id, hunks: draft.hunk_count })
    })
    return () => {
      offContext()
      offReview()
      unbind()
      handleRef.current = null
      handle.dispose()
    }
  }, [mountable, sandbox, workspaceId, caps, dispatchTrust])

  const openDraft = useCallback((draftId: string) => {
    handleRef.current?.dispatch({ type: 'review.open', draft: draftId })
  }, [])

  const promptShown =
    !sandbox &&
    workspace?.trust === 'Untrusted' &&
    ['Prompting', 'Deciding', 'Failed', 'Declined', 'ElevationNeeded'].includes(trust.kind)
  const elevation: IdeRefusal | null =
    trust.kind === 'ElevationNeeded'
      ? {
          op: '',
          kind: trust.planRef ? 'pending' : 'denied',
          code: trust.code,
          planRef: trust.planRef,
          consoleUrl: trust.planRef ? `/console/confirm/${trust.planRef}` : null,
        }
      : null

  return (
    <div className="flex flex-col gap-3">
      <Card>
        <CardHeader className="py-3">
          {sandbox ? (
            <div className="flex items-center gap-2 text-sm">
              <Badge variant="secondary">demo</Badge>
              <span>A read-only in-memory workspace. No terminal, task or port is offered.</span>
            </div>
          ) : (
            <WorkspacePicker principal={identity.userKey} onOpened={opened} onEvent={dispatchPage} />
          )}
        </CardHeader>
      </Card>

      {!sandbox && workspace && <WorkspaceStatus workspace={workspace} onReview={openDraft} />}
      {sandbox && (
        <WorkspaceFacts
          workspace={{ repository: 'demo', branch: 'demo', location: 'local', state: 'Ready', trust: 'Trusted' }}
        />
      )}

      {page.kind === 'Unsupported' && (
        <p role="alert" className="text-sm text-destructive">
          {contractUnsupportedText(contract)}
        </p>
      )}
      {page.kind === 'Refused' && (
        <p role="alert" className="text-sm text-destructive">
          {refusalText(page.code)}
        </p>
      )}
      {workspace && promptShown && (
        <TrustPrompt
          workspace={{
            id: workspace.id,
            repository: workspace.repository ?? workspace.id,
            location: workspace.location ?? 'unknown',
          }}
          state={trust}
          dispatch={dispatchTrust}
        />
      )}
      {elevation && <ElevationNotice refusal={elevation} />}
      {notice && !elevation && (
        <p role="status" className="text-sm text-muted-foreground">
          {notice}
        </p>
      )}
      {context.note && (
        <p role="status" className="text-sm text-muted-foreground">
          {context.note}
        </p>
      )}
      {reviewing && (
        <p role="status" className="text-sm">
          Reviewing draft {reviewing.draftId} ({reviewing.hunks} hunks).
        </p>
      )}

      <Card className="h-[calc(100vh-14rem)] min-h-[32rem] overflow-hidden p-0">
        <CardContent className="h-full p-0">
          <div ref={container} className="h-full" data-testid="ide-container" />
        </CardContent>
      </Card>
    </div>
  )
}
