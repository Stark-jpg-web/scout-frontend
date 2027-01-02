import { memo, useEffect, useState } from 'react'
import { BsBookmarkPlus, BsBookmarkPlusFill } from 'react-icons/bs'
import { FaExclamationCircle } from 'react-icons/fa'
import { useTranslation } from 'react-i18next'
import useLibrary from '../../hooks/useLibrary.js'

function Watchlist({ media }) {
  const { t } = useTranslation()
  const { isWatchlisted, toggleWatchlist, busy, error, status } =
    useLibrary(media)
  const [pop, setPop] = useState(false)
  const pending = status === 'pending'

  useEffect(() => {
    if (!pop) return undefined
    const timer = setTimeout(() => setPop(false), 320)
    return () => clearTimeout(timer)
  }, [pop])

  const stateLabel = error
    ? error.message || t('media.saveFailed', 'Couldn’t save. Please try again.')
    : isWatchlisted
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
            toggleWatchlist()
          }
        }}
        aria-label={
          isWatchlisted
            ? t('media.removeFromWatchlist', 'Remove from watchlist')
            : t('media.addToWatchlist', 'Add to watchlist')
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
        ) : isWatchlisted ? (
          <BsBookmarkPlusFill
            className={`text-xs sm:text-sm text-primary drop-shadow-[0_0_6px_rgba(215,168,71,0.6)] transition-transform duration-200 ${pop ? 'scale-110' : ''}`}
            aria-hidden="true"
          />
        ) : (
          <BsBookmarkPlus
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

export default memo(Watchlist)
