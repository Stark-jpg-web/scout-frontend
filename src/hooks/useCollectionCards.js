import { useInfiniteQuery } from '@tanstack/react-query'
import { useDebounce } from './useDebounce'
import { scoutRequest } from '../services/scoutApi'
import { CURATED_GENRES } from '../utils/constants'

export const collectionCardsKey = (userId) => [
  'account',
  userId,
  'collection-cards',
]

export function useCollectionCards(
  user,
  kind,
  { mediaType, searchQuery, sortBy, sortByGenre }
) {
  const search = useDebounce(searchQuery.trim(), 250)
  const genre = CURATED_GENRES.find((g) => g.key === sortByGenre)
  const genres = genre
    ? [genre.movieId, genre.tvId].filter(Boolean).join(',')
    : ''
  return useInfiniteQuery({
    queryKey: [
      ...collectionCardsKey(user?._id),
      kind,
      mediaType,
      search,
      sortBy,
      genres,
    ],
    enabled: !!user,
    initialPageParam: 1,
    queryFn: async ({ pageParam, signal }) => {
      const params = new URLSearchParams({
        view: 'cards',
        filter: kind,
        sort: sortBy,
        page: String(pageParam),
      })
      if (mediaType !== 'all') params.set('type', mediaType)
      if (search) params.set('search', search)
      if (genres) params.set('genres', genres)
      const { data } = await scoutRequest(`/library?${params}`, { signal })
      return data
    },
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
    staleTime: 30000,
  })
}

export function collectionCardMedia(item) {
  return {
    id: item.mediaId,
    media_type: item.mediaType,
    title: item.title,
    poster_path: item.posterPath,
    release_date: item.releaseDate,
    genre_ids: item.genreIds,
    vote_average: item.voteAverage,
    addedAt: new Date(item.addedAt).getTime(),
  }
}
