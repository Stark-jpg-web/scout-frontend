import ProfileCollection from '../components/account/ProfileCollection'
import PrivacyTab from '../components/account/PrivacyTab'
import SocialPanel from '../components/account/SocialPanel'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQueries, useQuery } from '@tanstack/react-query'
import useStore from '../store/useStore'
import { useSession, useAccountActions } from '../hooks/useSession'
import { accountRequest } from '../services/accountApi'
import { avatarUrl } from '../services/profileApi'
import {
  fetchGenres,
  fetchMediaDetails,
  searchMedia,
} from '../services/tmdb/movieApi'
import { useDebounce } from '../hooks/useDebounce'
import ProfileDialog from '../components/account/ProfileDialog'
import LibraryImport from '../components/library/LibraryImport'
import ShareButton from '../components/ui/ShareButton'
import PreferencesControls from '../components/ui/PreferencesControls'
import BadgeCollection from '../components/account/BadgeCollection'
import BadgePill from '../components/account/BadgePill'
import { notifyMedia } from '../utils/notifyMedia'
import AvatarEditor from '../components/account/AvatarEditor'
import './ProfilePage.css'

const presets = [
  ['👀', 'Currently watching', 'أشاهد الآن'],
  ['🍿', 'Movie night', 'ليلة سينمائية'],
  ['📺', 'Binge-watching', 'ماراثون مسلسلات'],
  ['🧠', 'Processing that ending', 'أستوعب تلك النهاية'],
  ['🔍', 'Looking for something to watch', 'أبحث عما أشاهده'],
  ['🎬', 'In cinema mode', 'في أجواء السينما'],
  ['😭', 'Emotionally destroyed', 'حطمني هذا الفيلم'],
  ['🤯', 'Still thinking about that plot twist', 'أفكر بتلك المفاجأة'],
  ['💤', 'Fell asleep halfway through', 'نمت في منتصف الفيلم'],
  ['🔁', 'Rewatching a favorite', 'أعيد مشاهدة عمل مفضل'],
  ['🚫', 'No spoilers, please', 'بدون حرق من فضلك'],
  ['🎭', 'In the mood for drama', 'في مزاج درامي'],
  ['⭐', 'Just discovered a masterpiece', 'اكتشفت تحفة فنية'],
  ['📚', 'Catching up on my watchlist', 'ألحق بقائمة المشاهدة'],
]
const currentTime = () => Date.now()
const image = (path, size = 'w342') =>
  /^\/[\w-]+\.(jpg|png|webp)$/.test(path || '')
    ? `https://image.tmdb.org/t/p/${size}${path}`
    : undefined

