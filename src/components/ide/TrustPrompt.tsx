// spec: OVERSTORY-IDE-R001.4
import { useEffect, useReducer, useRef, type Dispatch } from 'react'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { callServed } from '@/lib/arbora-api/served'
import { TRUST_INITIAL, trustReduce, type TrustEvent, type TrustState } from '@/lib/ide/machines'
import { refusalText } from '@/lib/ide/refusal-text'

export interface TrustTarget {
  id: string
  repository: string
  location: string
}

/** The trust machine as a hook: one reducer, state the page can read, an illegal event keeps the state. */
export function useTrustFlow(): readonly [TrustState, Dispatch<TrustEvent>] {
  return useReducer((state: TrustState, event: TrustEvent) => trustReduce(state, event).state, TRUST_INITIAL)
}

/**
 * The one trust prompt of an untrusted workspace. It names the repository and the location and says what trust allows.
 * Its state is the trust machine's: a grant calls `workspace.trust.set` once, and a decline sends nothing because an
 * untrusted workspace stays untrusted. The host enforces the result and this page only shows it.
 */
export function TrustPrompt({
  workspace,
  state,
  dispatch,
}: {
  workspace: TrustTarget
  state: TrustState
  dispatch: Dispatch<TrustEvent>
}) {
  const inFlight = useRef(false)
  const granting = state.kind === 'Deciding'

  useEffect(() => {
    if (!granting || inFlight.current) return
    inFlight.current = true
    void callServed('workspace.trust.set', { workspace_id: workspace.id, event: 'Grant' }, z.unknown()).then(
      (reply) => {
        inFlight.current = false
        dispatch(reply.kind === 'ready' ? { type: 'Granted' } : { type: 'GrantRefused', code: reply.code })
      },
    )
  }, [granting, workspace.id, dispatch])

  return (
    <Card role="region" aria-label="Workspace trust">
      <CardHeader className="py-3">
        <CardTitle className="text-base">Trust this workspace?</CardTitle>
        <CardDescription>
          <span className="font-mono">{workspace.repository}</span> at the {workspace.location} location is not trusted
          yet. Trust lets the workspace run terminals, tasks and port forwards. Until then you can read and edit files
          only.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-2 pb-3">
        <Button
          size="sm"
          disabled={granting}
          onClick={() => {
            dispatch({ type: 'Grant' })
          }}
        >
          Trust this workspace
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={granting}
          onClick={() => {
            dispatch({ type: 'Decline' })
          }}
        >
          Keep it untrusted
        </Button>
        {state.kind === 'Failed' && (
          <p role="alert" className="text-sm text-destructive">
            {refusalText(state.code)}
          </p>
        )}
        {state.kind === 'Declined' && (
          <p role="status" className="text-sm text-muted-foreground">
            Kept untrusted. Files stay editable and nothing else runs.
          </p>
        )}
      </CardContent>
    </Card>
  )
}
