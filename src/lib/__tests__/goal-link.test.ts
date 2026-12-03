import { describe, expect, it } from 'vitest'
import { parseGoalLink, parseGoalLinks } from '@/lib/goal-link'

const known = {
  goals: new Set(['g1', 'g2']),
  sessions: new Set(['s1']),
  fleets: new Set(['f1']),
}

describe('goal-session-fleet link parser', () => {
  // spec: OVERSTORY-APPS-R006.1
  it('rejects a link with an unknown identifier', () => {
    expect(parseGoalLink({ goal_id: 'g1', session_id: 'missing' }, known)).toBeNull()
    expect(parseGoalLink({ goal_id: 'g1', fleet_id: 'missing' }, known)).toBeNull()
    expect(parseGoalLink({ goal_id: 'unknown' }, known)).toBeNull()
    expect(parseGoalLink({ goal_id: '' }, known)).toBeNull()
    expect(parseGoalLink('not a record', known)).toBeNull()
  })

  // spec: OVERSTORY-APPS-R006.1
  it('builds a link only from returned identifiers', () => {
    expect(parseGoalLink({ goal_id: 'g1', session_id: 's1', fleet_id: 'f1' }, known)).toEqual({
      goalId: 'g1',
      sessionId: 's1',
      fleetId: 'f1',
    })
    expect(parseGoalLink({ goal_id: 'g2' }, known)).toEqual({ goalId: 'g2', sessionId: null, fleetId: null })
  })

  // spec: OVERSTORY-APPS-R006.1
  it('drops rejected records from a list without repairing them', () => {
    const links = parseGoalLinks(
      [
        { goal_id: 'g1', session_id: 's1' },
        { goal_id: 'g2', session_id: 'x' },
      ],
      known,
    )
    expect(links.map((link) => link.goalId)).toEqual(['g1'])
  })
})
