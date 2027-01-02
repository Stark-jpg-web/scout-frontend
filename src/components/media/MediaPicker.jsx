import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useDebounce } from '../../hooks/useDebounce'
import { useSearchMedia } from '../../hooks/useMovies'
import { getImageUrl } from '../../utils/constants'
export default function MediaPicker({
  onSelect,
  backdrop = false,
  disabled = false,
}) {
  const { i18n } = useTranslation()
  const ar = i18n.language.startsWith('ar')
  const [type, setType] = useState('movie')
  const [text, setText] = useState('')
  const query = useSearchMedia(useDebounce(text, 350), type)
  return (
    <div className="profile-stack">
      <div className="scout-list-actions">
        <input
          className="profile-input"
          aria-label={ar ? 'ابحث عن عمل' : 'Search titles'}
          placeholder={ar ? 'ابحث عن عمل…' : 'Search titles…'}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <select
          aria-label={ar ? 'النوع' : 'Type'}
          value={type}
          onChange={(e) => setType(e.target.value)}
        >
          <option value="movie">{ar ? 'أفلام' : 'Movies'}</option>
          <option value="tv">{ar ? 'مسلسلات' : 'TV shows'}</option>
        </select>
      </div>
      {text.trim() && query.isFetching && (
        <p role="status">{ar ? 'جارٍ البحث…' : 'Searching…'}</p>
      )}
      {query.isError && (
        <button className="profile-button" onClick={() => query.refetch()}>
          {ar ? 'إعادة المحاولة' : 'Retry'}
        </button>
      )}
      <div className="scout-picker">
        {(query.data?.results || [])
          .filter((m) => !backdrop || m.backdrop_path)
          .map((m) => (
            <button
              disabled={disabled || query.isPlaceholderData}
              type="button"
              key={m.id}
              onClick={() => onSelect({ ...m, mediaType: type })}
            >
              <img
                src={getImageUrl(
                  backdrop ? m.backdrop_path : m.poster_path,
                  'w185'
                )}
                alt=""
                loading="lazy"
              />
              <span>
                {m.title || m.name}{' '}
                <small className="text-muted">
                  {(m.release_date || m.first_air_date || '').slice(0, 4)}
                </small>
              </span>
            </button>
          ))}
      </div>
    </div>
  )
}
