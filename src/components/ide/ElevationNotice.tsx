// spec: OVERSTORY-IDE-R001.4
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { refusalText } from '@/lib/ide/refusal-text'
import type { IdeRefusal } from '@/lib/ide/transport'

const PLAN_REF = /^[A-Za-z0-9_-]{8,128}$/

/** The codes that need an approval or a lease before a process may start. */
const ELEVATION_CODES = new Set([
  'TERMINAL_ELEVATION_REQUIRED',
  'WORKSPACE_TRUST_REQUIRED',
  'CONFIRMATION_REQUIRED',
  'STEP_UP_REQUIRED',
])

export function needsElevationNotice(refusal: IdeRefusal | null): refusal is IdeRefusal {
  return refusal !== null && (refusal.kind === 'pending' || ELEVATION_CODES.has(refusal.code))
}

/** The link to the confirm view of exactly this plan, or null when the plan reference is malformed. */
export function confirmLink(refusal: IdeRefusal): string | null {
  const ref = refusal.planRef
  if (!ref || !PLAN_REF.test(ref)) return null
  return refusal.consoleUrl === `/console/confirm/${ref}` ? refusal.consoleUrl : null
}

/**
 * Shown when a terminal, task or port forward needs elevation. It names the refusal code and links the existing confirm
 * view of the exact plan, or the elevation view when no plan exists. It starts nothing and never retries.
 */
export function ElevationNotice({ refusal }: { refusal: IdeRefusal }) {
  const link = confirmLink(refusal)
  return (
    <Card role="alert" aria-label="Elevation needed">
      <CardHeader className="py-3">
        <CardTitle className="text-base">Approval needed</CardTitle>
        <CardDescription>
          {refusalText(refusal.code)}
          {link ? (
            <>
              {' '}
              <a className="underline" href={link}>
                Review and confirm the plan
              </a>
            </>
          ) : refusal.code === 'TERMINAL_ELEVATION_REQUIRED' ? (
            <>
              {' '}
              <a className="underline" href="/elevation">
                Request elevation
              </a>
            </>
          ) : null}
        </CardDescription>
      </CardHeader>
    </Card>
  )
}
