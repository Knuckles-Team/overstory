/**
 * @file ApprovalsView.tsx
 * @description The requests that wait for a person's decision
 * (OVERSTORY-IDENTITY-R013). A row shows what is asked, by whom, why and until
 * when. A decision needs a reason. arbora decides whether this person may
 * decide; the page shows its answer and sends nothing by itself.
 */
import { useCallback, useEffect, useState } from 'react'
import { RefreshCw, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { StatusMessage } from '@/components/ui/status-message'
import { UnavailableNotice } from '@/components/ui/unavailable-notice'
import { ArboraApiError } from '@/lib/arbora-api/invoke'
import {
  BYPASS_OFF_COMMAND,
  approvalRefusal,
  bypassWarning,
  decideAnswers,
  decideApproval,
  listApprovals,
  readBypass,
  refusalOf,
  type ApprovalItem,
  type ApprovalRefusal,
  type DecideAnswers,
  type Decision,
} from '@/lib/approvals'

const REFRESH_MS = 5000
type QueueStatus = 'loading' | 'ready' | 'denied' | 'unavailable'

function Refusal({ refusal }: { refusal: ApprovalRefusal }) {
  return (
    <div role="alert" className="space-y-1 text-sm">
      <p>{refusal.text}</p>
      {refusal.link && (
        <a className="underline" href={refusal.link.href}>
          {refusal.link.label}
        </a>
      )}
    </div>
  )
}

/** What arbora says now about approving this request, before anything is sent. */
function useAnswers(approvalId: string): DecideAnswers | null {
  const [answers, setAnswers] = useState<DecideAnswers | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    decideAnswers(approvalId, controller.signal).then(setAnswers, () => {
      // Without the answer both buttons stay; the decision itself says why not.
      setAnswers(null)
    })
    return () => {
      controller.abort()
    }
  }, [approvalId])
  return answers
}

function ApprovalFacts({ item }: { item: ApprovalItem }) {
  return (
    <div className="min-w-0 space-y-1">
      <p className="font-medium break-words">{item.op ?? item.call?.name ?? 'Unnamed operation'}</p>
      <p className="text-sm text-muted-foreground break-all">Asked by {item.asked_by.id}</p>
      <p className="text-sm break-words">{item.why_asked}</p>
      {item.approvers_needed > 1 && (
        <p className="text-sm text-muted-foreground">Needs {item.approvers_needed} people</p>
      )}
      {item.expires_at_ms && (
        <p className="text-sm text-muted-foreground">Open until {new Date(item.expires_at_ms).toLocaleString()}</p>
      )}
      <p className="font-mono text-xs text-muted-foreground break-all">{item.approval_id}</p>
    </div>
  )
}

function ApprovalRow({ item, onDecided }: { item: ApprovalItem; onDecided: () => void }) {
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState<ApprovalRefusal | null>(null)
  const [reason, setReason] = useState('')
  const answers = useAnswers(item.approval_id)
  const approve = answers?.approve
  const foreseen =
    approve && !approve.allowed
      ? refusalOf(item.approval_id, { ...approve, code: approve.code ?? 'POLICY_DENIED' })
      : null
  const shown = refusal ?? foreseen

  const decide = async (decision: Decision) => {
    setBusy(true)
    try {
      await decideApproval(item, decision, reason.trim())
      setRefusal(null)
      toast.success(decision === 'approved' ? 'Approved' : 'Refused')
      onDecided()
    } catch (error) {
      setRefusal(approvalRefusal(item.approval_id, error))
    } finally {
      setBusy(false)
    }
  }
  const blocked = busy || !reason.trim()
  const inputId = `reason-${item.approval_id}`
  return (
    <li className="space-y-3 rounded-md border px-3 py-3">
      <ApprovalFacts item={item} />
      {item.call && (
        <details className="text-sm">
          <summary className="cursor-pointer">What will run</summary>
          <pre className="mt-2 max-h-64 overflow-auto rounded bg-muted p-2 text-xs whitespace-pre-wrap break-words">
            {JSON.stringify(item.call, null, 2)}
          </pre>
        </details>
      )}
      <div className="flex flex-wrap items-end gap-2">
        <label htmlFor={inputId} className="text-sm">
          Reason
        </label>
        <Input
          id={inputId}
          className="min-w-52 flex-1"
          maxLength={500}
          value={reason}
          onChange={(event) => {
            setReason(event.target.value)
          }}
        />
        <Button
          size="sm"
          variant="outline"
          disabled={blocked || approve?.allowed === false}
          onClick={() => {
            void decide('approved')
          }}
        >
          Approve
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={blocked || answers?.deny.allowed === false}
          onClick={() => {
            void decide('denied')
          }}
        >
          Refuse
        </Button>
      </div>
      {shown && <Refusal refusal={shown} />}
    </li>
  )
}

function useApprovalQueue() {
  const [items, setItems] = useState<ApprovalItem[]>([])
  const [status, setStatus] = useState<QueueStatus>('loading')
  const [refreshing, setRefreshing] = useState(false)
  const [warning, setWarning] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setRefreshing(true)
    // The warning is independent of the list: it stands also when the list could not be read.
    const bypass = readBypass().then(
      (answer) => {
        setWarning(bypassWarning(answer))
      },
      () => {
        setWarning(null)
      },
    )
    try {
      setItems(await listApprovals())
      setStatus('ready')
    } catch (error) {
      setStatus(error instanceof ArboraApiError && error.status === 403 ? 'denied' : 'unavailable')
    } finally {
      await bypass
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
    const id = setInterval(() => {
      void refresh()
    }, REFRESH_MS)
    return () => {
      clearInterval(id)
    }
  }, [refresh])

  return { items, status, refreshing, warning, refresh }
}

export default function ApprovalsView() {
  const { items, status, refreshing, warning, refresh } = useApprovalQueue()
  return (
    <div className="space-y-4 p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-2xl font-semibold">
          <ShieldCheck className="h-6 w-6" aria-hidden /> Approvals
        </h2>
        <Button
          variant="outline"
          size="sm"
          disabled={refreshing}
          onClick={() => {
            void refresh()
          }}
        >
          <RefreshCw className="mr-2 h-4 w-4" aria-hidden /> Refresh
        </Button>
      </div>
      {warning && (
        <div role="alert" className="rounded-md border border-destructive p-3 text-sm">
          <p className="font-semibold">{warning}</p>
          <p>This command ends it where arbora is installed:</p>
          <code className="block text-xs break-all">{BYPASS_OFF_COMMAND}</code>
        </div>
      )}
      <Card>
        <CardHeader>
          <CardTitle>Waiting for a decision</CardTitle>
          <CardDescription>
            Read what will run and give a reason. For a request of your own, arbora may ask you to sign in again.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {status === 'unavailable' && <UnavailableNotice what="The approval queue" />}
          {status === 'denied' && (
            <p role="alert" className="text-sm">
              Your account may not see approvals. An administrator can give it the scope <code>approvals:read</code>.
            </p>
          )}
          {status === 'ready' && items.length === 0 && <StatusMessage status="empty" label="No pending approvals." />}
          {status === 'ready' && items.length > 0 && (
            <ul className="space-y-2">
              {items.map((item) => (
                <ApprovalRow
                  key={item.approval_id}
                  item={item}
                  onDecided={() => {
                    void refresh()
                  }}
                />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
