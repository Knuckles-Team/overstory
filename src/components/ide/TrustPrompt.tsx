// spec: OVERSTORY-IDE-R001.4
import { useState } from 'react'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { callServed } from '@/lib/arbora-api/served'
import { refusalText } from '@/lib/ide/refusal-text'

export interface TrustTarget {
  id: string
  repository: string
  location: string
}

/**
 * The one trust prompt of an untrusted workspace. It names the repository and the location and says what trust allows.
 * The operator grants or declines through `workspace.trust.set`; the host enforces the result and this page only shows it.
 */
export function TrustPrompt({
  workspace,
  onDecided,
}: {
  workspace: TrustTarget
  onDecided: (trusted: boolean) => void
}) {
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState<string | null>(null)

  async function decide(grant: boolean) {
    setBusy(true)
    setRefusal(null)
    const reply = await callServed(
      'workspace.trust.set',
      { workspace_id: workspace.id, event: grant ? 'Grant' : 'Revoke' },
      z.unknown(),
    )
    setBusy(false)
    // A decline that finds the workspace already untrusted is the answer the operator asked for.
    if (reply.kind === 'ready' || (!grant && reply.kind === 'error' && reply.code === 'WORKSPACE_STATE_ILLEGAL')) {
      onDecided(grant)
      return
    }
    setRefusal(refusalText(reply.code))
  }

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
          disabled={busy}
          onClick={() => {
            void decide(true)
          }}
        >
          Trust this workspace
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() => {
            void decide(false)
          }}
        >
          Keep it untrusted
        </Button>
        {refusal && (
          <p role="alert" className="text-sm text-destructive">
            {refusal}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
