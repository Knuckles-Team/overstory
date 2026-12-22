import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen } from '@testing-library/react'
import SchedulingView from '@/components/views/SchedulingView'
import { renderWithProviders } from '@/__tests__/fixtures'
import { readScheduleCalendar } from '@/lib/arbora-api/schedule'

vi.mock('@/lib/arbora-api/schedule', () => ({ readScheduleCalendar: vi.fn() }))

describe('SchedulingView', () => {
  beforeEach(() => {
    vi.mocked(readScheduleCalendar).mockImplementation((from) =>
      Promise.resolve({
        kind: 'ready' as const,
        result: {
          entries: [{ schedule_id: 'nightly-report', at_ms: from.getTime() + 3_600_000, agent_id: 'a' }],
          logs: [{ schedule_id: 'sweep', at_ms: from.getTime(), outcome: 'skipped' }],
        },
      }),
    )
  })

  // spec: OVERSTORY-API-R012.10
  it('shows the served windows and ticks', async () => {
    renderWithProviders(<SchedulingView />)
    expect(await screen.findByText(/nightly-report/)).toBeInTheDocument()
    expect(screen.getByText('skipped')).toBeInTheDocument()
  })

  it('names an unserved calendar instead of an empty one', async () => {
    vi.mocked(readScheduleCalendar).mockResolvedValue({ kind: 'unavailable', code: 'UNAVAILABLE' })
    renderWithProviders(<SchedulingView />)
    expect((await screen.findAllByText('Unavailable.')).length).toBe(2)
  })
})
