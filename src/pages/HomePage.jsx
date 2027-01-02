import { useTranslation } from 'react-i18next'
import {
  useTrending,
  useTopRated,
  usePopular,
  useNewReleases,
  useByGenre,
} from '../hooks/useMovies.js'
import useNearViewport from '../hooks/useNearViewport.js'
import { CURATED_GENRES } from '../utils/constants.js'
import useStore from '../store/useStore.js'
import PreferredGenres from '../components/media/PreferredGenres'
import MediaCarousel from '../components/media/MediaCarousel.jsx'
import TrendingSpotlight from '../components/media/TrendingSpotlight.jsx'
import MediaTypeSwitcher from '../components/ui/MediaTypeSwitcher.jsx'

const discoveryRows = [
  {
    key: 'popular',
    label: 'media.popular',
    badge: 'popular',
    useFeed: usePopular,
  },
  {
    key: 'top-rated',
    label: 'media.top_rated',
    badge: 'top_rated',
    useFeed: useTopRated,
  },
  {
    key: 'new-releases',
    label: 'media.new_releases',
    badge: 'new_releases',
    useFeed: useNewReleases,
  },
]

function DeferredRow({ children, label }) {
  const [ref, near] = useNearViewport({ once: true, rootMargin: '350px 0px' })
  return (
    <div ref={ref} className="min-h-[20rem] sm:min-h-[25rem] md:min-h-[29rem]">
      {near
        ? children
        : label && <h2 className="text-lg font-bold">{label}</h2>}
    </div>
  )
}

function RowError({ retry }) {
  const { t } = useTranslation()
  return (
    <div role="status" className="flex items-center gap-3">
      <span>{t('general.feedUnavailable')}</span>
      <button type="button" className="profile-button" onClick={retry}>
        {t('account.retry')}
      </button>
    </div>
  )
}

function FeedRow({ useFeed, mediaType, title, route, badgeVariant, genreId }) {
  const query = useFeed(mediaType, genreId)
  return (
    <>
      <MediaCarousel
        title={title}
        items={query.data?.results || []}
        isLoading={query.isPending}
        seeAllLink={route}
        badgeVariant={badgeVariant}
      />
      {query.isError && <RowError retry={() => query.refetch()} />}
    </>
  )
}

export default function HomePage() {
  const { t } = useTranslation()
  const mediaType = useStore((state) => state.mediaType)
  const trending = useTrending(mediaType)
  const items = trending.data?.results || []

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-4xl font-bold tracking-tight text-foreground">
            {t('app.name')}
          </h1>
          <p className="text-base text-muted">{t('app.tagline')}</p>
        </div>
        <MediaTypeSwitcher />
      </header>

      {trending.isError && <RowError retry={() => trending.refetch()} />}
      <TrendingSpotlight
        key={mediaType}
        items={items.slice(0, 10)}
        isLoading={trending.isPending}
      />
      <MediaCarousel
        title={t('media.trending') + ' ' + t('general.now')}
        items={items}
        isLoading={trending.isPending}
        seeAllLink="/discover/trending"
        badgeVariant="trending"
      />
      <PreferredGenres />

      {discoveryRows.map(({ key, label, badge, useFeed }) => (
        <DeferredRow key={key} label={t(label)}>
          <FeedRow
            useFeed={useFeed}
            title={t(label)}
            route={'/discover/' + key}
            badgeVariant={badge}
            mediaType={mediaType}
          />
        </DeferredRow>
      ))}

      <div id="genres" className="space-y-6 scroll-mt-6">
        {CURATED_GENRES.map((genre) => (
          <DeferredRow key={genre.key} label={t(genre.labelKey)}>
            <FeedRow
              useFeed={useByGenre}
              title={t(genre.labelKey)}
              route={'/discover/' + genre.key}
              badgeVariant={genre.badgeVariant}
              genreId={mediaType === 'tv' ? genre.tvId : genre.movieId}
              mediaType={mediaType}
            />
          </DeferredRow>
        ))}
      </div>
    </div>
  )
}
