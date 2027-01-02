import LoadingSkeleton from '../ui/LoadingSkeleton'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useSession } from '../../hooks/useSession'
import { scoutRequest } from '../../services/scoutApi'
import { avatarUrl } from '../../services/profileApi'
import { FaArrowLeft, FaArrowRight } from 'react-icons/fa'
import { getImageUrl } from '../../utils/constants'
import '../../pages/ProfilePage.css'

function RatedCard({ item, ar }) {
  const path = `/${item.media_type}/${item.id}`
  return (
    <article className="profile-rated-card">
      <Link className="profile-rated-cover" to={path}>
        <img
          src={getImageUrl(item.poster_path)}
          alt=""
          loading="lazy"
          width="342"
          height="513"
        />
        <span className="profile-rated-score">
          <span aria-hidden="true">★</span> {item.rating}
          <small>/10</small>
        </span>
        <span className="sr-only">
          {item.title || (ar ? 'عرض العمل' : 'View title')}
        </span>
      </Link>
      <div className="profile-rated-copy">
        <h4>
          <Link to={path}>
            {item.title || (ar ? 'عرض العمل' : 'View title')}
          </Link>
        </h4>
        {item.ratedAt && (
          <time dateTime={item.ratedAt}>
            {new Date(item.ratedAt).toLocaleDateString(ar ? 'ar' : 'en', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })}
          </time>
        )}
        {item.comment?.content && (
          <div className="profile-rated-review">
            <span className="profile-rated-review-label">
              {ar ? 'تعليق' : 'Comment'}
            </span>
            {item.comment.containsSpoilers ? (
              <details key={item.comment.id}>
                <summary>
                  {ar
                    ? 'يحتوي على حرق — اضغط للعرض'
                    : 'Contains spoilers · Reveal'}
                </summary>
                <p dir="auto">{item.comment.content}</p>
              </details>
            ) : (
              <p dir="auto">{item.comment.content}</p>
            )}
            <Link
              className="profile-rated-discussion"
              to={`${path}?comment=${encodeURIComponent(item.comment.id)}`}
            >
              {ar ? 'عرض المناقشة ↗' : 'View discussion ↗'}
            </Link>
          </div>
        )}
      </div>
    </article>
  )
}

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
  const selectedType =
    kind === 'rated' ? (type === 'tv' ? 'tv' : 'movie') : type
  const query = useQuery({
    queryKey: [
      'public-profile',
      owner,
      viewer?._id || 'guest',
      kind,
      page,
      selectedType,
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
          selectedType,
        { signal }
      ).then((r) => r.data),
    enabled: !!owner && !sessionPending && !sessionError,
    retry: false,
  })
  const label =
    kind === 'rated'
      ? ar
        ? 'تقييمات الأفلام والمسلسلات'
        : 'Rated movies & shows'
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
            className="profile-text-button group inline-flex items-center gap-1.5"
            to={'/u/' + encodeURIComponent(profile) + '/' + kind}
          >
            <span>{ar ? 'عرض الكل' : 'See all'}</span>
            {ar ? (
              <FaArrowLeft
                className="text-xs transition-transform group-hover:-translate-x-1"
                aria-hidden="true"
              />
            ) : (
              <FaArrowRight
                className="text-xs transition-transform group-hover:translate-x-1"
                aria-hidden="true"
              />
            )}
          </Link>
        )}
      </div>
      {kind === 'rated' && (
        <div
          className="profile-rating-switch"
          role="group"
          aria-label={ar ? 'نوع التقييمات' : 'Rated media type'}
        >
          {[
            ['movie', ar ? 'الأفلام' : 'Movies'],
            ['tv', ar ? 'المسلسلات' : 'Shows'],
          ].map(([value, text]) => (
            <button
              type="button"
              key={value}
              aria-pressed={selectedType === value}
              onClick={() => {
                setType(value)
                setPage(1)
              }}
            >
              {text}
            </button>
          ))}
        </div>
      )}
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
      {query.isPending && !sessionError && <LoadingSkeleton variant="cards" />}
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
        <p className="text-muted mt-5">
          {kind === 'rated'
            ? selectedType === 'tv'
              ? ar
                ? 'لم تُضف تقييمات لمسلسلات بعد.'
                : 'No rated shows yet.'
              : ar
                ? 'لم تُضف تقييمات لأفلام بعد.'
                : 'No rated movies yet.'
            : ar
              ? 'لا توجد أعمال بعد'
              : 'No titles yet'}
        </p>
      )}
      <div
        className={
          kind === 'rated'
            ? 'profile-ratings-grid'
            : 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mt-5'
        }
        aria-busy={query.isFetching}
      >
        {query.data?.items.map((item) =>
          kind === 'rated' ? (
            <RatedCard
              key={item.media_type + ':' + item.id}
              item={item}
              ar={ar}
            />
          ) : (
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
            </Link>
          )
        )}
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
