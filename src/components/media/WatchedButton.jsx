import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { FaEye, FaRegEye } from 'react-icons/fa'
import { useSession } from '../../hooks/useSession'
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
    onSuccess: (_result, active) => {
      client.setQueryData(key, active)
      void client.invalidateQueries({
        queryKey: ['account', user._id, 'watched'],
      })
      void client.invalidateQueries({
        queryKey: ['account', user._id, 'library'],
      })
    },
  })
  const watched = change.isPending ? change.variables : !!status.data
  return (
    <div>
      <button
        type="button"
        className={watched ? 'profile-primary' : 'profile-button'}
        aria-pressed={watched}
        disabled={change.isPending || (!!user && status.isPending)}
        onClick={() =>
          user ? change.mutate(!watched) : requireAccount('collection')
        }
      >
        {watched ? <FaEye aria-hidden /> : <FaRegEye aria-hidden />}{' '}
        {watched
          ? ar
            ? 'تمت المشاهدة'
            : 'Watched'
          : ar
            ? 'تحديد كمشاهد'
            : 'Mark watched'}
      </button>
      {change.isError && (
        <p role="alert">
          {ar ? 'تعذر حفظ المشاهدة' : 'Could not save watched status'}{' '}
          <button onClick={() => change.mutate(change.variables)}>
            {ar ? 'إعادة المحاولة' : 'Retry'}
          </button>
        </p>
      )}
    </div>
  )
}
