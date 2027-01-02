import LoadingSkeleton from '../ui/LoadingSkeleton'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { scoutRequest } from '../../services/scoutApi'
import { getImageUrl } from '../../utils/constants'
export default function WatchedHistory({ user, ar }) {
  const [page, setPage] = useState(1),
    query = useQuery({
      queryKey: ['account', user._id, 'watched', 'history', page],
      queryFn: ({ signal }) =>
        scoutRequest('/library?filter=watched&page=' + page, { signal }).then(
          (r) => r.data
        ),
    })
  return (
    <section className="profile-section profile-stack">
      <h2>{ar ? 'تمت المشاهدة' : 'Watched'}</h2>
      <p className="text-muted">{ar ? 'خاص بك فقط' : 'Only visible to you'}</p>
      {query.isPending ? (
        <LoadingSkeleton variant="rows" />
      ) : query.isError ? (
        <button onClick={() => query.refetch()}>
          {ar ? 'إعادة المحاولة' : 'Retry'}
        </button>
      ) : query.data.library.length === 0 ? (
        <p>{ar ? 'لا توجد أعمال مشاهدة' : 'No watched titles yet'}</p>
      ) : (
        query.data.library.map((item) => (
          <Link
            className="scout-timeline-row"
            key={item._id}
            to={'/' + item.mediaType + '/' + item.mediaId}
          >
            <img
              className="scout-activity-poster"
              src={getImageUrl(item.posterPath, 'w185')}
              alt=""
              loading="lazy"
            />
            <span>
              {item.title || '#' + item.mediaId}
              <small>
                {new Date(item.watchedAt).toLocaleDateString(
                  ar ? 'ar-EG' : 'en-US'
                )}
              </small>
            </span>
          </Link>
        ))
      )}
      <div className="scout-list-actions">
        {page > 1 && (
          <button className="profile-button" onClick={() => setPage(page - 1)}>
            {ar ? 'السابق' : 'Previous'}
          </button>
        )}
        {query.data?.hasMore && (
          <button className="profile-button" onClick={() => setPage(page + 1)}>
            {ar ? 'التالي' : 'Next'}
          </button>
        )}
      </div>
    </section>
  )
}
