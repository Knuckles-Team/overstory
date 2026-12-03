// spec: OVERSTORY-DESIGN-R003.1
/**
 * Palette actions change appearance or open help in place. They never call a
 * backend operation, so running one is always safe and reversible from the palette.
 */
export interface PaletteActionDeps {
  setTheme: (theme: 'light' | 'dark' | 'system') => void
  setDensity: (density: 'compact' | 'comfortable') => void
  setMotion: (motion: 'system' | 'reduce') => void
  showShortcuts: () => void
  searchKnowledge: (text: string) => void
}

export interface PaletteAction {
  id: string
  label: string
  /** Extra words that also match, for example "night" for dark theme. */
  keywords: string
  run: () => void
}

export function paletteActions(deps: PaletteActionDeps, query: string): PaletteAction[] {
  const text = query.trim()
  const actions: PaletteAction[] = [
    {
      id: 'theme-light',
      label: 'Theme: Light',
      keywords: 'appearance day',
      run: () => {
        deps.setTheme('light')
      },
    },
    {
      id: 'theme-dark',
      label: 'Theme: Dark',
      keywords: 'appearance night',
      run: () => {
        deps.setTheme('dark')
      },
    },
    {
      id: 'theme-system',
      label: 'Theme: Match system',
      keywords: 'appearance auto',
      run: () => {
        deps.setTheme('system')
      },
    },
    {
      id: 'density-compact',
      label: 'Density: Compact',
      keywords: 'spacing dense rows',
      run: () => {
        deps.setDensity('compact')
      },
    },
    {
      id: 'density-comfortable',
      label: 'Density: Comfortable',
      keywords: 'spacing relaxed rows',
      run: () => {
        deps.setDensity('comfortable')
      },
    },
    {
      id: 'motion-reduce',
      label: 'Reduce motion',
      keywords: 'animation accessibility',
      run: () => {
        deps.setMotion('reduce')
      },
    },
    {
      id: 'motion-system',
      label: 'Motion: Match system',
      keywords: 'animation accessibility',
      run: () => {
        deps.setMotion('system')
      },
    },
    { id: 'shortcuts', label: 'Show keyboard shortcuts', keywords: 'keys help ?', run: deps.showShortcuts },
  ]
  if (text)
    actions.push({
      id: 'search-knowledge',
      label: `Search knowledge for “${text.slice(0, 80)}”`,
      keywords: text,
      run: () => {
        deps.searchKnowledge(text)
      },
    })
  return actions
}

/** Case-insensitive match on every word, so "dark th" finds "Theme: Dark". */
export function matchesQuery(label: string, keywords: string, query: string): boolean {
  const haystack = `${label} ${keywords}`.toLowerCase()
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word))
}
