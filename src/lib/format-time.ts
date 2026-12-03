// spec: OVERSTORY-DESIGN-R002.6
/**
 * People read times in their own locale; machines keep the exact instant.
 * An unparsable value is shown unchanged rather than invented.
 */
export interface FormattedTime {
  /** Locale text for people, for example "Jan 15, 2026, 12:00 PM UTC". */
  text: string
  /** The exact instant for the `datetime` attribute, or null when unparsable. */
  machine: string | null
}

export function formatTimestamp(value: string, locale?: string, timeZone?: string): FormattedTime {
  const instant = Date.parse(value)
  if (!value.trim() || Number.isNaN(instant)) return { text: value, machine: null }
  const text = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
    timeZoneName: 'short',
  }).format(instant)
  return { text, machine: new Date(instant).toISOString() }
}
