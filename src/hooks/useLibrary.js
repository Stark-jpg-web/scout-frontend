import { mediaKey, getMediaType } from '../utils/mediaIdentity.js'
import {
  useCollections,
  libraryKey,
  mediaSnapshot,
  mergeServerLibraryItem,
  restoreLibraryItem,
  updateLibraryItemFlag,
  updateLibraryItemRating,
} from './useCollections'
import { collectionCardsKey } from './useCollectionCards'
import { scoutRequest } from '../services/scoutApi'
import {
  useIsMutating,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'
import { requireAccount } from '../utils/requireAccount'
import { sessionKey } from './useSession'
import { notifyMedia } from '../utils/notifyMedia'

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
  const {
    user,
    favorites,
    watchlist,
    ratings,
    isPending: membershipPending,
  } = useCollections()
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
      if (!user || (!variables?.flag && variables?.ratingScore === undefined))
        return null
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
        variables.ratingScore !== undefined
          ? updateLibraryItemRating(
              current,
              variables.media,
              variables.ratingScore
            )
          : updateLibraryItemFlag(current, {
              media: variables.media,
              kind: variables.flag.name,
              active: variables.active,
            })
      )
      return { userId, hasCachedLibrary: true, previousItem }
    },
    onError: (_failure, variables, context) => {
      const userId = context?.userId || variables.userId
      if (variables.flag && userId && isCurrentSession(queryClient, userId)) {
        const collection =
          variables.flag.name === 'watchlist' ? 'watchlist' : 'favorite'
        notifyMedia(
          `${collection}${variables.active ? 'AddFailed' : 'RemoveFailed'}`,
          variables.media,
          'error',
          userId
        )
      }
      if (
        !context?.hasCachedLibrary ||
        (!variables?.flag && variables?.ratingScore === undefined)
      )
        return
      if (!isCurrentSession(queryClient, context.userId)) return
      queryClient.setQueryData(libraryKey(context.userId), (items) =>
        restoreLibraryItem(items, variables.media, context.previousItem)
      )
    },
    onSuccess: (data, variables, context) => {
      const userId = context?.userId || user?._id
      if (!userId || !isCurrentSession(queryClient, userId)) return
      if (variables?.flag || variables?.ratingScore !== undefined) {
        const serverItem = data?.data?.item
        if (context?.hasCachedLibrary) {
          if (serverItem) {
            queryClient.setQueryData(libraryKey(userId), (items) =>
              mergeServerLibraryItem(items, serverItem)
            )
          }
        } else if (variables.flag) {
          queryClient.invalidateQueries({ queryKey: libraryKey(userId) })
        }
        if (variables.flag && !variables.active) {
          window.dispatchEvent(
            new CustomEvent('scout-library-removed', {
              detail: {
                kind: variables.flag.name,
                media: variables.media,
                userId,
              },
            })
          )
        } else if (variables.flag) {
          notifyMedia(
            variables.flag.name === 'watchlist'
              ? 'watchlistAdded'
              : 'favoriteAdded',
            variables.media,
            'success',
            userId
          )
        }
      } else {
        queryClient.invalidateQueries({ queryKey: libraryKey(userId) })
      }
      void queryClient.invalidateQueries({
        queryKey: collectionCardsKey(userId),
      })
      queryClient.invalidateQueries({
        queryKey: ['account', userId, 'stats'],
      })
      void queryClient.invalidateQueries({
        queryKey: ['account', userId, 'activity'],
      })
      void queryClient.invalidateQueries({
        queryKey: ['public-profile'],
        refetchType: 'none',
      })
      if (variables?.ratingScore !== undefined) {
        const discussionKey = [
          'discussions',
          getMediaType(variables.media),
          variables.media.id,
        ]
        const updateComment = (comment) =>
          comment?.user?._id === userId && !comment.deleted
            ? { ...comment, rating: variables.ratingScore || null }
            : comment
        queryClient.setQueriesData({ queryKey: discussionKey }, (cached) => {
          if (cached?.pages)
            return {
              ...cached,
              pages: cached.pages.map((page) => ({
                ...page,
                comments: page.comments.map(updateComment),
              })),
            }
          return updateComment(cached)
        })
        void queryClient.invalidateQueries({
          queryKey: discussionKey,
          refetchType: 'none',
        })
        if (!context?.hasCachedLibrary)
          return queryClient.invalidateQueries({ queryKey: libraryKey(userId) })
      }
    },
  })

  const isFavorite = Boolean(favorites[key])
  const isWatchlisted = Boolean(watchlist[key])
  const ratingPending =
    mutation.isPending &&
    !!user &&
    mutation.variables?.userId === user._id &&
    mutation.variables?.ratingScore !== undefined &&
    mutation.variables.media.id === id &&
    getMediaType(mutation.variables.media) === mediaType
  const rating = ratingPending
    ? mutation.variables.ratingScore
    : ratings[key]?.score || 0
  const writing = pendingWrites > 0 || mutation.isPending
  const busy = writing || (!!user && membershipPending)
  const status = writing
    ? 'pending'
    : mutation.isError
      ? 'error'
      : mutation.isSuccess
        ? 'success'
        : 'idle'

  const writeFlag = (kind, active) => {
    if (busy || !id) return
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
      userId: user._id,
    })
  }

  return {
    isFavorite,
    isWatchlisted,
    rating,
    ratingPending,
    busy,
    status,
    error: mutation.error || null,
    toggleFavorite: () => {
      if (busy || !id) return
      if (!user) {
        requireAccount('collection')
        return
      }
      writeFlag('favorites', !isFavorite)
    },
    toggleWatchlist: () => {
      if (busy || !id) return
      if (!user) {
        requireAccount('collection')
        return
      }
      writeFlag('watchlist', !isWatchlisted)
    },
    setRating: (score) => {
      if (!user || busy || !id) return
      return mutation.mutateAsync({
        path: `/ratings/${id}`,
        method: 'POST',
        body: { ...snapshot, score },
        media: { ...media, id, media_type: mediaType },
        ratingScore: score,
        userId: user._id,
      })
    },
    removeRating: () => {
      if (!user || busy || !id) return
      return mutation.mutateAsync({
        path: `/ratings/${id}`,
        method: 'DELETE',
        body: { mediaType },
        media: { ...media, id, media_type: mediaType },
        ratingScore: 0,
        userId: user._id,
      })
    },
  }
}

export default useLibrary
