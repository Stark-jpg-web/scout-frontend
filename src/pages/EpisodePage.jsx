import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useMediaDetailsShow, useTvSeason } from '../hooks/useMovies'
import CommunityDiscussion from '../components/library/CommunityDiscussion'
import { getImageUrl, TMDB_IMAGE_SIZES } from '../utils/constants'
import { useSeasonRatings } from '../hooks/useEpisodeRatings'
import ShareButton from '../components/ui/ShareButton'

export default function EpisodePage() {
  const { id, season, episode } = useParams()
  const { i18n } = useTranslation()
  const ar = i18n.language.startsWith('ar')
  const L = (en, a) => (ar ? a : en)
  const show = useMediaDetailsShow(id)
  const episodes = useTvSeason(id, Number(season))
  const ratings = useSeasonRatings(id, Number(season))
  const item = episodes.data?.episodes?.find(
    (row) => row.episode_number === Number(episode)
  )
  if (show.isPending || episodes.isPending)
    return (
      <main aria-busy="true" className="mx-auto max-w-4xl p-4 space-y-4">
        <div className="bg-surface-muted rounded-xl h-64 animate-pulse" />
        <div className="bg-surface-muted rounded h-8 w-2/3 animate-pulse" />
        <span role="status">{L('Loading episode…', 'جارٍ تحميل الحلقة…')}</span>
      </main>
    )
  if (!item || show.isError || episodes.isError)
    return (
      <main className="p-6">
        <p role="alert">{L('Episode unavailable.', 'الحلقة غير متاحة.')}</p>
        <Link to={`/tv/${id}`} className="profile-button">
          {L('Back to show', 'العودة للمسلسل')}
        </Link>
      </main>
    )
  const showTitle = show.data?.name || show.data?.title || ''
  const label = `S${String(season).padStart(2, '0')}E${String(episode).padStart(2, '0')}`
  const media = {
    ...item,
    title: `${showTitle} · ${label} · ${item.name}`,
    media_type: 'episode',
    showId: Number(id),
    seasonNumber: Number(season),
    episodeNumber: Number(episode),
  }
  const score = ratings.data?.find((r) => r.episodeId === item.id)
  return (
    <main className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6">
      <nav className="flex flex-wrap gap-3">
        <Link
          className="profile-button"
          to={`/tv/${id}?season=${season}#episodes`}
        >
          {L('Back to episodes', 'العودة للحلقات')}
        </Link>
        <Link className="profile-button" to={`/tv/${id}#reviews`}>
          {L('Whole-show discussion', 'نقاش المسلسل بالكامل')}
        </Link>
      </nav>
      <article className="rounded-2xl bg-surface border border-border overflow-hidden">
        {item.still_path && (
          <img
            className="w-full max-h-96 object-cover"
            src={getImageUrl(item.still_path, TMDB_IMAGE_SIZES.BACKDROP_SM)}
            alt=""
          />
        )}
        <div className="p-4 sm:p-6 space-y-3">
          <p className="text-muted">
            {showTitle} · <bdi>{label}</bdi>
          </p>
          <h1 className="text-2xl font-bold">{item.name}</h1>
          <p className="text-primary font-semibold">
            {ratings.isSuccess
              ? score?.count
                ? `Scout ★ ${score.average.toFixed(1)}/10 (${score.count})`
                : L('No ratings yet', 'لا تقييمات بعد')
              : 'Scout …'}
          </p>
          <p dir="auto">{item.overview}</p>
          <ShareButton media={media} />
        </div>
      </article>
      <CommunityDiscussion key={item.id} media={media} />
    </main>
  )
}
