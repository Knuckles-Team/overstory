// spec: OVERSTORY-DESIGN-R002.4
/**
 * Domain themes tune the accent and the default density through tokens only.
 * Components never branch on the domain. The CSS blocks in `src/index.css`
 * (`:root[data-domain=...]`) carry these exact values; a unit test keeps them equal.
 */
export type DomainId = 'neutral' | 'legal' | 'medical' | 'finance'

/** The only tokens a domain may set. */
export const DOMAIN_TOKEN_ALLOWLIST = [
  '--primary',
  '--primary-foreground',
  '--ring',
  '--sidebar-primary',
  '--sidebar-primary-foreground',
  '--sidebar-ring',
  '--button-primary',
  '--button-primary-hover',
] as const

export type DomainToken = (typeof DOMAIN_TOKEN_ALLOWLIST)[number]

export interface DomainTheme {
  id: DomainId
  label: string
  /** Default density when the person has not chosen one. */
  density: 'compact' | 'comfortable'
  light: Partial<Record<DomainToken, string>>
  dark: Partial<Record<DomainToken, string>>
}

function accent(primary: string, foreground: string, hover: string): Partial<Record<DomainToken, string>> {
  return {
    '--primary': primary,
    '--primary-foreground': foreground,
    '--ring': primary,
    '--sidebar-primary': primary,
    '--sidebar-primary-foreground': foreground,
    '--sidebar-ring': primary,
    '--button-primary': primary,
    '--button-primary-hover': hover,
  }
}

export const DOMAIN_THEMES: readonly DomainTheme[] = [
  { id: 'neutral', label: 'Standard', density: 'compact', light: {}, dark: {} },
  {
    id: 'legal',
    label: 'Legal',
    density: 'comfortable',
    light: accent('#1f4e8c', '#ffffff', '#183f72'),
    dark: accent('#9dbdf0', '#0d1b2e', '#b6cff5'),
  },
  {
    id: 'medical',
    label: 'Medical',
    density: 'comfortable',
    light: accent('#0b6574', '#ffffff', '#08525e'),
    dark: accent('#7fd3df', '#06262b', '#9fdfe8'),
  },
  {
    id: 'finance',
    label: 'Finance',
    density: 'compact',
    light: accent('#37468a', '#ffffff', '#2c3970'),
    dark: accent('#aeb9f2', '#141a3a', '#c4cdf6'),
  },
]

export const DOMAIN_IDS = DOMAIN_THEMES.map((theme) => theme.id)

export function domainTheme(id: string): DomainTheme {
  return DOMAIN_THEMES.find((theme) => theme.id === id) ?? DOMAIN_THEMES[0]
}
