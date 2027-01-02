import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { FaEye, FaRegEye } from 'react-icons/fa'
import { useSession, sessionKey } from '../../hooks/useSession'
import { notifyMedia } from '../../utils/notifyMedia'
import { scoutRequest } from '../../services/scoutApi'
import { requireAccount } from '../../utils/requireAccount'
import { getMediaType } from '../../utils/mediaIdentity'
export default function WatchedButton({ media }) {
  const { data: user } = useSession(),
    client = useQueryClient(),
    { i18n } = useTranslation(),
    ar = i18n.language.startsWith('ar')
  const type = getMediaType(media),
    key = ['account', user?._id, 'watched', media.id, type],
    path = '/library/watched/' + media.id + '?mediaType=' + type
  const status = useQuery({
    queryKey: key,
    queryFn: ({ signal }) =>
      scoutRequest(path, { signal }).then((r) => r.data.watched),
    enabled: !!user,
    staleTime: 30000,
  })
  const change = useMutation({
    mutationFn: (active) =>
      scoutRequest(path, {
        method: active ? 'POST' : 'DELETE',
        body: {
          mediaType: type,
          title: media.title || media.name,
          posterPath: media.poster_path,
        },
      }),
    onMutate: async (active) => {
      await client.cancelQueries({ queryKey: key })
      const previous = client.getQueryData(key)
      client.setQueryData(key, active)
      return { previous }
    },
    onError: (_err, _active, context) => {
      if (client.getQueryData(sessionKey)?._id !== user?._id) return
      client.setQueryData(key, context?.previous)
      notifyMedia('actionFailed', media, 'error', user._id)
      void client.invalidateQueries({ queryKey: key })
    },
    onSuccess: (_result, active) => {
      if (client.getQueryData(sessionKey)?._id !== user?._id) return
      client.setQueryData(key, active)
      void client.invalidateQueries({
        queryKey: ['account', user._id, 'activity'],
      })
      void client.invalidateQueries({
        queryKey: ['account', user._id, 'stats'],
      })
      void client.invalidateQueries({
        queryKey: ['account', user._id, 'watched'],
      })
      void client.invalidateQueries({
        queryKey: ['account', user._id, 'library'],
      })
    },
  })
  const watched = change.isPending ? change.variables : !!status.data
  const label = watched
    ? ar
      ? 'إلغاء المشاهدة'
      : 'Mark unwatched'
    : ar
      ? 'تحديد كمشاهد'
      : 'Mark watched'
  return (
    <button
      type="button"
      className="p-1.5 rounded-full bg-surface/80 backdrop-blur-sm border border-border/50 text-foreground transition-transform duration-200 hover:scale-110 focus-visible:ring-1 focus-visible:ring-primary touch-manipulation"
      aria-label={label}
      title={label}
      aria-pressed={watched}
      disabled={change.isPending || (!!user && status.isPending)}
      onClick={() =>
        user ? change.mutate(!watched) : requireAccount('collection')
      }
    >
      {watched ? (
        <FaEye className="text-xs sm:text-sm text-primary" aria-hidden />
      ) : (
        <FaRegEye className="text-xs sm:text-sm" aria-hidden />
      )}
    </button>
  )
}
