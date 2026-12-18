// spec: OVERSTORY-IDE-R001.6
import { useEffect, useState } from 'react'
import { ChangesetListSchema, type DraftChangeset } from '@knuckles-team/arbora-ide/source'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { callServed } from '@/lib/arbora-api/served'
import { refusalText } from '@/lib/ide/refusal-text'
import type { PickedWorkspace } from '@/lib/ide/workspace-record'

const NOT_AVAILABLE = 'not available'

/** The five facts of one served workspace record, with a missing field shown as not available. */
export function WorkspaceFacts({ workspace }: { workspace: Omit<PickedWorkspace, 'id'> }) {
  const facts: [string, string | undefined][] = [
    ['Repository', workspace.repository],
    ['Branch', workspace.branch],
    ['Location', workspace.location],
    ['State', workspace.state],
    ['Trust', workspace.trust],
  ]
  return (
    <dl className="flex flex-wrap gap-x-4 gap-y-1 text-sm" aria-label="Workspace status">
      {facts.map(([label, value]) => (
        <div key={label} className="flex items-center gap-1">
          <dt className="text-muted-foreground">{label}</dt>
          <dd>
            <Badge variant="outline">{value ?? NOT_AVAILABLE}</Badge>
          </dd>
        </div>
      ))}
    </dl>
  )
}

/**
 * The header of the IDE page: the five facts of the chosen workspace and the count of the caller's pending drafts. The
 * count comes from one `workspace.changeset.list` call. Choosing a draft asks the editor to open its review view.
 */
export function WorkspaceStatus({
  workspace,
  onReview,
}: {
  workspace: PickedWorkspace
  onReview: (draftId: string) => void
}) {
  const [drafts, setDrafts] = useState<DraftChangeset[] | null>(null)
  const [refusal, setRefusal] = useState<string | null>(null)

  useEffect(() => {
    let current = true
    setDrafts(null)
    setRefusal(null)
    void callServed('workspace.changeset.list', { workspace_id: workspace.id }, ChangesetListSchema).then((reply) => {
      if (!current) return
      if (reply.kind === 'ready') setDrafts(reply.result.drafts.filter((d) => d.state === 'Open'))
      else setRefusal(refusalText(reply.code))
    })
    return () => {
      current = false
    }
  }, [workspace.id])

  return (
    <Card>
      <CardContent className="flex flex-wrap items-center justify-between gap-2 py-3">
        <WorkspaceFacts workspace={workspace} />
        <div className="flex items-center gap-2 text-sm">
          {refusal ? (
            <span role="status">{refusal}</span>
          ) : drafts === null ? (
            <span role="status">Counting drafts.</span>
          ) : (
            <>
              <Badge variant="secondary">{drafts.length} pending drafts</Badge>
              {drafts.map((draft) => (
                <Button
                  key={draft.id}
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    onReview(draft.id)
                  }}
                >
                  Review {draft.reason || draft.id}
                </Button>
              ))}
            </>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
