// spec: OVERSTORY-DESIGN-R002.6
import { describe, expect, it } from 'vitest'
import { formatTimestamp } from '../format-time'

describe('formatTimestamp', () => {
  it('formats_locale_time_and_keeps_machine_value', () => {
    const result = formatTimestamp('2026-01-15T12:00:00.000Z', 'en-US', 'UTC')
    expect(result.text).toBe('Jan 15, 2026, 12:00 PM UTC')
    expect(result.machine).toBe('2026-01-15T12:00:00.000Z')
    expect(formatTimestamp('2026-01-15T12:00:00Z', 'en-GB', 'UTC').text).toBe('15 Jan 2026, 12:00 UTC')
  })

  it('shows unparsable or empty values unchanged without inventing a time', () => {
    expect(formatTimestamp('not reported')).toEqual({ text: 'not reported', machine: null })
    expect(formatTimestamp('  ')).toEqual({ text: '  ', machine: null })
  })
})
