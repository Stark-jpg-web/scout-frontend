import { memo, useEffect, useState } from 'react'
import {
  FaRegHeart,
  FaHeart,
  FaExclamationCircle,
} from 'react-icons/fa'
import { useTranslation } from 'react-i18next'
import useLibrary from '../../hooks/useLibrary.js'

function FavoriteBadge({ media }) {
  const { t } = useTranslation()
  const { isFavorite, toggleFavorite, busy, error, status } = useLibrary(media)
  const [pop, setPop] = useState(false)
  const pending = status === 'pending'

  useEffect(() => {
    if (!pop) return undefined
    const timer = setTimeout(() => setPop(false), 320)
    return () => clearTimeout(timer)
  }, [pop])

  const stateLabel = error
    ? error.message || t('media.saveFailed', 'Couldn’t save. Please try again.')
    : isFavorite
      ? t('media.saved', 'Saved')
      : ''

  return (
    <span className="relative inline-flex">
      <button
        type="button"
        disabled={busy}
        data-state={status}
        aria-busy={pending || undefined}
        title={error?.message || stateLabel || undefined}
        onClick={(e) => {
          e.stopPropagation()
          if (media) {
            setPop(true)
            toggleFavorite()
          }
        }}
        aria-label={
          isFavorite
            ? t('media.removeFromFavorites', 'Remove from favorites')
            : t('media.addToFavorites', 'Add to favorites')
        }
        className={`p-1.5 rounded-full bg-surface/80 backdrop-blur-sm border border-border/50 text-foreground hover:scale-115 hover:drop-shadow-[0_0_8px_rgba(215,168,71,0.7)] transition-transform duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary touch-manipulation ${
          pop ? 'scale-125' : ''
        } ${error ? 'ring-2 ring-red-500/70' : ''}`}
      >
        {error ? (
          <FaExclamationCircle
            className="text-xs sm:text-sm text-red-500"
            aria-hidden="true"
          />
        ) : isFavorite ? (
          <FaHeart
            className={`text-xs sm:text-sm text-accent drop-shadow-[0_0_6px_rgba(177,62,80,0.6)] transition-transform duration-200 ${pop ? 'scale-110' : ''}`}
            aria-hidden="true"
          />
        ) : (
          <FaRegHeart
            className="text-xs sm:text-sm text-foreground/80 hover:text-primary transition-colors"
            aria-hidden="true"
          />
        )}
      </button>
      <span role="status" aria-live="polite" className="sr-only">
        {stateLabel}
      </span>
    </span>
  )
}

export default memo(FavoriteBadge)
