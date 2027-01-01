import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { useCollectionView } from '../useCollectionView.js'

describe('useCollectionView', () => {
  beforeEach(() => {
    sessionStorage.clear()
  })

  it('persists filters per collection and resets the limit when a filter changes', () => {
    const favorites = renderHook(() => useCollectionView('favorites'))
    expect(favorites.result.current.limit).toBe(24)

    act(() => favorites.result.current.setLimit((count) => count + 24))
    expect(favorites.result.current.limit).toBe(48)

    act(() => favorites.result.current.setSearchQuery('dune'))
    expect(favorites.result.current.limit).toBe(24)
    expect(favorites.result.current.searchQuery).toBe('dune')

    act(() => favorites.result.current.setMediaType('tv'))
    act(() => favorites.result.current.setSortBy('rating_desc'))

    const watchlist = renderHook(() => useCollectionView('watchlist'))
    expect(watchlist.result.current.searchQuery).toBe('')
    expect(watchlist.result.current.mediaType).toBe('all')

    favorites.unmount()
    const restored = renderHook(() => useCollectionView('favorites'))
    expect(restored.result.current).toMatchObject({
      mediaType: 'tv',
      searchQuery: 'dune',
      sortBy: 'rating_desc',
      limit: 24,
    })
  })

  it('sanitizes stored and incoming values', () => {
    sessionStorage.setItem(
      'scout-collection-view:favorites',
      JSON.stringify({
        mediaType: 'invalid',
        searchQuery: 'x'.repeat(200),
        sortBy: 'injection',
        sortByGenre: 'unknown',
        limit: 5000,
      })
    )
    const { result } = renderHook(() => useCollectionView('favorites'))
    expect(result.current).toMatchObject({
      mediaType: 'all',
      sortBy: 'date_desc',
      sortByGenre: 'all',
      limit: 24,
    })
    expect(result.current.searchQuery).toHaveLength(100)

    act(() => result.current.setLimit(9999))
    expect(result.current.limit).toBe(24)
  })
})
