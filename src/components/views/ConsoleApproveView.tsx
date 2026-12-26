/**
 * @file ConsoleApproveView.tsx
 * @description The `console.approve` deep link (OVERSTORY-IDENTITY-R013):
 * approving one waiting request with a new sign-in. The page shows whose request
 * it is and what exactly runs. It sends nothing by itself: the person clicks,
 * also after the identity provider brought them back. What counts is decided at
 * arbora alone.
 */
import { useEffect, useState } from 'react'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { addressSchema, sentenceOf } from '@/lib/arbora-api/console'
import { ArboraApiError, exchange } from '@/lib/arbora-api/invoke'
import { matchRoute } from '@/lib/nav-registry'

const APPROVAL_ID = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,255}$/

const confirmationSchema = z.looseObject({
  approval_id: z.string(),
  op: z.string(),
  title: z.string().default(''),
  plan_digest: z.string(),
  call: z.looseObject({
    kind: z.string(),
    target: z.string(),
    name: z.string(),
    arguments: z.record(z.string(), z.unknown()).default({}),
    note: z.string().nullish(),
  }),
  asked_by: z.looseObject({ id: z.string(), kind: z.string(), over: z.string().default('') }),
  asked_at_ms: z.number().nullish(),
  why_asked: z.string(),
  way: z.enum(['here', 'sign_in']),
  signed_in: z.boolean(),
  money: z.boolean().default(false),
})
type Confirmation = z.infer<typeof confirmationSchema>

function endpoint(approvalId: string, step = ''): string {
  return `/api/v1/console/approvals/${encodeURIComponent(approvalId)}${step}`
}

function approvalFromLocation(): string | null {
  const match = matchRoute(window.location.pathname)
  if (match?.route.id !== 'console.approve') return null
  const id = match.params.approvalId
  return id && APPROVAL_ID.test(id) ? id : null
}

/** The request as arbora shows it; `reload` reads it again after it changed. */
function useConfirmation(approvalId: string | null) {
  const [shown, setShown] = useState<Confirmation | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    if (!approvalId) return
    const controller = new AbortController()
    const { signal } = controller
    exchange(endpoint(approvalId), { method: 'GET', signal }, confirmationSchema).then(setShown, (reason: unknown) => {
      if (!signal.aborted) setError(sentenceOf(reason))
    })
    return () => {
      controller.abort()
    }
  }, [approvalId, version])

  const reload = () => {
    setShown(null)
    setVersion((current) => current + 1)
  }
  return { shown, setShown, error, setError, reload }
}

const textOf = (value: unknown): string => (typeof value === 'string' ? value : JSON.stringify(value))

/** Whose request it is and what exactly runs, every argument in full. */
function Facts({ confirmation }: { confirmation: Confirmation }) {
  const { asked_by: asker, call } = confirmation
  return (
    <>
      <p className="text-sm">{confirmation.title}</p>
      <p className="text-sm break-all">
        Asked by {asker.id} ({asker.kind}
        {asker.over && `, ${asker.over}`})
        {confirmation.asked_at_ms ? ` at ${new Date(confirmation.asked_at_ms).toLocaleString()}` : ''}
      </p>
      <p className="text-sm">{confirmation.why_asked}</p>
      {confirmation.money && <p className="text-sm font-semibold">This request pays or can pay.</p>}
      <p className="text-sm text-muted-foreground break-all">
        Operation: {confirmation.op}. Runs: {call.name} on {call.target}
      </p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 rounded-md border p-4 text-sm">
        {Object.entries(call.arguments).map(([name, value]) => (
          <div key={name} className="contents">
            <dt className="font-mono break-all">{name}</dt>
            <dd className="font-mono whitespace-pre-wrap break-all">{textOf(value)}</dd>
          </div>
        ))}
      </dl>
      {call.note && <p className="text-sm">{call.note}</p>}
    </>
  )
}

/** A refusal with arbora's next step, where it names one. */
function refusalText(reason: unknown): string {
  const next = reason instanceof ArboraApiError ? reason.details.next_step : null
  return typeof next === 'string' ? `${sentenceOf(reason)} Next step: ${next}.` : sentenceOf(reason)
}

export default function ConsoleApproveView({
  leave = (address: string) => {
    window.location.assign(address)
  },
}) {
  const [approvalId] = useState(approvalFromLocation)
  const { shown, setShown, error, setError, reload } = useConfirmation(approvalId)
  const [busy, setBusy] = useState(false)
  const [approved, setApproved] = useState(false)

  async function proceed(id: string, confirmation: Confirmation) {
    setBusy(true)
    setError(null)
    try {
      if (confirmation.signed_in || confirmation.way === 'here') {
        const body = JSON.stringify({ plan_digest: confirmation.plan_digest })
        const headers = { 'Content-Type': 'application/json' }
        await exchange(endpoint(id, '/confirm'), { method: 'POST', headers, body }, z.unknown())
        setApproved(true)
      } else {
        const { address } = await exchange(endpoint(id, '/sign-in'), { method: 'POST' }, addressSchema)
        leave(address)
      }
    } catch (reason) {
      setError(refusalText(reason))
      // What was shown changed: read it again before anything else is offered.
      if (reason instanceof ArboraApiError && reason.code === 'PLAN_MISMATCH') reload()
      // A sign-in counts for one confirm, so another try begins with a new one.
      else setShown({ ...confirmation, signed_in: false })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="mx-auto max-w-2xl border-border/30 bg-card/60">
      <CardHeader>
        <CardTitle className="text-base font-bold">Confirm approval</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {!approvalId && <p role="alert">Invalid approval reference.</p>}
        {error && <p role="alert">{error}</p>}
        {approvalId && !shown && !error && <p role="status">Loading the request…</p>}
        {approvalId && shown && !approved && (
          <>
            <Facts confirmation={shown} />
            <Button
              type="button"
              disabled={busy}
              onClick={() => {
                void proceed(approvalId, shown)
              }}
            >
              {shown.signed_in || shown.way === 'here' ? 'Approve this request' : 'Sign in to approve'}
            </Button>
          </>
        )}
        {approved && <p role="status">Request approved.</p>}
        <a className="block text-sm underline" href="/approvals">
          Back to approvals
        </a>
      </CardContent>
    </Card>
  )
}
