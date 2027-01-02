import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSession, sessionKey } from './useSession'
import { scoutRequest } from '../services/scoutApi'

export const episodePath = (media) =>
  `/tv/${media.showId}/season/${media.seasonNumber}/episode/${media.episodeNumber}`
export const episodeApiPath = (media) =>
  `/discussions/episodes/${media.showId}/${media.seasonNumber}/${media.episodeNumber}`
export const discussionPath = (media, type) =>
  type === 'episode' ? episodePath(media) : `/${type}/${media.id}`

export function useSeasonRatings(showId, season) {
  const { data: user } = useSession()
  return useQuery({
    queryKey: [
      'discussions',
      'episode-season',
      Number(showId),
      Number(season),
      user?._id || 'guest',
    ],
    queryFn: ({ signal }) =>
      scoutRequest(`/discussions/episodes/${showId}/${season}`, {
        signal,
      }).then((r) => r.data.items),
    enabled: !!showId && season !== undefined,
    staleTime: 30000,
  })
}
export function useEpisodeRating(media) {
  const { data: user } = useSession()
  const client = useQueryClient()
  const seasonQuery = useSeasonRatings(media.showId, media.seasonNumber)
  const rating =
    seasonQuery.data?.find((item) => item.episodeId === media.id)?.mine ?? 0
  const key = [
    'discussions',
    'episode-season',
    Number(media.showId),
    Number(media.seasonNumber),
    user?._id || 'guest',
  ]
  const mutation = useMutation({
    mutationFn: (score) =>
      scoutRequest(episodeApiPath(media) + '/rating', {
        method: 'PUT',
        body: { rating: score || null },
      }),
    onMutate: async (score) => {
      await client.cancelQueries({ queryKey: key })
      const old = client.getQueryData(key)
      const current = old?.find((item) => item.episodeId === media.id)
      const previous = current?.mine || 0
      const count = (current?.count || 0) - Number(!!previous) + Number(!!score)
      const average = count
        ? Math.round(
            (((current?.average || 0) * (current?.count || 0) -
              previous +
              score) /
              count) *
              10
          ) / 10
        : 0
      client.setQueryData(key, (items) => [
        ...(items || []).filter((item) => item.episodeId !== media.id),
        { episodeId: media.id, mine: score || null, count, average },
      ])
      return { old }
    },
    onError: (_err, _score, ctx) => {
      if (client.getQueryData(sessionKey)?._id === user?._id)
        client.setQueryData(key, ctx.old)
    },
    onSettled: () => {
      void client.invalidateQueries({ queryKey: key })
      void client.invalidateQueries({
        queryKey: ['discussions', 'episode', media.id],
      })
    },
  })
  return {
    rating,
    busy: mutation.isPending || seasonQuery.isPending,
    ratingPending: mutation.isPending,
    setRating: mutation.mutateAsync,
    removeRating: () => mutation.mutateAsync(0),
  }
}
