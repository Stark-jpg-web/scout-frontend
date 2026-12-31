import { mediaKey, getMediaType } from '../utils/mediaIdentity.js'
import { useCollections } from './useCollections'
import { scoutRequest } from '../services/scoutApi'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { requireAccount } from '../utils/requireAccount'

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
    toggleFavorite: () => { if (isPending || !id) return; if (!user) requireAccount('collection'); else write(`/library/favorites/${id}`, isFavorite ? 'DELETE' : 'POST') },
    toggleWatchlist: () => { if (isPending || !id) return; if (!user) requireAccount('collection'); else write(`/library/watchlist/${id}`, isWatchlisted ? 'DELETE' : 'POST') },
    setRating: (score) => { if (!user) return; return mutation.mutateAsync({ path: `/ratings/${id}`, method: 'POST', body: { ...snapshot, score } }) },
    removeRating: () => { if (!user) return; return mutation.mutateAsync({ path: `/ratings/${id}`, method: 'DELETE', body: { mediaType } }) },
  }
}

export default useLibrary