export default function ProfilePage() {
  const { i18n } = useTranslation()
  const ar = i18n.language.startsWith('ar')
  const L = (en, arabic) => (ar ? arabic : en)
  const { data: user, isPending, isError, refetch } = useSession()
  const { acceptSession, signOut } = useAccountActions()
  const [params, setParams] = useSearchParams()
  const tab = [
    'overview',
    'favorites',
    'activity',
    'badges',
    'privacy',
    'preferences',
  ].includes(params.get('tab'))
    ? params.get('tab')
    : 'overview'
  const [dialog, setDialog] = useState('')
  const [favoriteKind, setFavoriteKind] = useState('movie')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [now, setNow] = useState(() => Date.now())
  const [status, setStatus] = useState({
    text: '',
    emoji: '🍿',
    duration: '24',
  })
  const [customDate, setCustomDate] = useState('')
  const [attached, setAttached] = useState(null)
  const [dirty, setDirty] = useState(false)
  const [dragged, setDragged] = useState(null)
  const [form, setForm] = useState({})
  const [query, setQuery] = useState('')
  const [bannerPosition, setBannerPosition] = useState(50)
  const [previewBanner, setPreviewBanner] = useState(null)

  const debounced = useDebounce(query, 400)
  const debouncedUsername = useDebounce(form.username || '', 500)
  const language = ar ? 'ar-SA' : 'en-US'
  const attachedDetails = useQuery({
    queryKey: ['profile-title', attached?.media_type, attached?.id, language],
    queryFn: () =>
      fetchMediaDetails(attached.media_type, attached.id, language),
    enabled: !!attached?.id && !attached?.title,
  })
  const stats = useQuery({
    queryKey: ['account', user?._id, 'stats'],
    queryFn: () =>
      accountRequest('/me/stats', { method: 'GET' }).then((r) => r.data),
    enabled: !!user,
  })
  const searchType = dialog === 'favorites' ? favoriteKind : 'multi'
  const search = useQuery({
    queryKey: ['profile-search', searchType, debounced, language],
    queryFn: () =>
      searchMedia(debounced, searchType, 1, language).then((data) => ({
        ...data,
        results: (data.results || [])
          .filter((item) =>
            searchType === 'multi'
              ? ['movie', 'tv'].includes(item.media_type)
              : true
          )
          .map((item) =>
            searchType === 'multi' ? item : { ...item, media_type: searchType }
          ),
      })),
    enabled:
      !!user &&
      debounced.trim().length >= 2 &&
      ['favorites', 'banner', 'status'].includes(dialog),
  })
  const genres = useQuery({
    queryKey: ['genres', language],
    queryFn: () => fetchGenres('movie', language),
    enabled: !!user,
  })
  const availability = useQuery({
    queryKey: ['account', 'username', debouncedUsername],
    queryFn: () =>
      accountRequest(
        `/me/username?username=${encodeURIComponent(debouncedUsername)}`,
        { method: 'GET' }
      ),
    enabled:
      !!user &&
      dialog === 'info' &&
      /^[a-z0-9_]{3,30}$/.test(debouncedUsername) &&
      debouncedUsername !== user.username,
    retry: false,
  })
  const favoriteSpecs = [
    ...(user?.favoriteMovies || []).map((id) => ['movie', id]),
    ...(user?.favoriteShows || []).map((id) => ['tv', id]),
  ]
  const favorites = useQueries({
    queries: favoriteSpecs.map(([type, id]) => ({
      queryKey: ['profile-title', type, id, language],
      queryFn: () => fetchMediaDetails(type, id, language),
      staleTime: 300000,
    })),
  })

  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(''), 2600)
    return () => clearTimeout(timer)
  }, [message])
  useEffect(() => {
    const expiry = user?.status?.expiresAt
      ? new Date(user.status.expiresAt).getTime()
      : null
    const timer =
      expiry && expiry > now
        ? setTimeout(
            () => setNow(Date.now()),
            Math.min(expiry - now + 50, 2147483647)
          )
        : null
    const refresh = () => {
      if (document.visibilityState === 'visible') setNow(Date.now())
    }
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [user?.status?.expiresAt, now])
  const activeStatus =
    user?.status?.text &&
    (!user.status.expiresAt || new Date(user.status.expiresAt).getTime() > now)
      ? user.status
      : null
  const statusDetails = useQuery({
    queryKey: [
      'profile-title',
      activeStatus?.mediaType,
      activeStatus?.mediaId,
      language,
    ],
    queryFn: () =>
      fetchMediaDetails(activeStatus.mediaType, activeStatus.mediaId, language),
    enabled: !!activeStatus?.mediaId && !activeStatus?.mediaTitle,
    staleTime: 300000,
  })
  const activeTitle =
    activeStatus?.mediaTitle ||
    statusDetails.data?.title ||
    statusDetails.data?.name
  const activityPrivacy =
    user?.preferences?.activityPrivacy ||
    stats.data?.activityPrivacy ||
    'public'
  const favoritesPrivacy =
    user?.preferences?.favoritesPrivacy ||
    stats.data?.favoritesPrivacy ||
    'public'
  const watchlistPrivacy =
    user?.preferences?.watchlistPrivacy ||
    stats.data?.watchlistPrivacy ||
    'public'
  const activity =
    stats.data?.activity ||
    (stats.data?.recent || []).map((item) => ({
      ...item,
      action: 'rated',
      rating: item.userRating,
      at: null,
    }))
  const ratedActivity = activity.filter((item) => item.action === 'rated')
  const nonRatedActivity = activity.filter((item) => item.action !== 'rated')
  const activityLabel = (item) =>
    item.action === 'favorited'
      ? L('Added to favorites', 'أضيف إلى المفضلة')
      : item.action === 'watchlisted'
        ? L('Added to watchlist', 'أضيف إلى قائمة المشاهدة')
        : L(`Rated ${item.rating}/10`, `قيّمت ${item.rating}/10`)
  const changeActivityPrivacy = (value) =>
    run(() => save('/me/preferences', { activityPrivacy: value }), false)
  const changeFavoritesPrivacy = (value) =>
    run(() => save('/me/preferences', { favoritesPrivacy: value }), false)
  const changeWatchlistPrivacy = (value) =>
    run(() => save('/me/preferences', { watchlistPrivacy: value }), false)
  const open = (kind, option) => {
    setNow(currentTime())
    setError('')
    setMessage('')
    setDirty(false)
    setQuery('')
    setPreviewBanner(null)
    if (!user) {
      setDialog('guest')
      return
    }
    if (kind === 'favorites') setFavoriteKind(option || 'movie')
    if (kind === 'info')
      setForm({
        firstName: user.firstName || '',
        lastName: user.lastName || '',
        username: user.username || user.name || '',
        dateOfBirth: user.dateOfBirth?.slice(0, 10) || '',
        bio: user.bio || '',
      })
    if (kind === 'status') {
      setStatus({
        text: activeStatus?.text || '',
        emoji: activeStatus?.emoji || '🍿',
        duration: activeStatus?.expiresAt ? 'custom' : 'never',
      })
      setCustomDate(
        activeStatus?.expiresAt
          ? new Date(
              new Date(activeStatus.expiresAt).getTime() -
                new Date().getTimezoneOffset() * 60000
            )
              .toISOString()
              .slice(0, 16)
          : ''
      )
      setAttached(
        activeStatus?.mediaId
          ? {
              id: activeStatus.mediaId,
              media_type: activeStatus.mediaType,
              title: activeStatus.mediaTitle,
            }
          : null
      )
    }
    setDialog(kind)
  }
  const run = async (task, close = true, notice) => {
    if (busy) return
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await task()
      setDirty(false)
      if (close) setDialog('')
      setMessage(L('Changes saved.', 'تم حفظ التغييرات.'))
      if (notice)
        notifyMedia(notice.success, notice.media, 'success', user?._id)
    } catch (err) {
      if (notice) notifyMedia(notice.failure, notice.media, 'error', user?._id)
      setError(
        ar ? 'تعذر حفظ التغييرات. تحقق من البيانات وحاول مجدداً.' : err.message
      )
    } finally {
      setBusy(false)
    }
  }
  const save = async (path, body, method = 'PATCH') => {
    const result = await accountRequest(path, { method, body })
    await acceptSession(result)
  }
  const field = (key, label, props = {}) => (
    <label className="profile-field">
      {label}
      <input
        name={key}
        value={form[key] || ''}
        onChange={(e) => {
          setForm({ ...form, [key]: e.target.value })
          setDirty(true)
        }}
        {...props}
      />
    </label>
  )
  const close = () => {
    if (!busy) {
      setDialog('')
      setError('')
    }
  }
  const reorder = (type, from, to) => {
    const key = type === 'movie' ? 'favoriteMovies' : 'favoriteShows'
    const ids = [...(user[key] || [])]
    if (from === to || from < 0 || to < 0 || to >= ids.length) return
    ids.splice(to, 0, ids.splice(from, 1)[0])
    run(() => save('/me/favorites', { [key]: ids }), false)
  }
  const titlePicker = (
    <div className="profile-stack">
      <div className="flex gap-3">
        <input
          className="min-w-0 flex-1"
          type="search"
          aria-label={L('Search titles', 'ابحث عن عمل')}
          placeholder={L('Search for a title…', 'ابحث عن عنوان…')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {search.isFetching && (
        <p role="status">{L('Searching…', 'جارٍ البحث…')}</p>
      )}
      {search.isError && (
        <button className="profile-button" onClick={() => search.refetch()}>
          {L('Search failed. Retry', 'تعذر البحث. أعد المحاولة')}
        </button>
      )}
      {debounced.length >= 2 && search.data?.results?.length === 0 && (
        <p>{L('No titles found.', 'لا توجد نتائج.')}</p>
      )}
      <div className="profile-search-results">
        {search.data?.results?.slice(0, 12).map((item) => (
          <button
            key={`${item.media_type}:${item.id}`}
            type="button"
            className="profile-search-result"
            disabled={busy || (dialog === 'banner' && !item.backdrop_path)}
            onClick={() => {
              if (dialog === 'banner') {
                setPreviewBanner({
                  mediaId: item.id,
                  mediaType: item.media_type,
                  backdropPath: item.backdrop_path,
                })
                setBannerPosition(user.banner?.position ?? 50)
                setDirty(true)
              } else if (dialog === 'status') {
                setAttached({
                  id: item.id,
                  media_type: item.media_type,
                  title: item.title || item.name,
                })
                setDirty(true)
                setQuery('')
              } else {
                const key =
                  item.media_type === 'movie'
                    ? 'favoriteMovies'
                    : 'favoriteShows'
                const ids = user[key] || []
                if (ids.length >= 4 || ids.includes(item.id)) {
                  notifyMedia(
                    ids.includes(item.id)
                      ? 'profileAlreadyPicked'
                      : 'profilePicksFull',
                    item,
                    'error',
                    user._id
                  )
                  setError(
                    L(
                      'Choose up to four different titles per category.',
                      'اختر أربعة أعمال مختلفة كحد أقصى لكل فئة.'
                    )
                  )
                  return
                }
                run(
                  () => save('/me/favorites', { [key]: [...ids, item.id] }),
                  false,
                  {
                    success: 'profileFavoriteAdded',
                    failure: 'profileFavoriteAddFailed',
                    media: item,
                  }
                )
              }
            }}
          >
            {image(item.poster_path) && (
              <img
                src={image(item.poster_path)}
                alt=""
                width="40"
                height="60"
                loading="lazy"
              />
            )}
            <span>{item.title || item.name}</span>
            <span aria-hidden="true">＋</span>
          </button>
        ))}
      </div>
    </div>
  )

  const favoriteRows = ['movie', 'tv'].map((type) => {
    const entries = favoriteSpecs
      .map(([kind, id], index) => ({ kind, id, query: favorites[index] }))
      .filter((entry) => entry.kind === type)
    return (
      <section key={type} className="profile-section">
        <div className="profile-section-heading">
          <h2>
            {type === 'movie'
              ? L('Favorite films', 'الأفلام المفضلة')
              : L('Favorite series', 'المسلسلات المفضلة')}
          </h2>
          <button
            className="profile-text-button"
            onClick={() => {
              open('favorites', type)
            }}
          >
            {L('Curate your four', 'اختر أعمالك الأربعة')} ＋
          </button>
        </div>
        <div className="profile-posters">
          {entries.map(({ id, query: item }, index) => (
            <article
              key={id}
              draggable={!!user && !busy}
              onDragStart={() => setDragged({ type, index })}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                if (dragged?.type === type) reorder(type, dragged.index, index)
                setDragged(null)
              }}
            >
              <Link to={`/${type}/${id}`} className="profile-poster">
                {item.data?.poster_path ? (
                  <img
                    src={image(item.data.poster_path)}
                    alt={item.data.title || item.data.name}
                    loading="lazy"
                  />
                ) : (
                  <span>
                    {item.isPending
                      ? '…'
                      : item.isError
                        ? L('Title unavailable', 'العمل غير متاح')
                        : id}
                  </span>
                )}
              </Link>
              <p className="truncate text-sm mt-2">
                {item.data?.title || item.data?.name || '—'}
              </p>
              <div className="flex gap-1 justify-between">
                <button
                  disabled={busy || index === 0}
                  aria-label={L('Move earlier', 'تحريك للأمام')}
                  onClick={() => reorder(type, index, index - 1)}
                >
                  ←
                </button>
                <button
                  disabled={busy}
                  aria-label={L('Remove favorite', 'إزالة من المفضلة')}
                  onClick={() =>
                    run(
                      () =>
                        save('/me/favorites', {
                          [type === 'movie'
                            ? 'favoriteMovies'
                            : 'favoriteShows']: entries
                            .filter((entry) => entry.id !== id)
                            .map((entry) => entry.id),
                        }),
                      false,
                      {
                        success: 'profileFavoriteRemoved',
                        failure: 'profileFavoriteRemoveFailed',
                        media: item.data,
                      }
                    )
                  }
                >
                  ✕
                </button>
                <button
                  disabled={busy || index === entries.length - 1}
                  aria-label={L('Move later', 'تحريك للخلف')}
                  onClick={() => reorder(type, index, index + 1)}
                >
                  →
                </button>
              </div>
            </article>
          ))}
          {Array.from({ length: 4 - entries.length }, (_, index) => (
            <button
              key={`empty-${index}`}
              className="profile-poster profile-empty"
              onClick={() => {
                open('favorites', type)
              }}
              aria-label={L('Add favorite', 'إضافة مفضل')}
            >
              <span className="text-3xl">＋</span>
              <span>{L('A place for a favorite', 'مكان لعمل مفضل')}</span>
            </button>
          ))}
        </div>
      </section>
    )
  })

  if (isPending)
    return (
      <div role="status" className="profile-loading">
        {L('Loading your profile…', 'جارٍ تحميل ملفك…')}
      </div>
    )
  if (isError)
    return (
      <section className="profile-loading">
        <h1>
          {L('Your profile is temporarily unavailable', 'ملفك غير متاح مؤقتاً')}
        </h1>
        <button className="profile-button" onClick={() => refetch()}>
          {L('Try again', 'حاول مجدداً')}
        </button>
      </section>
    )
  const name = user
    ? [user.firstName, user.lastName].filter(Boolean).join(' ') ||
      user.username ||
      user.name
    : L('Guest', 'زائر')
  const titles = {
    info: L('Edit profile', 'تعديل الملف'),
    status: L('What’s on your mind?', 'بماذا تفكر؟'),
    avatar: L('Your profile picture', 'صورتك الشخصية'),
    favorites: L('Your favorites', 'أعمالك المفضلة'),
    banner: L('Set the scene', 'اختر خلفيتك'),
    guest: L('Make Scout yours', 'اجعل Scout يعبر عنك'),
  }
  const labels = {
    imageLimit: L(
      'JPEG, PNG or WebP · Up to 4 MB · At least 128 × 128 · Maximum 25 MP',
      'JPEG أو PNG أو WebP · حتى 4 ميغابايت · 128 × 128 على الأقل · حتى 25 ميغابكسل'
    ),
    chooseImage: L(
      'Choose an image or drop it here',
      'اختر صورة أو اسحبها هنا'
    ),
    preview: L('Crop preview', 'معاينة القص'),
    zoom: L('Zoom', 'تكبير'),
    horizontal: L('Horizontal position', 'الموضع الأفقي'),
    vertical: L('Vertical position', 'الموضع العمودي'),
    uploading: L('Uploading', 'جارٍ الرفع'),
    savePicture: L('Save picture', 'حفظ الصورة'),
    removePicture: L('Remove picture', 'حذف الصورة'),
  }
  return (
    <article
      className="scout-profile"
      data-accent={user?.preferences?.accentColor || 'gold'}
    >
      <div
        className="profile-banner"
        style={
          user?.banner?.artwork === 'scout-black-hole'
            ? {
                backgroundImage: 'url("/covers/scout-black-hole.webp")',
                backgroundPosition: 'center',
                backgroundSize: 'contain',
                backgroundRepeat: 'no-repeat',
                backgroundColor: '#050505',
              }
            : user?.banner?.backdropPath
              ? {
                  backgroundImage: `linear-gradient(0deg, var(--background), transparent 90%), url("${image(user.banner.backdropPath, 'w1280')}")`,
                  backgroundPosition: `center ${user.banner.position ?? 50}%`,
                }
              : undefined
        }
      >
        <span className="profile-eyebrow">
          SCOUT / {L('YOUR CINEMA CORNER', 'مساحتك السينمائية')}
        </span>
        <button
          className="profile-banner-button"
          onClick={() => open('banner')}
        >
          {L('Change backdrop', 'تغيير الخلفية')} ↗
        </button>
      </div>
      <header className="profile-header">
        <div className="profile-identity">
          <div className="profile-avatar-wrap">
            <button className="profile-thought" onClick={() => open('status')}>
              {activeStatus
                ? `${activeStatus.emoji} ${activeStatus.text}`
                : L('＋ Add a thought', '＋ أضف فكرة')}
            </button>
            <button
              className="profile-avatar"
              onClick={() => open('avatar')}
              aria-label={L('Edit profile picture', 'تعديل الصورة الشخصية')}
            >
              {user?.avatar?.url ? (
                <img src={avatarUrl(user.avatar.url)} alt="" />
              ) : (
                <span>{name.slice(0, 1).toUpperCase()}</span>
              )}
            </button>
          </div>
          <div className="profile-name">
            <h1>{name}</h1>
            <p className="text-muted">
              @{user?.username || user?.name || 'guest'}
            </p>
            <BadgePill badge={user?.badge} />
            {user?.createdAt && (
              <p className="text-muted text-xs mt-2">
                {L('Member since ', 'عضو منذ ')}
                {new Date(user.createdAt).toLocaleDateString(language, {
                  month: 'long',
                  year: 'numeric',
                })}
              </p>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="profile-button" onClick={() => open('info')}>
            {L('Edit profile', 'تعديل الملف')}
          </button>
          <button
            className="profile-icon"
            aria-label={L('Preferences', 'التفضيلات')}
            onClick={() => setParams({ tab: 'preferences' })}
          >
            ⚙
          </button>
        </div>
      </header>
      {user && (
        <div className="flex flex-wrap gap-3 my-5">
          <ShareButton
            username={user.username || user._id}
            profileName={user.firstName || user.username}
          />
          <button
            className="profile-button"
            disabled={busy}
            onClick={() => run(() => signOut())}
          >
            {L('Sign out', 'تسجيل الخروج')} ↪
          </button>
        </div>
      )}
      <LibraryImport />
      <p className="profile-bio">
        {user?.bio ||
          L(
            'Your taste. Your stories. Your next great watch.',
            'ذوقك. حكاياتك. وعملك الرائع القادم.'
          )}
      </p>
      {activeStatus?.mediaId && (
        <Link
          className="profile-text-button"
          to={`/${activeStatus.mediaType}/${activeStatus.mediaId}`}
        >
          {activeTitle
            ? `${activeStatus.text} ${activeTitle}`
            : L('See what I’m watching', 'شاهد العمل الذي أشاهده')}{' '}
          ↗
        </Link>
      )}
      {!user && (
        <div className="profile-guest-banner">
          <p>
            {L(
              'A little more you. Create a free account to save your profile, featured favorites and preferences across devices.',
              'أضف لمستك. أنشئ حساباً مجانياً لحفظ ملفك وأعمالك المفضلة وتفضيلاتك عبر الأجهزة.'
            )}
          </p>
          <Link to="/signup" className="profile-primary">
            {L('Create free account', 'إنشاء حساب مجاني')}
          </Link>
        </div>
      )}
      {user && (
        <div className="profile-stats" aria-busy={stats.isPending}>
          {[
            ['favorites', L('Favorites', 'المفضلة')],
            ['watchlist', L('Watchlist', 'قائمة المشاهدة')],
            ['rated', L('Titles rated', 'أعمال قيّمتها')],
          ].map(([key, label]) => (
            <div key={key}>
              <strong>{stats.data?.[key] ?? '—'}</strong>
              <span>{label}</span>
            </div>
          ))}
          {stats.isError && (
            <button onClick={() => stats.refetch()}>
              {L('Retry statistics', 'إعادة تحميل الإحصاءات')}
            </button>
          )}
        </div>
      )}
      <nav
        className="profile-tabs"
        aria-label={L('Profile sections', 'أقسام الملف')}
      >
        {[
          ['overview', L('Overview', 'نظرة عامة')],
          ['favorites', L('Favorites', 'المفضلة')],
          ['activity', L('Activity', 'النشاط')],
          ['badges', L('Badges', 'الشارات')],
          ['privacy', L('Privacy', 'الخصوصية')],
          ['preferences', L('Preferences', 'التفضيلات')],
        ].map(([key, text]) => (
          <button
            key={key}
            aria-current={tab === key ? 'page' : undefined}
            onClick={() => setParams({ tab: key })}
          >
            {text}
          </button>
        ))}
      </nav>
      {message && (
        <p className="profile-feedback" role="status">
          {message}
        </p>
      )}
      {error && !dialog && (
        <p className="profile-feedback" role="alert">
          {error}
        </p>
      )}
      {user && (
        <SocialPanel id={user._id} ar={i18n.language.startsWith('ar')} />
      )}
      {tab === 'privacy' && user && (
        <PrivacyTab user={user} ar={i18n.language.startsWith('ar')} />
      )}
      {tab === 'badges' && user && <BadgeCollection user={user} />}
      {['admin', 'owner'].includes(user?.role) && (
        <Link className="profile-button my-4 inline-block" to="/admin">
          {L('Administration', 'الإدارة')}
        </Link>
      )}
      {(tab === 'overview' || tab === 'favorites') && favoriteRows}
      {user && (tab === 'overview' || tab === 'favorites') && (
        <>
          <ProfileCollection ownerId={user._id} kind="favorites" preview />
          <ProfileCollection ownerId={user._id} kind="watchlist" preview />
        </>
      )}
      {(tab === 'overview' || tab === 'activity') && (
        <section className="profile-section">
          <div className="profile-section-heading">
            <h2>{L('Recent activity', 'النشاط الأخير')}</h2>
            {user && (
              <label className="profile-activity-privacy">
                <span>{L('Privacy', 'الخصوصية')}</span>
                <select
                  value={activityPrivacy}
                  disabled={busy}
                  aria-label={L('Activity privacy', 'خصوصية النشاط')}
                  onChange={(e) => changeActivityPrivacy(e.target.value)}
                >
                  <option value="public">{L('Public', 'عام')}</option>
                  <option value="followers">
                    {L('Accepted followers', 'المتابعون المقبولون')}
                  </option>
                  {activityPrivacy === 'friends' && (
                    <option value="friends">
                      {L('Legacy Friends — private', 'الأصدقاء سابقاً — خاص')}
                    </option>
                  )}
                  <option value="only_me">{L('Only me', 'أنا فقط')}</option>
                </select>
              </label>
            )}
          </div>
          {user && activityPrivacy === 'friends' && (
            <p className="text-muted text-xs">
              {L(
                'Your legacy Friends setting stays private. Choose Followers in Privacy to share with accepted followers.',
                'يبقى إعداد الأصدقاء القديم خاصاً. اختر المتابعين في الخصوصية للمشاركة مع المتابعين المقبولين.'
              )}
            </p>
          )}
          {stats.isError ? (
            <button className="profile-button" onClick={() => stats.refetch()}>
              {L('Retry activity', 'إعادة تحميل النشاط')}
            </button>
          ) : activity.length ? (
            <>
              {nonRatedActivity.length > 0 && (
                <div className="profile-activity">
                  {nonRatedActivity.map((item) => (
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
                        {activityLabel(item)}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
              {ratedActivity.length > 0 && (
                <div className="profile-subsection">
                  <h3>{L('Rated movies', 'الأفلام المقيمة')}</h3>
                  <div className="profile-activity">
                    {ratedActivity.map((item) => (
                      <Link
                        key={`rated:${item.mediaType}:${item.mediaId}`}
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
                          {activityLabel(item)}
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="profile-quiet">
              <span>✧</span>
              <p>
                {L('Your story is just getting started.', 'حكايتك بدأت للتو.')}
              </p>
              <p className="text-sm text-muted">
                {L(
                  'Your ratings, favorites and watchlist additions will appear here.',
                  'ستظهر هنا تقييماتك ومفضلتك وإضافاتك إلى قائمة المشاهدة.'
                )}
              </p>
              <Link to="/" className="profile-text-button">
                {L('Find your next watch', 'اكتشف عملك القادم')} ↗
              </Link>
            </div>
          )}
        </section>
      )}
      {tab === 'preferences' && (
        <section className="profile-section profile-stack">
          <h2>{L('Make yourself at home', 'اضبطها على ذوقك')}</h2>
          {!user ? (
            <div className="profile-stack max-w-md">
              <p className="text-muted text-sm">
                {L(
                  'Your appearance and language choices are saved on this device. Create a free account to sync them across devices.',
                  'تُحفظ اختيارات المظهر واللغة على هذا الجهاز. أنشئ حساباً مجانياً لمزامنتها عبر الأجهزة.'
                )}
              </p>
              <PreferencesControls />
              <button className="profile-primary" onClick={() => open('guest')}>
                {L(
                  'Save preferences with a free account',
                  'احفظ تفضيلاتك بحساب مجاني'
                )}
              </button>
            </div>
          ) : (
            <>
              <PreferencesControls className="max-w-md" />
              <div className="profile-settings-grid">
                {[
                  [
                    'accentColor',
                    L('Profile accent', 'لون الملف'),
                    [
                      ['gold', L('Gold', 'ذهبي')],
                      ['sage', L('Sage', 'أخضر')],
                      ['rose', L('Rose', 'وردي')],
                      ['blue', L('Blue', 'أزرق')],
                    ],
                  ],
                ].map(([key, label, options]) => (
                  <label key={key} className="profile-field">
                    {label}
                    <select
                      value={user.preferences?.[key] || 'gold'}
                      disabled={busy}
                      onChange={(e) =>
                        run(
                          () =>
                            save('/me/preferences', { [key]: e.target.value }),
                          false
                        )
                      }
                    >
                      {options.map(([value, text]) => (
                        <option key={value} value={value}>
                          {text}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              <label className="flex gap-3 items-center">
                <input
                  type="checkbox"
                  checked={!!user.preferences?.reducedMotion}
                  disabled={busy}
                  onChange={(e) =>
                    run(
                      () =>
                        save('/me/preferences', {
                          reducedMotion: e.target.checked,
                        }),
                      false
                    )
                  }
                />
                {L('Reduce motion', 'تقليل الحركة')}
              </label>
              <div className="profile-settings-grid">
                {[
                  [
                    'activityPrivacy',
                    L('Activity privacy', 'خصوصية النشاط'),
                    activityPrivacy,
                    changeActivityPrivacy,
                  ],
                  [
                    'favoritesPrivacy',
                    L('Favorites privacy', 'خصوصية المفضلة'),
                    favoritesPrivacy,
                    changeFavoritesPrivacy,
                  ],
                  [
                    'watchlistPrivacy',
                    L('Watchlist privacy', 'خصوصية قائمة المشاهدة'),
                    watchlistPrivacy,
                    changeWatchlistPrivacy,
                  ],
                ].map(([key, label, value, change]) => (
                  <label key={key} className="profile-field">
                    {label}
                    <select
                      value={value}
                      disabled={busy}
                      onChange={(e) => change(e.target.value)}
                    >
                      <option value="public">{L('Public', 'عام')}</option>
                      <option value="followers">
                        {L('Accepted followers', 'المتابعون المقبولون')}
                      </option>
                      {value === 'friends' && (
                        <option value="friends">
                          {L(
                            'Legacy Friends — private',
                            'الأصدقاء سابقاً — خاص'
                          )}
                        </option>
                      )}
                      <option value="only_me">{L('Only me', 'أنا فقط')}</option>
                    </select>
                  </label>
                ))}
              </div>
              <h3 className="text-lg mt-4">
                {L('Your genres', 'أنواعك المفضلة')}
              </h3>
              <p className="text-muted text-sm">
                {L(
                  'Choose genres to explore from your profile.',
                  'اختر أنواعاً لاستكشافها من ملفك.'
                )}
              </p>
              <div className="profile-chips">
                {genres.data?.genres?.map((genre) => (
                  <button
                    disabled={busy}
                    aria-pressed={
                      user.favoriteGenres?.includes(genre.id) || false
                    }
                    key={genre.id}
                    onClick={() =>
                      run(
                        () =>
                          save('/updateMe', {
                            favoriteGenres: user.favoriteGenres?.includes(
                              genre.id
                            )
                              ? user.favoriteGenres.filter(
                                  (id) => id !== genre.id
                                )
                              : [...(user.favoriteGenres || []), genre.id],
                          }),
                        false
                      )
                    }
                  >
                    {genre.name}
                  </button>
                ))}
              </div>
              <h3 className="text-lg mt-4">
                {L('Private account information', 'معلومات الحساب الخاصة')}
              </h3>
              <p className="text-muted text-sm">
                {L(
                  'Only you can access this profile. Email and date of birth are private.',
                  'أنت وحدك تستطيع الوصول لهذا الملف. بريدك وتاريخ ميلادك خاصان.'
                )}
              </p>
              <p dir="ltr">{user.email}</p>
              <p>
                {user.dateOfBirth?.slice(0, 10) ||
                  L('Date of birth not provided', 'لم يتم إدخال تاريخ الميلاد')}
              </p>
              <div className="flex flex-wrap gap-3">
                <button className="profile-button" onClick={() => open('info')}>
                  {L('Edit personal information', 'تعديل المعلومات الشخصية')}
                </button>
                <Link className="profile-button" to="/forgot-password">
                  {L(
                    'Reset password securely by email',
                    'إعادة تعيين كلمة المرور عبر البريد'
                  )}
                </Link>
                <button
                  className="profile-button"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await signOut()
                    })
                  }
                >
                  {L('Sign out', 'تسجيل الخروج')}
                </button>
              </div>
            </>
          )}
        </section>
      )}
      {tab === 'overview' && <LibraryImport variant="section" />}
      {tab === 'overview' && !!user?.favoriteGenres?.length && (
        <section className="profile-section">
          <h2>
            {ar
              ? `${user.firstName || user.username} وأنواعه المفضلة`
              : `${user.firstName || user.username}’s favorite genres`}
          </h2>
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
      {dialog && (
        <ProfileDialog
          title={
            dialog === 'favorites'
              ? favoriteKind === 'tv'
                ? L('Favorite shows', 'المسلسلات المفضلة')
                : L('Favorite films', 'الأفلام المفضلة')
              : titles[dialog]
          }
          dirty={dirty}
          discardLabel={L(
            'Discard your unsaved changes?',
            'تجاهل التغييرات غير المحفوظة؟'
          )}
          onClose={close}
        >
          {error && (
            <p role="alert" className="profile-feedback">
              {error}
            </p>
          )}
          {dialog === 'guest' && (
            <div className="profile-stack">
              <p>
                {L(
                  'A profile that feels like you. Free to join, no subscription required.',
                  'ملف يعبر عنك. الانضمام مجاني، بدون اشتراك.'
                )}
              </p>
              <ul className="list-disc ps-5 space-y-3">
                {[
                  L('Your own name and profile picture', 'اسمك وصورتك الشخصية'),
                  L(
                    'Expressive statuses with an emoji',
                    'حالات معبرة مع رمز تعبيري'
                  ),
                  L(
                    'Four favorite films and four favorite series',
                    'أربعة أفلام وأربعة مسلسلات مفضلة'
                  ),
                  L(
                    'Profile and preferences saved across devices',
                    'ملف وتفضيلات محفوظة عبر الأجهزة'
                  ),
                ].map((text) => (
                  <li key={text}>{text}</li>
                ))}
              </ul>
              <Link to="/signup" className="profile-primary">
                {L('Create free account', 'إنشاء حساب مجاني')}
              </Link>
              <Link to="/login" className="profile-button">
                {L('Log in', 'تسجيل الدخول')}
              </Link>
            </div>
          )}
          {dialog === 'info' && (
            <form
              className="profile-stack"
              onSubmit={(e) => {
                e.preventDefault()
                run(() =>
                  save('/updateMe', {
                    ...form,
                    ...(form.dateOfBirth ? {} : { dateOfBirth: undefined }),
                  })
                )
              }}
            >
              {field('firstName', L('First name', 'الاسم الأول'), {
                required: true,
                maxLength: 40,
                autoComplete: 'given-name',
              })}
              {field('lastName', L('Last name', 'اسم العائلة'), {
                maxLength: 40,
                autoComplete: 'family-name',
              })}
              {field('username', L('Username', 'اسم المستخدم'), {
                required: true,
                minLength: 3,
                maxLength: 30,
                pattern: '[a-z0-9_]{3,30}',
                dir: 'ltr',
                autoComplete: 'username',
              })}
              {availability.data && (
                <p role="status" className="text-sm">
                  {availability.data.data.available
                    ? L('Username available', 'اسم المستخدم متاح')
                    : L('Choose another username', 'اختر اسم مستخدم آخر')}
                </p>
              )}
              {field(
                'dateOfBirth',
                L('Date of birth · private', 'تاريخ الميلاد · خاص'),
                {
                  type: 'date',
                  max: new Date().toISOString().slice(0, 10),
                  min: `${new Date().getFullYear() - 120}-01-01`,
                }
              )}
              <label className="profile-field">
                {L('Bio', 'نبذة عنك')}
                <textarea
                  rows="3"
                  maxLength="160"
                  value={form.bio}
                  onChange={(e) => {
                    setForm({ ...form, bio: e.target.value })
                    setDirty(true)
                  }}
                />
                <small className="text-muted">
                  {form.bio?.length || 0}/160
                </small>
              </label>
              <button
                className="profile-primary"
                disabled={busy || availability.data?.data.available === false}
              >
                {L('Save changes', 'حفظ التغييرات')}
              </button>
              <button
                type="button"
                className="profile-button"
                onClick={() => {
                  if (
                    !dirty ||
                    window.confirm(
                      L('Discard your unsaved changes?', 'تجاهل التغييرات؟')
                    )
                  )
                    close()
                }}
              >
                {L('Cancel', 'إلغاء')}
              </button>
            </form>
          )}
          {dialog === 'avatar' && (
            <AvatarEditor
              user={user}
              onDirty={() => setDirty(true)}
              label={(key) => labels[key]}
              run={(task) => run(task)}
              busy={busy}
              saved={async (result) =>
                result
                  ? acceptSession(result)
                  : save('/me/avatar', undefined, 'DELETE')
              }
            />
          )}
          {dialog === 'favorites' && titlePicker}
          {dialog === 'banner' && (
            <button
              className="profile-button"
              disabled={busy}
              onClick={() =>
                run(() => save('/me/banner', { artwork: 'scout-black-hole' }))
              }
            >
              {L('Use Scout black-hole artwork', 'استخدم خلفية Scout')}
            </button>
          )}
          {dialog === 'banner' && (
            <div className="profile-stack">
              {titlePicker}
              {previewBanner && (
                <>
                  <div
                    className="profile-banner-preview"
                    style={{
                      backgroundImage: `url("${image(previewBanner.backdropPath, 'w780')}")`,
                      backgroundPosition: `center ${bannerPosition}%`,
                    }}
                  />
                  <label>
                    {L('Position', 'الموضع')}
                    <input
                      type="range"
                      min="0"
                      max="100"
                      className="w-full"
                      value={bannerPosition}
                      onChange={(e) => {
                        setBannerPosition(Number(e.target.value))
                        setDirty(true)
                      }}
                    />
                  </label>
                  <button
                    className="profile-primary"
                    disabled={busy}
                    onClick={() =>
                      run(() =>
                        save('/me/banner', {
                          ...previewBanner,
                          position: bannerPosition,
                        })
                      )
                    }
                  >
                    {L('Save backdrop', 'حفظ الخلفية')}
                  </button>
                </>
              )}
              {user?.banner?.backdropPath && (
                <button
                  className="profile-button"
                  disabled={busy}
                  onClick={() =>
                    run(() => save('/me/banner', undefined, 'DELETE'))
                  }
                >
                  {L('Reset backdrop', 'إعادة تعيين الخلفية')}
                </button>
              )}
            </div>
          )}
          {dialog === 'status' && (
            <form
              className="profile-stack"
              onSubmit={(e) => {
                e.preventDefault()
                const expiresAt =
                  status.duration === 'never'
                    ? null
                    : status.duration === 'custom'
                      ? new Date(customDate).toISOString()
                      : new Date(
                          Date.now() + Number(status.duration) * 3600000
                        ).toISOString()
                run(() =>
                  save('/me/status', {
                    text: status.text,
                    emoji: status.emoji,
                    expiresAt,
                    ...(attached
                      ? {
                          mediaId: attached.id,
                          mediaType: attached.media_type,
                          mediaTitle:
                            attached.title ||
                            attachedDetails.data?.title ||
                            attachedDetails.data?.name ||
                            '',
                        }
                      : {}),
                  })
                )
              }}
            >
              <p className="profile-status-preview">
                {status.emoji}{' '}
                {status.text || L('Your thought goes here…', 'فكرتك هنا…')}
              </p>
              <div className="profile-chips">
                {presets.map(([emoji, en, arabic]) => (
                  <button
                    type="button"
                    key={emoji}
                    onClick={() => {
                      setStatus({ ...status, emoji, text: L(en, arabic) })
                      setDirty(true)
                    }}
                  >
                    {emoji} {L(en, arabic)}
                  </button>
                ))}
              </div>
              <label className="profile-field">
                {L('Emoji', 'رمز تعبيري')}
                <input
                  required
                  maxLength="16"
                  value={status.emoji}
                  onChange={(e) => {
                    setStatus({ ...status, emoji: e.target.value })
                    setDirty(true)
                  }}
                />
              </label>
              <div
                className="profile-emoji-grid"
                aria-label={L('Choose emoji', 'اختر رمزاً')}
              >
                {[
                  '🍿',
                  '🎬',
                  '👀',
                  '🧠',
                  '📺',
                  '🔍',
                  '😭',
                  '🤯',
                  '💤',
                  '🔁',
                  '🚫',
                  '🎭',
                  '⭐',
                  '📚',
                  '❤️',
                  '✨',
                  '☕',
                  '🌙',
                ].map((emoji) => (
                  <button
                    key={emoji}
                    aria-label={emoji}
                    type="button"
                    onClick={() => {
                      setStatus({ ...status, emoji })
                      setDirty(true)
                    }}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
              <label className="profile-field">
                {L('Your status', 'حالتك')}
                <input
                  required
                  maxLength="60"
                  value={status.text}
                  onChange={(e) => {
                    setStatus({ ...status, text: e.target.value })
                    setDirty(true)
                  }}
                />
                <small>{status.text.length}/60</small>
              </label>
              <label className="profile-field">
                {L('Clear after', 'مسح بعد')}
                <select
                  value={status.duration}
                  onChange={(e) => {
                    setStatus({ ...status, duration: e.target.value })
                    setDirty(true)
                  }}
                >
                  {[1, 3, 6, 12, 24, 72, 168].map((hours) => (
                    <option key={hours} value={hours}>
                      {hours < 24
                        ? L(`${hours} hours`, `${hours} ساعات`)
                        : L(`${hours / 24} days`, `${hours / 24} أيام`)}
                    </option>
                  ))}
                  <option value="custom">
                    {L('Custom date and time', 'تاريخ ووقت مخصص')}
                  </option>
                  <option value="never">{L('Never', 'أبداً')}</option>
                </select>
              </label>
              {status.duration === 'custom' && (
                <label className="profile-field">
                  {L('Expiration', 'موعد الانتهاء')}
                  <input
                    required
                    type="datetime-local"
                    value={customDate}
                    min={new Date(
                      now - new Date(now).getTimezoneOffset() * 60000
                    )
                      .toISOString()
                      .slice(0, 16)}
                    onChange={(e) => {
                      setCustomDate(e.target.value)
                      setDirty(true)
                    }}
                  />
                </label>
              )}
              <details open>
                <summary>{L('Attach a title', 'إرفاق عمل')}</summary>
                {titlePicker}
              </details>
              {attached && (
                <p className="profile-attached-title">
                  {attached.title ||
                    attachedDetails.data?.title ||
                    attachedDetails.data?.name ||
                    L('Loading title…', 'جارٍ تحميل العمل…')}{' '}
                  <button
                    type="button"
                    className="community-remove"
                    onClick={() => {
                      setAttached(null)
                      setDirty(true)
                    }}
                  >
                    {L('Remove', 'إزالة')}
                  </button>
                </p>
              )}
              <button className="profile-primary" disabled={busy}>
                {L('Save status', 'حفظ الحالة')}
              </button>
              {user.status?.text && (
                <button
                  type="button"
                  disabled={busy}
                  className="profile-button"
                  onClick={() =>
                    run(() => save('/me/status', undefined, 'DELETE'))
                  }
                >
                  {L('Clear status', 'مسح الحالة')}
                </button>
              )}
            </form>
          )}
        </ProfileDialog>
      )}
    </article>
  )
}
