import { getMediaType } from '../../utils/mediaIdentity.js'
import { memo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  FALLBACK_POSTER,
  getImageUrl,
  TMDB_IMAGE_SIZES,
  BADGE_CONFIGS,
  formatDate,
} from '../../utils/constants.js'
import RatingBadge from '../ui/RatingBadge.jsx'
import FavoriteBadge from '../ui/FavoriteBadge.jsx'
import ShareButton from '../ui/ShareButton'
import Watchlist from '../ui/Watchlist.jsx'

function MediaCard({ media, onClick, badgeVariant = 'trending' }) {
  const { t } = useTranslation()

  if (!media) return null
  const title =
    media.title ||
    media.name ||
    media.original_title ||
    media.original_name ||
    t('media.untitled')
  const releaseYear = formatDate(media)
  const badgeConfig = badgeVariant ? BADGE_CONFIGS[badgeVariant] : null
  const mediaType = getMediaType(media)

  const handleClick = (event) => {
    if (
      !onClick ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      event.shiftKey
    )
      return
    event.preventDefault()
    onClick(media, event)
  }
  const responsivePoster = media.poster_path?.startsWith('/')
    ? ['w185', 'w342', 'w500']
        .map(
          (size) =>
            getImageUrl(media.poster_path, size) + ' ' + size.slice(1) + 'w'
        )
        .join(', ')
    : undefined

  return (
    <article className="media-card relative w-full max-w-52 shrink-0 group rounded-xl bg-surface p-2.5">
      <Link
        to={`/${mediaType}/${media.id}`}
        onClick={handleClick}
        aria-label={title}
        className="flex flex-col gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <div className="media-card-canvas relative aspect-[2/3] w-full rounded-xl overflow-hidden bg-surface-muted border border-border/40 shadow-sm transition-all duration-300 group-hover:scale-103 group-hover:shadow-xl group-hover:border-primary/50">
          <img
            src={getImageUrl(media.poster_path, TMDB_IMAGE_SIZES.POSTER_CARD)}
            alt=""
            srcSet={responsivePoster}
            sizes="(max-width: 639px) 145px, (max-width: 767px) 160px, 190px"
            loading="lazy"
            decoding="async"
            onError={(e) => {
              e.currentTarget.removeAttribute('srcset')
              if (e.currentTarget.src !== FALLBACK_POSTER)
                e.currentTarget.src = FALLBACK_POSTER
            }}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 "
          />
          {/* Floating Rating Badge at top-end corner (RTL symmetrical) */}
          {media.vote_average !== undefined && (
            <div className="absolute  top-2 end-2 z-10 drop-shadow-md">
              <RatingBadge size="sm" rating={media.vote_average} />
            </div>
          )}
        </div>
        <div className="media-card-metadata text-sm font-semibold text-foreground truncate group-hover:text-primary transition-colors space-y-2 text-center ">
          {badgeConfig && (
            <span
              className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase ${badgeConfig.className}`.trim()}
            >
              {t(badgeConfig.labelKey)}
            </span>
          )}
          <h2 className="media-card-title  text-sm font-semibold text-foreground truncate group-hover:text-primary transition-colors duration-200 text-center ">
            {title}
          </h2>
          <p className="media-card-overview text-[0.6rem] text-muted truncate  line-clamp-3">
            {media.overview || t('media.noOverview')}
          </p>
          <p className="media-card-release-date flex flex-col  text-xs text-muted font-mono ">
            {t('media.release_date')}: {releaseYear}
          </p>
        </div>
      </Link>
      <div className="absolute flex flex-col gap-1.5 top-4 start-4 z-10 md:flex-row">
        <FavoriteBadge media={media} />
        <Watchlist media={media} />
        <ShareButton media={media} compact />
      </div>
    </article>
  )
}
export default memo(MediaCard)
