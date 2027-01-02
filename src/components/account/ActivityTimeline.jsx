import { episodePath } from '../../hooks/useEpisodeRatings'
import LoadingSkeleton from '../ui/LoadingSkeleton'
import { useState, Fragment } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { getImageUrl } from '../../utils/constants'
import { scoutRequest } from '../../services/scoutApi'
export default function ActivityTimeline({
  ar,
  owner,
  viewer,
  preview = false,
  initial = [],
}) {
  const [page, setPage] = useState(1),
    [kind, setKind] = useState('')
  const query = useQuery({
    queryKey: [
      'account',
      viewer?._id || 'guest',
      'activity',
      owner?._id,
      kind,
      page,
    ],
    queryFn: ({ signal }) =>
      scoutRequest(
        '/users/' +
          (owner?._id === viewer?._id
            ? 'me'
            : 'profile/' + encodeURIComponent(owner.username || owner._id)) +
          '/activity?page=' +
          page +
          '&kind=' +
          kind,
        { signal }
      ).then((r) => r.data),
    enabled: !preview && !!owner,
  })
  const items = preview ? initial.slice(0, 6) : query.data?.items || []
  const ownProfile = !!owner?._id && owner?._id === viewer?._id
  const locale = ar ? 'ar-EG' : 'en-US',
    day = (item) =>
      new Date(item.at).toLocaleDateString(locale, { dateStyle: 'long' }),
    labels = {
      rated: ar ? 'قيّم' : 'Rated',
      favorited: ar ? 'أضاف للمفضلة' : 'Favorited',
      watchlisted: ar ? 'أضاف لقائمة المشاهدة' : 'Watchlisted',
      watched: ar ? 'شاهد' : 'Watched',
    }
  const filters = Object.entries(labels).filter(
    ([key]) => key !== 'watched' || ownProfile
  )
  return (
    <div className="profile-stack">
      {!preview && (
        <label className="profile-field activity-filter">
          <span>{ar ? 'نوع النشاط' : 'Activity type'}</span>
          <select
            value={kind}
            onChange={(e) => {
              setKind(e.target.value)
              setPage(1)
            }}
          >
            <option value="">{ar ? 'كل النشاط' : 'All activity'}</option>
            {filters.map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
      )}
      {!preview && query.isPending && <LoadingSkeleton variant="rows" />}
      {!preview && query.isError && (
        <p role="alert">
          {ar ? 'النشاط غير متاح' : 'Activity unavailable'}{' '}
          <button onClick={() => query.refetch()}>
            {ar ? 'إعادة المحاولة' : 'Retry'}
          </button>
        </p>
      )}
      {items.map((item, i) => (
        <Fragment key={item.action + ':' + item.mediaType + ':' + item.mediaId}>
          {(i === 0 || day(items[i - 1]) !== day(item)) && (
            <h3 className="scout-timeline-day">{day(item)}</h3>
          )}
          <Link
            className="scout-timeline-row"
            to={
              item.mediaType === 'episode'
                ? episodePath(item)
                : '/' + item.mediaType + '/' + item.mediaId
            }
          >
            <img
              className="scout-activity-poster"
              loading="lazy"
              src={getImageUrl(item.posterPath, 'w185')}
              alt=""
            />
            <span className="flex-1">
              {item.title || '#' + item.mediaId}
              {item.mediaType === 'episode' && (
                <small>
                  {ar ? 'حلقة' : 'Episode'} · S{item.seasonNumber}E
                  {item.episodeNumber}
                </small>
              )}
              <small>
                {labels[item.action]}{' '}
                {item.action === 'rated' && item.rating != null
                  ? '★ ' + item.rating
                  : ''}{' '}
                ·{' '}
                {new Date(item.at).toLocaleTimeString(locale, {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </small>
            </span>
          </Link>
        </Fragment>
      ))}
      {!items.length && (preview || query.isSuccess) && (
        <p className="text-muted">{ar ? 'لا يوجد نشاط' : 'No activity yet'}</p>
      )}
      {!preview && (
        <div className="scout-list-actions">
          {page > 1 && (
            <button
              className="profile-button"
              onClick={() => setPage(page - 1)}
            >
              {ar ? 'السابق' : 'Previous'}
            </button>
          )}
          {query.data?.hasMore && (
            <button
              className="profile-button"
              onClick={() => setPage(page + 1)}
            >
              {ar ? 'التالي' : 'Next'}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
