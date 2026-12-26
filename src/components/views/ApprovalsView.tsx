/**
 * @file ApprovalsView.tsx
 * @description The requests that wait for a person's decision
 * (OVERSTORY-IDENTITY-R013). A row shows what is asked, by whom and until when.
 * arbora decides whether this person may approve; the page only says what is
 * missing. The code of a second factor lives in one input: it is sent once in
 * the request body and cleared before the answer arrives.
 */
import { useCallback, useEffect, useState, type SyntheticEvent } from 'react'
import { RefreshCw, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { StatusMessage } from '@/components/ui/status-message'
import { UnavailableNotice } from '@/components/ui/unavailable-notice'
import { api } from '@/lib/api'
import { ApiError } from '@/lib/api-validation'
import {
  BYPASS_OFF_COMMAND,
  approvalItem,
  approvalRefusal,
  bypassWarning,
  normalizedCode,
  type ApprovalItem,
  type ApprovalRefusal,
  type Decision,
} from '@/lib/approvals'

const REFRESH_MS = 5000
type QueueStatus = 'loading' | 'ready' | 'denied' | 'unavailable'

function ApprovalRow({ item, onDecided }: { item: ApprovalItem; onDecided: () => void }) {
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState<ApprovalRefusal | null>(null)
  const [code, setCode] = useState('')

  const decide = async (decision: Decision, secondFactor?: string) => {
    setBusy(true)
    setCode('')
    try {
      await api.grantFleetApproval(item.id, decision, secondFactor)
      setRefusal(null)
      toast.success(decision === 'approved' ? 'Approved' : 'Denied')
      onDecided()
    } catch (error) {
      setRefusal(approvalRefusal(error))
    } finally {
      setBusy(false)
    }
  }
  const sendCode = (event: SyntheticEvent) => {
    event.preventDefault()
    void decide('approved', normalizedCode(code))
  }
  const inputId = `second-factor-${item.id}`
  return (
    <li className="space-y-3 rounded-md border px-3 py-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="font-medium break-words">{item.operation}</p>
          {item.proposer && <p className="text-sm text-muted-foreground break-all">Asked by {item.proposer}</p>}
          {item.expiresAt && (
            <p className="text-sm text-muted-foreground">Open until {item.expiresAt.toLocaleString()}</p>
          )}
          <p className="font-mono text-xs text-muted-foreground break-all">{item.id}</p>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => {
              void decide('approved')
            }}
          >
            Approve
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={busy}
            onClick={() => {
              void decide('denied')
            }}
          >
            Deny
          </Button>
        </div>
      </div>
      {item.details && (
        <details className="text-sm">
          <summary className="cursor-pointer">What will run</summary>
          <pre className="mt-2 max-h-64 overflow-auto rounded bg-muted p-2 text-xs whitespace-pre-wrap break-words">
            {item.details}
          </pre>
        </details>
      )}
      {refusal && (
        <div role="alert" className="space-y-2 text-sm">
          <p>{refusal.text}</p>
          {refusal.command && <code className="block text-xs break-all">{refusal.command}</code>}
        </div>
      )}
      {refusal?.asksForCode && (
        <form onSubmit={sendCode} className="flex flex-wrap items-end gap-2">
          <label htmlFor={inputId} className="text-sm">
            Code from your authenticator, or a recovery code
          </label>
          <Input
            id={inputId}
            className="w-52"
            autoComplete="one-time-code"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={32}
            value={code}
            onChange={(event) => {
              setCode(event.target.value)
            }}
          />
          <Button type="submit" size="sm" disabled={busy || !normalizedCode(code)}>
            Approve with this code
          </Button>
        </form>
      )}
    </li>
  )
}

export default function ApprovalsView() {
  const [items, setItems] = useState<ApprovalItem[]>([])
  const [status, setStatus] = useState<QueueStatus>('loading')
  const [refreshing, setRefreshing] = useState(false)
  const [warning, setWarning] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setRefreshing(true)
    try {
      const answer = await api.getFleetApprovals()
      setWarning(bypassWarning(answer.bypass))
      // arbora answers an empty list with a note when it could not read the queue.
      if (answer.note) {
        setStatus('unavailable')
        return
      }
      setItems(answer.pending.flatMap((raw) => approvalItem(raw) ?? []))
      setStatus('ready')
    } catch (error) {
      setStatus(error instanceof ApiError && error.status === 403 ? 'denied' : 'unavailable')
    } finally {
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
            Read what will run before you approve it. For a request of your own, arbora asks for your second factor.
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
                  key={item.id}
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
