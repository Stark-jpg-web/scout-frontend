import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useSession } from '../../hooks/useSession'
import { scoutRequest } from '../../services/scoutApi'
import { avatarUrl } from '../../services/profileApi'
import { getImageUrl } from '../../utils/constants'
export default function ProfileCollection({
  ownerId,
  kind: givenKind,
  preview = false,
  subsection = false,
}) {
  const params = useParams(),
    kind = givenKind || params.kind,
    owner = ownerId || params.username
  const {
      data: viewer,
      isPending: sessionPending,
      isError: sessionError,
    } = useSession(),
    { i18n } = useTranslation(),
    ar = i18n.language.startsWith('ar')
  const [page, setPage] = useState(1),
    [type, setType] = useState('all')
  const query = useQuery({
    queryKey: [
      'public-profile',
      owner,
      viewer?._id || 'guest',
      kind,
      page,
      type,
      preview,
    ],
    queryFn: ({ signal }) =>
      scoutRequest(
        '/users/profile/' +
          encodeURIComponent(owner) +
          '/collections/' +
          kind +
          '?page=' +
          page +
          '&limit=' +
          (preview ? 6 : 24) +
          '&type=' +
          type,
        { signal }
      ).then((r) => r.data),
    enabled: !!owner && !sessionPending && !sessionError,
    retry: false,
  })
  const label =
    kind === 'rated'
      ? ar
        ? 'الأفلام المقيمة'
        : 'Rated movies'
      : kind === 'favorites'
        ? ar
          ? 'المفضلة'
          : 'Favorites'
        : ar
          ? 'قائمة المشاهدة'
          : 'Watchlist'
  const author = query.data?.owner,
    profile = author?.username || owner
  return (
    <section className={subsection ? 'profile-subsection' : 'profile-section'}>
      {!preview && !subsection && author && (
        <header className="flex gap-3 items-center mb-6">
          {avatarUrl(author.avatar?.url) && (
            <img
              className="rounded-full"
              width="48"
              height="48"
              src={avatarUrl(author.avatar.url)}
              alt=""
            />
          )}
          <Link to={'/u/' + encodeURIComponent(profile)}>
            <strong>{author.firstName || profile}</strong>
            <span className="block text-muted" dir="ltr">
              @{profile}
            </span>
          </Link>
        </header>
      )}
      <div className="flex items-center justify-between gap-3">
        {subsection ? (
          <h3>{label}</h3>
        ) : (
          <h2>
            {label}
            {!preview && author ? ' · ' + (author.firstName || profile) : ''}
          </h2>
        )}
        {preview && query.data && (
          <Link
            className="profile-text-button"
            to={'/u/' + encodeURIComponent(profile) + '/' + kind}
          >
            {ar ? 'عرض الكل' : 'See all'}
          </Link>
        )}
      </div>
      {!preview && kind !== 'rated' && (
        <label className="profile-field">
          {ar ? 'نوع العمل' : 'Media type'}
          <select
            value={type}
            onChange={(e) => {
              setType(e.target.value)
              setPage(1)
            }}
          >
            <option value="all">{ar ? 'الكل' : 'All'}</option>
            <option value="movie">{ar ? 'أفلام' : 'Movies'}</option>
            <option value="tv">{ar ? 'مسلسلات' : 'TV'}</option>
          </select>
        </label>
      )}
      {query.isPending && !sessionError && (
        <p role="status">{ar ? 'جارٍ التحميل' : 'Loading'}</p>
      )}
      {sessionError && (
        <p role="status">
          {ar
            ? 'تعذر التحقق من الجلسة. حدّث الصفحة.'
            : 'Could not check your session. Please refresh.'}
        </p>
      )}
      {query.isError && (
        <p role="status">
          {query.error?.status === 403
            ? ar
              ? 'هذه القائمة خاصة'
              : 'This collection is private'
            : ar
              ? 'القائمة غير متاحة'
              : 'Collection unavailable'}
        </p>
      )}
      {query.data?.items.length === 0 && (
        <p>{ar ? 'لا توجد أعمال بعد' : 'No titles yet'}</p>
      )}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mt-5">
        {query.data?.items.map((item) => (
          <Link
            key={item.media_type + ':' + item.id}
            to={'/' + item.media_type + '/' + item.id}
          >
            <img
              className="w-full aspect-[2/3] object-cover rounded-xl"
              src={getImageUrl(item.poster_path)}
              alt=""
              loading="lazy"
            />
            <p className="text-sm mt-2">{item.title}</p>
            {kind === 'rated' && (
              <p className="text-primary text-sm">
                ★ {item.rating}/10
                {item.ratedAt && (
                  <time className="block text-muted" dateTime={item.ratedAt}>
                    {new Date(item.ratedAt).toLocaleDateString(
                      ar ? 'ar' : 'en'
                    )}
                  </time>
                )}
              </p>
            )}
          </Link>
        ))}
      </div>
      {!preview && (
        <div className="flex gap-4 mt-6">
          <button
            className="profile-button"
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
          >
            {ar ? 'السابق' : 'Previous'}
          </button>
          <span aria-live="polite">
            {ar ? 'صفحة' : 'Page'} {page}
          </span>
          <button
            className="profile-button"
            disabled={!query.data?.hasMore}
            onClick={() => setPage(page + 1)}
          >
            {ar ? 'التالي' : 'Next'}
          </button>
        </div>
      )}
    </section>
  )
}
