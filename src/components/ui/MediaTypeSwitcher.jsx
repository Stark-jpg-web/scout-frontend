import { useTranslation } from 'react-i18next'
import { FaFilm, FaTv, FaUsers } from 'react-icons/fa'
import useStore from '../../store/useStore'

function MediaTypeSwitcher({
  className = '',
  size = 'normal',
  value,
  onChange,
  includeUsers = false,
}) {
  const { t } = useTranslation()
  const storedType = useStore((state) => state.mediaType)
  const setMediaType = useStore((state) => state.setMediaType)
  const mediaType = value || storedType

  const isSmall = size === 'sm'
  const choose = (next) => {
    if (next === mediaType) return
    if (next !== 'users') setMediaType(next)
    onChange?.(next)
  }

  const buttonClass = (active) =>
    `inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all duration-200 cursor-pointer ${
      isSmall ? 'px-3 py-1 text-xs' : 'px-4 py-2 text-sm'
    } ${
      active
        ? 'bg-primary text-primary-foreground font-semibold shadow-sm scale-[1.02]'
        : 'text-muted hover:text-foreground hover:bg-surface-elevated/50'
    }`

  return (
    <div
      role="group"
      aria-label={t('media.typeLabel', 'Media type')}
      className={`inline-flex flex-wrap items-center p-1 rounded-2xl bg-surface/80 border border-border/70 backdrop-blur-md shadow-sm ${className}`}
    >
      {/* Movies Button */}
      <button
        type="button"
        onClick={() => choose('movie')}
        aria-pressed={mediaType === 'movie'}
        className={buttonClass(mediaType === 'movie')}
      >
        <FaFilm className={isSmall ? 'text-xs' : 'text-sm'} />
        <span>{t('media.movies')}</span>
      </button>

      {/* TV Shows Button */}
      <button
        type="button"
        onClick={() => choose('tv')}
        aria-pressed={mediaType === 'tv'}
        className={buttonClass(mediaType === 'tv')}
      >
        <FaTv className={isSmall ? 'text-xs' : 'text-sm'} />
        <span>{t('media.shows')}</span>
      </button>

      {/* Scout Users Button (search page only) */}
      {includeUsers && (
        <button
          type="button"
          onClick={() => choose('users')}
          aria-pressed={mediaType === 'users'}
          className={buttonClass(mediaType === 'users')}
        >
          <FaUsers className={isSmall ? 'text-xs' : 'text-sm'} />
          <span>{t('search.scoutUsers', 'Scout users')}</span>
        </button>
      )}
    </div>
  )
}

export default MediaTypeSwitcher
