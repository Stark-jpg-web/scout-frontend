import { useCallback, useEffect, useState } from 'react'

const STORAGE_PREFIX = 'scout-collection-view:'
const MEDIA_TYPES = ['all', 'movie', 'tv']
const SORTS = [
  'date_desc',
  'date_asc',
  'rating_desc',
  'rating_asc',
  'title_asc',
  'title_desc',
]
const GENRES = [
  'all',
  'comedy',
  'action',
  'animation',
  'scifi',
  'horror',
  'crime',
  'drama',
  'family',
  'documentary',
]
const DEFAULT_VIEW = {
  mediaType: 'all',
  searchQuery: '',
  sortBy: 'date_desc',
  sortByGenre: 'all',
  limit: 24,
}

function sanitizeView(value) {
  const source = value && typeof value === 'object' ? value : {}
  const limit = Number(source.limit)
  return {
    mediaType: MEDIA_TYPES.includes(source.mediaType)
      ? source.mediaType
      : DEFAULT_VIEW.mediaType,
    searchQuery:
      typeof source.searchQuery === 'string'
        ? source.searchQuery.slice(0, 100)
        : '',
    sortBy: SORTS.includes(source.sortBy) ? source.sortBy : DEFAULT_VIEW.sortBy,
    sortByGenre: GENRES.includes(source.sortByGenre)
      ? source.sortByGenre
      : DEFAULT_VIEW.sortByGenre,
    limit:
      Number.isInteger(limit) && limit >= 24 && limit <= 600
        ? limit
        : DEFAULT_VIEW.limit,
  }
}

function readView(scope) {
  try {
    const raw = sessionStorage.getItem(STORAGE_PREFIX + scope)
    return raw ? sanitizeView(JSON.parse(raw)) : DEFAULT_VIEW
  } catch {
    return DEFAULT_VIEW
  }
}

export function useCollectionView(scope) {
  const [view, setView] = useState(() => readView(scope))

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_PREFIX + scope, JSON.stringify(view))
    } catch {
      // Collection filters still work when session storage is unavailable.
    }
  }, [scope, view])

  const update = useCallback((field, value) => {
    setView((current) => {
      const next = { ...current, [field]: value }
      if (field !== 'limit') next.limit = DEFAULT_VIEW.limit
      return sanitizeView(next)
    })
  }, [])

  const setMediaType = useCallback(
    (value) => update('mediaType', value),
    [update]
  )
  const setSearchQuery = useCallback(
    (value) => update('searchQuery', value),
    [update]
  )
  const setSortBy = useCallback((value) => update('sortBy', value), [update])
  const setSortByGenre = useCallback(
    (value) => update('sortByGenre', value),
    [update]
  )
  const setLimit = useCallback(
    (value) =>
      setView((current) => ({
        ...current,
        limit:
          typeof value === 'function'
            ? sanitizeView({ ...current, limit: value(current.limit) }).limit
            : sanitizeView({ ...current, limit: value }).limit,
      })),
    []
  )

  return {
    ...view,
    setMediaType,
    setSearchQuery,
    setSortBy,
    setSortByGenre,
    setLimit,
  }
}

export default useCollectionView
