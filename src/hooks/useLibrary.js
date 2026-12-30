import { mediaKey, getMediaType } from '../utils/mediaIdentity.js'
import { useMemo } from 'react'
import { useCollections } from './useCollections'
import { scoutRequest } from '../services/scoutApi'
import { useMutation, useQueryClient, useQueries } from '@tanstack/react-query'
import useStore from '../store/useStore'
import { mediaKeys } from './useMovies'
import { fetchMediaDetails } from '../services/tmdb/movieApi'
import { useCurrentLanguage } from '../utils/constants'

export function useLibrary(media) {
  const key = mediaKey(media)
  const { user, favorites, watchlist, ratings, isPending, error } = useCollections()
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: ({ path, body, method }) => scoutRequest(path, { body, method }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['account', user?._id] }),
  })
  const isFavorite = Boolean(favorites[key])
  const isWatchlisted = Boolean(watchlist[key])
  const rating = ratings[key]?.score || 0
  const id = media?.id
  const mediaType = getMediaType(media)
  const snapshot = { mediaType, title: media?.title || media?.name || '', poster_path: media?.poster_path, release_date: media?.release_date || media?.first_air_date, genre_ids: media?.genre_ids || media?.genres?.map((genre) => genre.id), vote_average: media?.vote_average }
  const write = (path, method, body = snapshot) => mutation.mutate({ path, method, body })
  return {
    isFavorite, isWatchlisted, rating, busy: isPending || mutation.isPending,
    error: error || mutation.error,
    toggleFavorite: () => { if (isPending || !id) return; if (!user) useStore.getState().toggleFavorite(media); else write(`/library/favorites/${id}`, isFavorite ? 'DELETE' : 'POST') },
    toggleWatchlist: () => { if (isPending || !id) return; if (!user) useStore.getState().toggleWatchlist(media); else write(`/library/watchlist/${id}`, isWatchlisted ? 'DELETE' : 'POST') },
    setRating: (score) => { if (!user) return; return mutation.mutateAsync({ path: `/ratings/${id}`, method: 'POST', body: { ...snapshot, score } }) },
    removeRating: () => { if (!user) return; return mutation.mutateAsync({ path: `/ratings/${id}`, method: 'DELETE', body: { mediaType } }) },
  }
}

/**
 * Hydrates stored library items (favorites/watchlist) with live localized TMDB data.
 * When the language is toggled, React Query automatically pulls the updated localized title,
 * overview, poster, and genre mappings in the active language.
 */
export function useHydratedLibrary(items = []) {
  const language = useCurrentLanguage()

  const queries = useQueries({
    queries: (items || []).map((item) => ({
      queryKey: mediaKeys.detail(getMediaType(item), item.id, language),
      queryFn: () => fetchMediaDetails(getMediaType(item), item.id, language),
      staleTime: 5 * 60 * 1000,
      gcTime: 30 * 60 * 1000,
      enabled: Boolean(item?.id),
    })),
  })

  return useMemo(() => {
    return (items || []).map((item, index) => {
      const liveData = queries[index]?.data
      if (!liveData) return item

      return {
        ...item,
        title:
          liveData.title ||
          liveData.name ||
          liveData.original_title ||
          liveData.original_name ||
          item.title,
        overview: liveData.overview || item.overview,
        poster_path: liveData.poster_path || item.poster_path,
        backdrop_path: liveData.backdrop_path || item.backdrop_path,
        vote_average: liveData.vote_average ?? item.vote_average,
        release_date:
          liveData.release_date || liveData.first_air_date || item.release_date,
        genre_ids:
          liveData.genres?.map((g) => g.id) ||
          liveData.genre_ids ||
          item.genre_ids ||
          [],
      }
    })
  }, [items, queries])
}

export default useLibrary
