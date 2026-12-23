import { useEffect, useState } from 'react'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ArboraApiError, exchange } from '@/lib/arbora-api/invoke'
import { PLAN_REF } from '@/lib/arbora-api/identity'
import { matchRoute } from '@/lib/nav-registry'

/**
 * @file ConsoleConfirmView.tsx
 * @description The `console.confirm` deep link (requirement OVERSTORY-API-R007, part of
 * OVERSTORY-API-R001): attended confirmation of a server-held plan. A refused
 * effectful operation elsewhere in the app (e.g. `identity.ts::invokeIdentity`)
 * redirects here with a server-issued `plan_ref`. The page shows the plan that
 * arbora holds and sends only the reference back, never the arguments.
 *
 * With an identity provider the person signs in there once more for exactly this
 * plan, and the provider brings them back here. Without sign-in, one click on this
 * machine confirms. What counts as confirmed is decided at arbora alone.
 */

const planSchema = z
  .object({
    plan_ref: z.string(),
    op: z.string(),
    title: z.string().default(''),
    preview: z.unknown(),
    way: z.enum(['here', 'sign_in']),
    signed_in: z.boolean(),
  })
  .loose()
type Plan = z.infer<typeof planSchema>
const addressSchema = z.object({ address: z.url({ protocol: /^https?$/ }) })

const FAILED = 'The confirmation could not be read. Try again.'
const BUTTONS = { sign_in: 'Sign in and confirm', confirm: 'Confirm this operation' }

function endpoint(planRef: string, step = ''): string {
  return `/api/v1/console/confirmations/${encodeURIComponent(planRef)}${step}`
}

function sentenceOf(reason: unknown): string {
  if (!(reason instanceof ArboraApiError)) return FAILED
  return reason.sentence || reason.message
}

/** The `:planRef` captured by the `console.confirm` route, or `null` when the
 * current location is not that route or the reference fails the shared
 * `PLAN_REF` format both this page and `identity.ts` validate against. */
function planRefFromLocation(): string | null {
  const match = matchRoute(window.location.pathname)
  if (match?.route.id !== 'console.confirm') return null
  const ref = match.params.planRef
  return ref && PLAN_REF.test(ref) ? ref : null
}

export default function ConsoleConfirmView({
  leave = (address: string) => {
    window.location.assign(address)
  },
}) {
  const [planRef] = useState(planRefFromLocation)
  const [plan, setPlan] = useState<Plan | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmed, setConfirmed] = useState(false)

  useEffect(() => {
    if (!planRef) return
    const controller = new AbortController()
    exchange(endpoint(planRef), { method: 'GET', signal: controller.signal }, planSchema)
      .then(setPlan)
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(sentenceOf(reason))
      })
    return () => {
      controller.abort()
    }
  }, [planRef])

  async function proceed() {
    if (!planRef || !plan || busy) return
    setBusy(true)
    setError(null)
    try {
      if (plan.signed_in) {
        await exchange(endpoint(planRef, '/confirm'), { method: 'POST' }, z.unknown())
        setConfirmed(true)
      } else {
        const { address } = await exchange(endpoint(planRef, '/sign-in'), { method: 'POST' }, addressSchema)
        leave(address)
      }
    } catch (reason) {
      setError(sentenceOf(reason))
      // Whatever proof there was is used up, so the person signs in again for another try.
      setPlan({ ...plan, signed_in: plan.way === 'here' })
    } finally {
      setBusy(false)
    }
  }

  function handleClick() {
    proceed().catch(() => undefined)
  }

  if (!planRef) {
    return (
      <Card className="mx-auto max-w-2xl border-border/30 bg-muted/5">
        <CardContent className="py-12 text-center">
          <p role="alert">Invalid confirmation reference.</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="mx-auto max-w-2xl border-border/30 bg-card/60">
      <CardHeader>
        <CardTitle className="text-base font-bold">Confirm operation</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && <p role="alert">{error}</p>}
        {!plan && !error && <p role="status">Loading confirmation plan…</p>}
        {plan && !confirmed && (
          <>
            <p className="text-sm">{plan.title}</p>
            <p className="text-sm text-muted-foreground">Operation: {plan.op}</p>
            {!plan.signed_in && (
              <p className="text-sm">
                This changes the installation. Sign in once more at your provider to confirm it. The confirmation
                counts for five minutes and for this request only.
              </p>
            )}
            <pre className="overflow-auto rounded-md border p-4 text-sm">{JSON.stringify(plan.preview, null, 2)}</pre>
            <Button type="button" disabled={busy} onClick={handleClick}>
              {busy ? 'Please wait…' : BUTTONS[plan.signed_in ? 'confirm' : 'sign_in']}
            </Button>
          </>
        )}
        {confirmed && <p role="status">Operation confirmed.</p>}
      </CardContent>
    </Card>
  )
}
