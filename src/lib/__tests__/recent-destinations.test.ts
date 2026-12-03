// spec: OVERSTORY-DESIGN-R003.1
import { beforeEach, describe, expect, it } from 'vitest'
import { RECENT_LIMIT, readRecentDestinations, recordRecentDestination } from '../recent-destinations'

beforeEach(() => {
  localStorage.clear()
})

describe('recent destinations', () => {
  it('keeps the newest in-app destinations per owner without duplicates', () => {
    for (let index = 0; index < RECENT_LIMIT + 3; index += 1)
      recordRecentDestination('owner', `/workspace/explore?q=${index}`)
    recordRecentDestination('owner', '/workspace/explore?q=5')
    const recents = readRecentDestinations('owner')
    expect(recents).toHaveLength(RECENT_LIMIT)
    expect(recents[0]).toBe('/workspace/explore?q=5')
    expect(new Set(recents).size).toBe(RECENT_LIMIT)
    expect(readRecentDestinations('other')).toEqual([])
    recordRecentDestination('owner', 'https://elsewhere.example/')
    recordRecentDestination('owner', '//elsewhere.example/')
    recordRecentDestination('', '/workspace/work')
    expect(readRecentDestinations('owner')[0]).toBe('/workspace/explore?q=5')
  })
})
