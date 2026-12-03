// spec: OVERSTORY-DESIGN-R006.2
import { beforeEach, describe, expect, it } from 'vitest'
import {
  SAVED_VIEW_LIMIT,
  SAVED_VIEW_NAME_LIMIT,
  listSavedViews,
  removeSavedView,
  saveView,
  viewHref,
} from '../saved-views'

beforeEach(() => {
  localStorage.clear()
})

describe('saved views', () => {
  it('saved_views_store_url_state_only', () => {
    const views = saveView('owner-a', '  Open contracts  ', '/workspace/explore?q=contract&lens=evidence#frag')
    expect(views).toHaveLength(1)
    expect(views[0]).toEqual({
      id: expect.any(String),
      name: 'Open contracts',
      href: '/workspace/explore?q=contract&lens=evidence',
    })
    const stored = JSON.parse(localStorage.getItem('overstory.saved-views') ?? '{}') as Record<string, object[]>
    expect(Object.keys(stored)).toEqual(['owner-a'])
    expect(Object.keys(stored['owner-a'][0]).sort()).toEqual(['href', 'id', 'name'])
    // Views are scoped per owner.
    expect(listSavedViews('owner-b')).toEqual([])
    // Only same-origin workspace locations are saved.
    for (const location of [
      'https://elsewhere.example/workspace/explore',
      '//elsewhere.example/x',
      '/settings',
      'workspace/explore',
    ])
      expect(viewHref(location)).toBeNull()
    expect(saveView('owner-a', 'Bad', '//elsewhere.example/workspace/explore')).toHaveLength(1)
    expect(saveView('owner-a', '   ', '/workspace/explore?q=x')).toHaveLength(1)
    // Saving the same location again renames it instead of duplicating it.
    expect(
      saveView('owner-a', 'Contracts', '/workspace/explore?q=contract&lens=evidence').map((view) => view.name),
    ).toEqual(['Contracts'])
  })

  it('bounds names and count, drops tampered entries and removes by id', () => {
    for (let index = 0; index < SAVED_VIEW_LIMIT + 5; index += 1)
      saveView('owner', `View ${index}`, `/workspace/explore?q=${index}`)
    const views = listSavedViews('owner')
    expect(views).toHaveLength(SAVED_VIEW_LIMIT)
    expect(views[0].name).toBe(`View ${SAVED_VIEW_LIMIT + 4}`)
    expect(saveView('owner', 'x'.repeat(200), '/workspace/operate')[0].name).toHaveLength(SAVED_VIEW_NAME_LIMIT)
    const tampered = {
      owner: [
        { id: '1', name: 'evil', href: 'javascript:alert(1)' },
        { id: '2', name: 'ok', href: '/workspace/work' },
      ],
    }
    localStorage.setItem('overstory.saved-views', JSON.stringify(tampered))
    expect(listSavedViews('owner').map((view) => view.id)).toEqual(['2'])
    expect(removeSavedView('owner', '2')).toEqual([])
    localStorage.setItem('overstory.saved-views', 'not json')
    expect(listSavedViews('owner')).toEqual([])
  })
})
