import { Fragment, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { invokeIdentity, type IdentityReply } from '@/lib/arbora-api/identity'

interface IdentityPolicy {
  epoch: number
  registration_policy: 'open' | 'invite' | 'admin_only' | 'disabled'
  local_fallback: 'off' | 'break_glass' | 'full'
  password_min_chars: number
  idle_ms?: number | null
  absolute_ms?: number | null
  privileged_idle_ms?: number | null
  privileged_absolute_ms?: number | null
}

const SESSION_FIELDS = [
  ['idle_ms', 'Idle timeout'],
  ['absolute_ms', 'Absolute lifetime'],
  ['privileged_idle_ms', 'Privileged idle timeout'],
  ['privileged_absolute_ms', 'Privileged absolute lifetime'],
] as const

const sessionMinutes = (ms: number | null | undefined) =>
  ms == null ? 'not set' : `${String(Math.round(ms / 60000))} minutes`

function PolicyForm({
  registration,
  setRegistration,
  fallback,
  setFallback,
  minimum,
  setMinimum,
  onSave,
}: {
  registration: IdentityPolicy['registration_policy']
  setRegistration: (v: IdentityPolicy['registration_policy']) => void
  fallback: IdentityPolicy['local_fallback']
  setFallback: (v: IdentityPolicy['local_fallback']) => void
  minimum: number
  setMinimum: (v: number) => void
  onSave: () => void
}) {
  return (
    <>
      <label className="block text-sm" htmlFor="registration-policy">
        Registration
      </label>
      <select
        id="registration-policy"
        className="rounded border bg-background p-2"
        value={registration}
        onChange={(event) => {
          setRegistration(event.target.value as IdentityPolicy['registration_policy'])
        }}
      >
        <option value="disabled">Disabled</option>
        <option value="admin_only">Administrator only</option>
        <option value="invite">Invitation</option>
        <option value="open">Open</option>
      </select>
      <label className="block text-sm" htmlFor="policy-fallback">
        Local fallback
      </label>
      <select
        id="policy-fallback"
        className="rounded border bg-background p-2"
        value={fallback}
        onChange={(event) => {
          setFallback(event.target.value as IdentityPolicy['local_fallback'])
        }}
      >
        <option value="off">Off</option>
        <option value="break_glass">Break glass only</option>
        <option value="full">Full</option>
      </select>
      <label className="block text-sm" htmlFor="password-minimum">
        Minimum password length
      </label>
      <Input
        id="password-minimum"
        type="number"
        min={8}
        max={256}
        value={minimum}
        onChange={(event) => {
          setMinimum(Number(event.target.value))
        }}
      />
      <Button type="button" disabled={!Number.isInteger(minimum) || minimum < 8 || minimum > 256} onClick={onSave}>
        Save identity policy
      </Button>
    </>
  )
}

export default function IdentityPolicyPanel() {
  const [state, setState] = useState<IdentityReply<IdentityPolicy> | null>(null)
  const [registration, setRegistration] = useState<IdentityPolicy['registration_policy']>('disabled')
  const [fallback, setFallback] = useState<IdentityPolicy['local_fallback']>('break_glass')
  const [minimum, setMinimum] = useState(12)
  const [outcome, setOutcome] = useState<IdentityReply<IdentityPolicy> | null>(null)

  const applyPolicyReply = (reply: IdentityReply<IdentityPolicy>) => {
    setState(reply)
    if (reply.kind !== 'ready') return
    setRegistration(reply.result.registration_policy)
    setFallback(reply.result.local_fallback)
    setMinimum(reply.result.password_min_chars)
  }

  useEffect(() => {
    let active = true
    void invokeIdentity<IdentityPolicy>('identity.policy.get').then((reply) => {
      if (active) applyPolicyReply(reply)
    })
    return () => {
      active = false
    }
  }, [])

  const save = async () => {
    if (state?.kind !== 'ready') return
    const reply = await invokeIdentity<IdentityPolicy>('identity.policy.set', {
      expected_epoch: state.result.epoch,
      registration_policy: registration,
      local_fallback: fallback,
      password_min_chars: minimum,
    })
    setOutcome(reply)
    if (reply.kind === 'ready') setState(reply)
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>Identity policy</CardTitle>
        <CardDescription>Policy changes use the current configuration epoch and require fresh MFA.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {state === null && <p role="status">Loading identity policy…</p>}
        {state !== null && state.kind !== 'ready' && <p role="status">{state.message}</p>}
        {state?.kind === 'ready' && (
          <PolicyForm
            registration={registration}
            setRegistration={setRegistration}
            fallback={fallback}
            setFallback={setFallback}
            minimum={minimum}
            setMinimum={setMinimum}
            onSave={() => {
              void save()
            }}
          />
        )}
        {state?.kind === 'ready' && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 text-sm">
            {SESSION_FIELDS.map(([key, label]) => (
              <Fragment key={key}>
                <dt className="text-muted-foreground">{label}</dt>
                <dd>{sessionMinutes(state.result[key])}</dd>
              </Fragment>
            ))}
          </dl>
        )}
        <p className="text-sm text-muted-foreground">
          Session lifetimes and the MFA policy are shown or kept by the server and cannot be changed here.
        </p>
        {outcome && <p role="status">{outcome.kind === 'ready' ? 'Identity policy saved.' : outcome.message}</p>}
      </CardContent>
    </Card>
  )
}
