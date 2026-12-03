/**
 * One panel that relates goals, sessions and fleets (OVERSTORY-APPS-R006).
 * Three Arbora reads feed it through `invoke`. A refused or absent read shows
 * `not available` and no link is drawn from it.
 */
import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { StatusMessage } from '@/components/ui/status-message'
import { readFleetIds, readGoals, readSessionIds } from '@/lib/arbora-api/goal-panel'
import { parseGoalLinks } from '@/lib/goal-link'
import type { GoalLink } from '@/types'

const READ = { retry: false, staleTime: 15_000 } as const

function stringOrNull(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null
}

function ReadState({ label, loading }: { label: string; loading: boolean }) {
  return loading ? (
    <StatusMessage status="loading" label={`Loading ${label}`} />
  ) : (
    <StatusMessage status="empty" label={`${label} not available`} />
  )
}

function LinkRow({ link }: { link: GoalLink }) {
  return (
    <li className="py-2 text-sm" data-testid="goal-link">
      <span className="font-medium">{link.goalId}</span>
      {link.sessionId ? ` · session ${link.sessionId}` : ' · no session link'}
      {link.fleetId ? ` · fleet ${link.fleetId}` : ' · no fleet link'}
    </li>
  )
}

export default function GoalPanel() {
  const goals = useQuery({ queryKey: ['goal-panel', 'goals'], queryFn: readGoals, ...READ })
  const sessions = useQuery({ queryKey: ['goal-panel', 'sessions'], queryFn: readSessionIds, ...READ })
  const fleets = useQuery({ queryKey: ['goal-panel', 'fleets'], queryFn: readFleetIds, ...READ })
  const [selected, setSelected] = useState<string | null>(null)

  const links = useMemo(() => {
    if (!goals.data) return []
    const known = {
      goals: new Set(goals.data.map((goal) => stringOrNull(goal.goal_id)).filter((id) => id !== null)),
      sessions: new Set(sessions.data?.ids ?? []),
      fleets: new Set(fleets.data ?? []),
    }
    // A read that failed contributes no identifier, so its link part is dropped, never guessed.
    const candidates = goals.data.map((goal) => ({
      goal_id: goal.goal_id,
      session_id: sessions.data ? goal.session_id : null,
      fleet_id: fleets.data ? goal.fleet_id : null,
    }))
    return parseGoalLinks(candidates, known)
  }, [goals.data, sessions.data, fleets.data])

  const shown = selected ? links.filter((link) => link.goalId === selected) : links

  return (
    <Card aria-labelledby="goal-panel-title">
      <CardHeader>
        <CardTitle id="goal-panel-title">Goals, sessions and fleets</CardTitle>
        <CardDescription>Each link uses identifiers that Arbora returned.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {goals.isError || goals.isPending ? (
          <ReadState label="Goals" loading={goals.isPending} />
        ) : (
          <>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by goal">
              <Button
                type="button"
                size="sm"
                variant={selected === null ? 'default' : 'outline'}
                aria-pressed={selected === null}
                onClick={() => {
                  setSelected(null)
                }}
              >
                All goals
              </Button>
              {links.map((link) => (
                <Button
                  key={link.goalId}
                  type="button"
                  size="sm"
                  variant={selected === link.goalId ? 'default' : 'outline'}
                  aria-pressed={selected === link.goalId}
                  onClick={() => {
                    setSelected(link.goalId)
                  }}
                >
                  {link.goalId}
                </Button>
              ))}
            </div>
            {!sessions.isPending && sessions.isError && <ReadState label="Sessions" loading={false} />}
            {!fleets.isPending && fleets.isError && <ReadState label="Fleets" loading={false} />}
            {sessions.data?.partial && <StatusMessage status="stale" label="Session list is partial" />}
            {shown.length === 0 ? (
              <StatusMessage status="empty" label="No goals returned" />
            ) : (
              <ul className="divide-y divide-border/20">
                {shown.map((link) => (
                  <LinkRow key={link.goalId} link={link} />
                ))}
              </ul>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}
