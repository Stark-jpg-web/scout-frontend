import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import useStore from '../store/useStore'
import { useSession } from './useSession'
import { scoutRequest } from '../services/scoutApi'

export const libraryKey = (userId) => ['account', userId, 'library']
const indexes = new WeakMap()
const emptyIndex = { favorites: {}, watchlist: {}, ratings: {} }

function indexLibrary(items) {
  if (!items) return emptyIndex
  if (indexes.has(items)) return indexes.get(items)
  const result = { favorites: {}, watchlist: {}, ratings: {} }
  for (const item of items) {
    const key = `${item.mediaType}:${item.mediaId}`
    const media = {
      id: item.mediaId,
      media_type: item.mediaType,
      title: item.title,
      poster_path: item.posterPath,
      release_date: item.releaseDate,
      genre_ids: item.genreIds,
      vote_average: item.voteAverage,
      addedAt: new Date(item.addedAt).getTime(),
    }
    if (item.isFavorite) result.favorites[key] = media
    if (item.isWatchlisted) result.watchlist[key] = media
    if (item.userRating != null)
      result.ratings[key] = { ...media, score: item.userRating }
  }
  indexes.set(items, result)
  return result
}

export function useCollections() {
  const session = useSession()
  const user = session.data
  const guestFavorites = useStore((s) => s.favorites)
  const guestWatchlist = useStore((s) => s.watchlist)
  const guestRatings = useStore((s) => s.ratings)
  const cloud = useQuery({
    queryKey: libraryKey(user?._id),
    queryFn: ({ signal }) =>
      scoutRequest('/library', { signal }).then((r) => r.data.library),
    enabled: !!user,
    staleTime: 30000,
  })
  const collections = useMemo(() => {
    if (!user)
      return {
        favorites: guestFavorites,
        watchlist: guestWatchlist,
        ratings: guestRatings,
      }
    return indexLibrary(cloud.data)
  }, [user, guestFavorites, guestWatchlist, guestRatings, cloud.data])
  return {
    ...collections,
    user,
    isPending: session.isPending || (!!user && cloud.isPending),
    error: session.error || cloud.error,
    refetch: cloud.refetch,
  }
}
