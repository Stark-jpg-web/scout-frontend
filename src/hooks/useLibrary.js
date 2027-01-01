import { mediaKey, getMediaType } from '../utils/mediaIdentity.js'
import {
  useCollections,
  libraryKey,
  mediaSnapshot,
  mergeServerLibraryItem,
  restoreLibraryItem,
  updateLibraryItemFlag,
} from './useCollections'
import { scoutRequest } from '../services/scoutApi'
import {
  useIsMutating,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'
import { requireAccount } from '../utils/requireAccount'
import { sessionKey } from './useSession'

function isCurrentSession(queryClient, userId) {
  const session = queryClient.getQueryData(sessionKey)
  return String(session?._id || session?.id) === String(userId)
}

function findLibraryItem(items, media) {
  if (!Array.isArray(items) || !media?.id) return null
  const mediaType = media.media_type || getMediaType(media)
  return (
    items.find(
      (item) =>
        Number(item.mediaId) === Number(media.id) &&
        item.mediaType === mediaType
    ) || null
  )
}

export function useLibrary(media) {
  const key = mediaKey(media)
  const { user, favorites, watchlist, ratings } = useCollections()
  const queryClient = useQueryClient()
  const id = media?.id
  const mediaType = getMediaType(media)
  const snapshot = { ...mediaSnapshot(media), media_type: mediaType }
  const mutationKey = ['library-write', user?._id || 'guest', key]
  const pendingWrites = useIsMutating({ mutationKey })

  const mutation = useMutation({
    mutationKey,
    mutationFn: ({ path, body, method }) =>
      scoutRequest(path, { body, method }),
    onMutate: async (variables) => {
      if (!user || !variables?.flag) return null
      const userId = user._id
      const targetKey = libraryKey(userId)
      const cached = queryClient.getQueryData(targetKey)
      const hasCachedLibrary = Array.isArray(cached)
      if (!hasCachedLibrary) return { userId, hasCachedLibrary: false }

      await queryClient.cancelQueries({ queryKey: targetKey })
      const latest = queryClient.getQueryData(targetKey)
      if (!Array.isArray(latest)) return { userId, hasCachedLibrary: false }
      const previousItem = findLibraryItem(latest, variables.media)
      queryClient.setQueryData(targetKey, (current) =>
        updateLibraryItemFlag(current, {
          media: variables.media,
          kind: variables.flag.name,
          active: variables.active,
        })
      )
      return { userId, hasCachedLibrary: true, previousItem }
    },
    onError: (_failure, variables, context) => {
      if (!context?.hasCachedLibrary || !variables?.flag) return
      if (!isCurrentSession(queryClient, context.userId)) return
      queryClient.setQueryData(libraryKey(context.userId), (items) =>
        restoreLibraryItem(items, variables.media, context.previousItem)
      )
    },
    onSuccess: (data, variables, context) => {
      const userId = context?.userId || user?._id
      if (!userId || !isCurrentSession(queryClient, userId)) return
      if (variables?.flag) {
        const serverItem = data?.data?.item
        if (context?.hasCachedLibrary) {
          if (serverItem) {
            queryClient.setQueryData(libraryKey(userId), (items) =>
              mergeServerLibraryItem(items, serverItem)
            )
          }
        } else {
          queryClient.invalidateQueries({ queryKey: libraryKey(userId) })
        }
        if (!variables.active) {
          window.dispatchEvent(
            new CustomEvent('scout-library-removed', {
              detail: {
                kind: variables.flag.name,
                media: variables.media,
              },
            })
          )
        }
      } else {
        queryClient.invalidateQueries({ queryKey: libraryKey(userId) })
      }
      queryClient.invalidateQueries({
        queryKey: ['account', userId, 'stats'],
      })
    },
  })

  const isFavorite = Boolean(favorites[key])
  const isWatchlisted = Boolean(watchlist[key])
  const rating = ratings[key]?.score || 0
  const writing = pendingWrites > 0 || mutation.isPending
  const busy = writing
  const status = writing
    ? 'pending'
    : mutation.isError
      ? 'error'
      : mutation.isSuccess
        ? 'success'
        : 'idle'

  const writeFlag = (kind, active) => {
    if (writing || !id) return
    if (!user) {
      requireAccount('collection')
      return
    }
    const field = kind === 'favorites' ? 'isFavorite' : 'isWatchlisted'
    mutation.mutate({
      path: `/library/${kind}/${id}`,
      method: active ? 'POST' : 'DELETE',
      body: snapshot,
      flag: { name: kind, field },
      active,
      media: { ...media, id, media_type: mediaType },
    })
  }

  return {
    isFavorite,
    isWatchlisted,
    rating,
    busy,
    status,
    error: mutation.error || null,
    toggleFavorite: () => {
      if (writing || !id) return
      if (!user) {
        requireAccount('collection')
        return
      }
      writeFlag('favorites', !isFavorite)
    },
    toggleWatchlist: () => {
      if (writing || !id) return
      if (!user) {
        requireAccount('collection')
        return
      }
      writeFlag('watchlist', !isWatchlisted)
    },
    setRating: (score) => {
      if (!user) return
      return mutation.mutateAsync({
        path: `/ratings/${id}`,
        method: 'POST',
        body: { ...snapshot, score },
      })
    },
    removeRating: () => {
      if (!user) return
      return mutation.mutateAsync({
        path: `/ratings/${id}`,
        method: 'DELETE',
        body: { mediaType },
      })
    },
  }
}

export default useLibrary
