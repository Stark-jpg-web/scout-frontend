import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import useStore from '../store/useStore'
import { useSession } from './useSession'
import { scoutRequest } from '../services/scoutApi'
import { getMediaType } from '../utils/mediaIdentity.js'

export const libraryKey = (userId) => ['account', userId, 'library']
const indexes = new WeakMap()
const emptyIndex = { favorites: {}, watchlist: {}, ratings: {} }

export function mediaSnapshot(media) {
  const genreIds = Array.isArray(media?.genre_ids)
    ? media.genre_ids
    : Array.isArray(media?.genres)
      ? media.genres.map((genre) => genre.id)
      : []
  return {
    mediaType: getMediaType(media),
    title:
      media?.title ||
      media?.name ||
      media?.original_title ||
      media?.original_name ||
      '',
    posterPath: media?.poster_path || '',
    releaseDate: media?.release_date || media?.first_air_date || '',
    genreIds,
    voteAverage:
      typeof media?.vote_average === 'number' ? media.vote_average : null,
  }
}

const FLAG_FIELDS = {
  favorites: ['isFavorite', 'favoriteAt'],
  watchlist: ['isWatchlisted', 'watchlistAt'],
}

export function updateLibraryItemFlag(
  items,
  { media, kind, active, timestamp = new Date().toISOString() }
) {
  const fields = FLAG_FIELDS[kind]
  if (!fields || !media?.id) return items
  const mediaType = media.media_type || getMediaType(media)
  const mediaId = Number(media.id)
  const [flag, timeField] = fields
  const snapshot = mediaSnapshot(media)
  const list = Array.isArray(items) ? items : []
  let found = false
  const next = list.map((item) => {
    if (Number(item.mediaId) !== mediaId || item.mediaType !== mediaType)
      return item
    found = true
    return {
      ...item,
      title: item.title || snapshot.title,
      posterPath: item.posterPath || snapshot.posterPath,
      releaseDate: item.releaseDate || snapshot.releaseDate,
      genreIds: item.genreIds?.length ? item.genreIds : snapshot.genreIds,
      voteAverage: item.voteAverage ?? snapshot.voteAverage,
      [flag]: Boolean(active),
      [timeField]: active ? item[timeField] || timestamp : null,
    }
  })
  if (found || !active) return next
  return [
    ...next,
    {
      mediaId,
      mediaType,
      ...snapshot,
      isFavorite: kind === 'favorites',
      isWatchlisted: kind === 'watchlist',
      userRating: null,
      favoriteAt: kind === 'favorites' ? timestamp : null,
      watchlistAt: kind === 'watchlist' ? timestamp : null,
      addedAt: timestamp,
    },
  ]
}

export function mergeServerLibraryItem(items, serverItem) {
  if (!serverItem?.mediaId || !serverItem?.mediaType) return items
  const list = Array.isArray(items) ? items : []
  let found = false
  const next = list.map((item) => {
    if (
      Number(item.mediaId) !== Number(serverItem.mediaId) ||
      item.mediaType !== serverItem.mediaType
    )
      return item
    found = true
    return { ...item, ...serverItem }
  })
  return found ? next : [...next, serverItem]
}

export function updateLibraryItemRating(items, media, score) {
  const list = Array.isArray(items) ? items : []
  const mediaType = getMediaType(media)
  const mediaId = Number(media.id)
  const previous = list.find(
    (item) => Number(item.mediaId) === mediaId && item.mediaType === mediaType
  )
  if (!previous && !score) return list
  return mergeServerLibraryItem(list, {
    ...mediaSnapshot(media),
    mediaId,
    mediaType,
    isFavorite: false,
    isWatchlisted: false,
    ...previous,
    userRating: score || null,
    ratedAt: score ? new Date().toISOString() : null,
  })
}

export function restoreLibraryItem(items, media, previousItem) {
  if (!Array.isArray(items) || !media?.id) return items
  const mediaType = media.media_type || getMediaType(media)
  const mediaId = Number(media.id)
  const exists = items.some(
    (item) => Number(item.mediaId) === mediaId && item.mediaType === mediaType
  )
  if (previousItem) {
    return exists
      ? items.map((item) =>
          Number(item.mediaId) === mediaId && item.mediaType === mediaType
            ? previousItem
            : item
        )
      : [...items, previousItem]
  }
  return exists
    ? items.filter(
        (item) =>
          Number(item.mediaId) !== mediaId || item.mediaType !== mediaType
      )
    : items
}

export async function fetchMembership(signal) {
  let cursor = null
  const items = []
  do {
    const params = new URLSearchParams({ view: 'membership' })
    if (cursor) params.set('cursor', cursor)
    const { data } = await scoutRequest(`/library?${params}`, { signal })
    items.push(...data.library)
    if (!data.hasMore) break
    if (!data.nextCursor || data.nextCursor === cursor)
      throw new Error('Invalid library paging cursor')
    cursor = data.nextCursor
  } while (cursor)
  return items
}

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
      overview: item.overview || '',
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
    queryFn: ({ signal }) => fetchMembership(signal),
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
