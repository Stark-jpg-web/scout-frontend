import { useTranslation } from 'react-i18next'
import { FaFilm, FaTv } from 'react-icons/fa'
import useStore from '../../store/useStore'

function MediaTypeSwitcher({ className = '', size = 'normal', value, onChange }) {
  const { t } = useTranslation()
  const storedType = useStore((state) => state.mediaType)
  const setMediaType = useStore((state) => state.setMediaType)
  const mediaType = value || storedType

  const isSmall = size === 'sm'
  const choose = (next) => {
    if (next === mediaType) return
    setMediaType(next)
    onChange?.(next)
  }

  return (
    <div
      role="group"
      aria-label={t('media.typeLabel', 'Media type')}
      className={`inline-flex items-center p-1 rounded-2xl bg-surface/80 border border-border/70 backdrop-blur-md shadow-sm ${className}`}
    >
      {/* Movies Button */}
      <button
        type="button"
        onClick={() => choose('movie')}
        aria-pressed={mediaType === 'movie'}
        className={`inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all duration-200 cursor-pointer ${
          isSmall ? 'px-3 py-1 text-xs' : 'px-4 py-2 text-sm'
        } ${
          mediaType === 'movie'
            ? 'bg-primary text-primary-foreground font-semibold shadow-sm scale-[1.02]'
            : 'text-muted hover:text-foreground hover:bg-surface-elevated/50'
        }`}
      >
        <FaFilm className={isSmall ? 'text-xs' : 'text-sm'} />
        <span>{t('media.movies')}</span>
      </button>

      {/* TV Shows Button */}
      <button
        type="button"
        onClick={() => choose('tv')}
        aria-pressed={mediaType === 'tv'}
        className={`inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all duration-200 cursor-pointer ${
          isSmall ? 'px-3 py-1 text-xs' : 'px-4 py-2 text-sm'
        } ${
          mediaType === 'tv'
            ? 'bg-primary text-primary-foreground font-semibold shadow-sm scale-[1.02]'
            : 'text-muted hover:text-foreground hover:bg-surface-elevated/50'
        }`}
      >
        <FaTv className={isSmall ? 'text-xs' : 'text-sm'} />
        <span>{t('media.shows')}</span>
      </button>
    </div>
  )
}

export default MediaTypeSwitcher
