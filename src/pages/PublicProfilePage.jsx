import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQueries, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { accountRequest } from '../services/accountApi'
import { avatarUrl } from '../services/profileApi'
import { fetchGenres, fetchMediaDetails } from '../services/tmdb/movieApi'
import BadgePill from '../components/account/BadgePill'
import ShareButton from '../components/ui/ShareButton'
import AdminDeleteAccount from '../components/account/AdminDeleteAccount'
import useStore from '../store/useStore'

export default function PublicProfilePage() {
  const { username } = useParams()
  const { i18n } = useTranslation()
  const ar = i18n.language.startsWith('ar')
  const language = ar ? 'ar-SA' : 'en-US'
  const [now, setNow] = useState(() => Date.now())
  const query = useQuery({
    queryKey: ['public-profile', username],
    queryFn: () =>
      accountRequest(`/profile/${encodeURIComponent(username)}`, {
        method: 'GET',
      }),
    retry: false,
  })
  const user = query.data?.data.user
  const picks = [
    ...(user?.favoriteMovies || []).map((id) => ['movie', id]),
    ...(user?.favoriteShows || []).map((id) => ['tv', id]),
  ]
  const titles = useQueries({
    queries: picks.map(([type, id]) => ({
      queryKey: ['profile-title', type, id, language],
      queryFn: () => fetchMediaDetails(type, id, language),
      staleTime: 300000,
    })),
  })
  const genres = useQuery({
    queryKey: ['genres', language],
    queryFn: () => fetchGenres('movie', language),
    enabled: !!user?.favoriteGenres?.length,
  })
  const statusMediaId = user?.status?.mediaId
  const statusMediaType = user?.status?.mediaType
  const statusDetails = useQuery({
    queryKey: ['profile-title', statusMediaType, statusMediaId, language],
    queryFn: () => fetchMediaDetails(statusMediaType, statusMediaId, language),
    enabled: !!statusMediaId && !!statusMediaType && !user?.status?.mediaTitle,
    staleTime: 300000,
  })
  useEffect(() => {
    const expiry =
      user?.status?.expiresAt && new Date(user.status.expiresAt).getTime()
    if (!expiry || expiry <= now) return
    const timer = setTimeout(
      () => setNow(Date.now()),
      Math.min(2147483647, expiry - now + 50)
    )
    return () => clearTimeout(timer)
  }, [user?.status?.expiresAt, now])
  if (query.isPending)
    return <p role="status">{ar ? 'جارٍ تحميل الملف…' : 'Loading profile…'}</p>
  if (query.isError || !user)
    return (
      <section className="profile-quiet">
        <h1>{ar ? 'الملف غير متاح' : 'Profile unavailable'}</h1>
        <Link className="profile-button" to="/">
          {ar ? 'العودة للاستكشاف' : 'Back to Discover'}
        </Link>
      </section>
    )
  const name = user.firstName || user.username
  const activeStatus =
    user.status?.text &&
    (!user.status.expiresAt || new Date(user.status.expiresAt).getTime() > now)
      ? user.status
      : null
  const backdrop = /^\/[\w-]+\.(jpg|png|webp)$/.test(
    user.banner?.backdropPath || ''
  )
    ? user.banner.backdropPath
    : null
  return (
    <article className="scout-profile" data-accent={user.accentColor || 'gold'}>
      <div
        className="profile-banner"
        style={
          user.banner?.artwork === 'scout-black-hole'
            ? {
                backgroundImage: 'url("/covers/scout-black-hole.webp")',
                backgroundPosition: 'center',
                backgroundSize: 'contain',
                backgroundRepeat: 'no-repeat',
                backgroundColor: '#050505',
              }
            : backdrop
              ? {
                  backgroundImage: `linear-gradient(0deg,var(--background),transparent), url("https://image.tmdb.org/t/p/w1280${backdrop}")`,
                  backgroundPosition: `center ${user.banner.position ?? 50}%`,
                }
              : undefined
        }
      >
        <span className="profile-eyebrow">
          SCOUT / {ar ? 'مساحة سينمائية' : 'A CINEMA CORNER'}
        </span>
      </div>
      <header className="profile-header">
        <div className="profile-identity">
          <div className="profile-avatar-wrap">
            {activeStatus && (
              <div className="profile-thought" dir="auto">
                {activeStatus.emoji} {activeStatus.text}
              </div>
            )}
            <div className="profile-avatar">
              {avatarUrl(user.avatar?.url) ? (
                <img src={avatarUrl(user.avatar.url)} alt="" />
              ) : (
                name.slice(0, 1)
              )}
            </div>
          </div>
          <div className="profile-name">
            <h1>{name}</h1>
            <p className="text-muted">@{user.username}</p>
            <BadgePill badge={user.badge} />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <ShareButton username={username} profileName={name} />
          <AdminDeleteAccount key={user._id} user={user} ar={ar} />
        </div>
      </header>
      {user.bio && <p className="profile-bio">{user.bio}</p>}
      {user.createdAt && (
        <p className="text-muted text-xs my-6">
          {ar ? 'عضو منذ ' : 'Member since '}
          {new Date(user.createdAt).toLocaleDateString(language, {
            year: 'numeric',
            month: 'long',
          })}
        </p>
      )}
      {activeStatus?.mediaId && (
        <Link
          className="profile-text-button"
          to={`/${activeStatus.mediaType}/${activeStatus.mediaId}`}
        >
          {[
            activeStatus.text,
            activeStatus.mediaTitle ||
              statusDetails.data?.title ||
              statusDetails.data?.name,
          ]
            .filter(Boolean)
            .join(' ')}{' '}
          ↗
        </Link>
      )}
      {['movie', 'tv'].map((type) => (
        <section className="profile-section" key={type}>
          <h2 className="mb-5">
            {type === 'movie'
              ? ar
                ? 'الأفلام المختارة المفضلة'
                : 'Selected favorite movies'
              : ar
                ? 'مسلسلات مختارة مفضلة'
                : 'Selected favorite shows'}
          </h2>
          <div className="profile-posters">
            {picks.map(
              ([kind, id], index) =>
                kind === type && (
                  <Link key={`${kind}:${id}`} to={`/${kind}/${id}`}>
                    <div className="profile-poster">
                      {titles[index].data?.poster_path ? (
                        <img
                          src={`https://image.tmdb.org/t/p/w342${titles[index].data.poster_path}`}
                          alt=""
                          loading="lazy"
                        />
                      ) : (
                        <span>🎬</span>
                      )}
                    </div>
                    <p className="text-sm mt-2">
                      {titles[index].data?.title ||
                        titles[index].data?.name ||
                        (ar ? 'عرض العمل' : 'View title')}
                    </p>
                  </Link>
                )
            )}
          </div>
          {!picks.some(([kind]) => kind === type) && (
            <p className="text-muted text-sm mt-3">
              {ar ? 'لم يختر أعمالاً بعد.' : 'No featured picks yet.'}
            </p>
          )}
        </section>
      ))}
      {user.libraryFavorites?.length > 0 && (
        <section className="profile-section">
          <h2>{ar ? 'قائمة المفضلة' : 'Favorites'}</h2>
          <div className="profile-posters profile-library-posters mt-5">
            {user.libraryFavorites.map((item) => (
              <Link
                key={`${item.mediaType}:${item.mediaId}`}
                to={`/${item.mediaType}/${item.mediaId}`}
              >
                <div className="profile-poster">
                  {item.posterPath ? (
                    <img
                      src={`https://image.tmdb.org/t/p/w342${item.posterPath}`}
                      alt=""
                      loading="lazy"
                    />
                  ) : (
                    <span>🎬</span>
                  )}
                </div>
                <p className="text-sm mt-2">
                  {item.title || (ar ? 'عرض العمل' : 'View title')}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}
      {user.libraryWatchlist?.length > 0 && (
        <section className="profile-section">
          <h2>{ar ? 'قائمة المشاهدة' : 'Watchlist'}</h2>
          <div className="profile-posters profile-library-posters mt-5">
            {user.libraryWatchlist.map((item) => (
              <Link
                key={`${item.mediaType}:${item.mediaId}`}
                to={`/${item.mediaType}/${item.mediaId}`}
              >
                <div className="profile-poster">
                  {item.posterPath ? (
                    <img
                      src={`https://image.tmdb.org/t/p/w342${item.posterPath}`}
                      alt=""
                      loading="lazy"
                    />
                  ) : (
                    <span>🎬</span>
                  )}
                </div>
                <p className="text-sm mt-2">
                  {item.title || (ar ? 'عرض العمل' : 'View title')}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}
      {user.ratedMovies?.length > 0 && (
        <section className="profile-section">
          <h2>{ar ? 'الأفلام المقيمة' : 'Rated movies'}</h2>
          <div className="profile-posters profile-library-posters mt-5">
            {user.ratedMovies.map((item) => (
              <article
                className="profile-rated-title"
                key={`${item.mediaType}:${item.mediaId}`}
              >
                <Link to={`/${item.mediaType}/${item.mediaId}`}>
                  <div className="profile-poster">
                    {item.posterPath ? (
                      <img
                        src={`https://image.tmdb.org/t/p/w342${item.posterPath}`}
                        alt=""
                        loading="lazy"
                      />
                    ) : (
                      <span>🎬</span>
                    )}
                    <span className="profile-rating-badge">
                      ★ {item.userRating}/10
                    </span>
                  </div>
                  <p className="text-sm mt-2">
                    {item.title || (ar ? 'عرض العمل' : 'View title')}
                  </p>
                </Link>
                {item.comments?.map((comment, index) => (
                  <p
                    className="profile-rated-comment"
                    dir={comment.containsSpoilers ? 'auto' : undefined}
                    key={`${item.mediaId}:${index}`}
                  >
                    {comment.containsSpoilers
                      ? ar
                        ? 'تعليق يحتوي على حرق'
                        : 'Spoiler comment'
                      : comment.content}
                  </p>
                ))}
              </article>
            ))}
          </div>
        </section>
      )}
      {user.activity?.length > 0 && (
        <section className="profile-section">
          <h2>{ar ? 'النشاط الأخير' : 'Recent activity'}</h2>
          <div className="profile-activity mt-4">
            {user.activity.map((item) => (
              <Link
                key={`${item.action}:${item.mediaType}:${item.mediaId}`}
                to={`/${item.mediaType}/${item.mediaId}`}
              >
                <span className="profile-activity-copy">
                  <span>{item.title || `#${item.mediaId}`}</span>
                  {item.at && (
                    <small className="text-muted">
                      {new Date(item.at).toLocaleDateString(language, {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </small>
                  )}
                </span>
                <span className="profile-activity-kind text-primary">
                  {item.action === 'favorited'
                    ? ar
                      ? 'أضيف إلى المفضلة'
                      : 'Added to favorites'
                    : item.action === 'watchlisted'
                      ? ar
                        ? 'أضيف إلى قائمة المشاهدة'
                        : 'Added to watchlist'
                      : ar
                        ? `قيّمت ${item.rating}/10`
                        : `Rated ${item.rating}/10`}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
      {!!user.favoriteGenres?.length && (
        <section className="profile-section">
          <h2>{ar ? 'الأنواع المفضلة' : 'Favorite genres'}</h2>
          <div className="profile-chips mt-4">
            {genres.data?.genres
              ?.filter((genre) => user.favoriteGenres.includes(genre.id))
              .map((genre) => (
                <Link
                  key={genre.id}
                  to={`/discover/genre/${genre.id}`}
                  onClick={() => useStore.setState({ mediaType: 'movie' })}
                >
                  {genre.name} ↗
                </Link>
              ))}
          </div>
        </section>
      )}
      <section className="profile-section">
        <h2>
          {ar ? 'المراجعات العامة' : 'Public reviews'} ({user.reviewCount || 0})
        </h2>
        <div className="profile-stack mt-4">
          {user.reviews?.map((review) => (
            <article key={review._id} className="badge-card">
              <Link to={`/${review.mediaType}/${review.mediaId}`}>
                {review.mediaTitle || (ar ? 'عرض العمل' : 'View title')} ↗
              </Link>
              <div className="text-sm text-muted">
                ★ {review.rating}/10 ·{' '}
                <time dateTime={review.createdAt}>
                  {new Date(review.createdAt).toLocaleDateString(language)}
                </time>
              </div>
              {review.containsSpoilers ? (
                <details>
                  <summary>
                    {ar
                      ? 'يحتوي على حرق — اضغط للعرض'
                      : 'Contains spoilers — reveal'}
                  </summary>
                  <p dir="auto">{review.content}</p>
                </details>
              ) : (
                <p dir="auto">{review.content}</p>
              )}
            </article>
          ))}
        </div>
      </section>
    </article>
  )
}
