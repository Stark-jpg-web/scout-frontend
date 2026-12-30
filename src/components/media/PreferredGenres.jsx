import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useSession } from '../../hooks/useSession'
import useStore from '../../store/useStore'
import { fetchPreferredGenrePage } from '../../utils/preferredGenres'
import MediaCarousel from './MediaCarousel'

export default function PreferredGenres({ onCardClick }) {
  const { data: user } = useSession()
  const { i18n } = useTranslation()
  const mediaType = useStore((state) => state.mediaType)
  const ar = i18n.language.startsWith('ar')
  const ids = [...(user?.favoriteGenres || [])].sort((a, b) => a - b)
  const language = ar ? 'ar-SA' : 'en-US'
  const query = useQuery({
    queryKey: ['preferred-genres', ids, language, mediaType],
    queryFn: () =>
      fetchPreferredGenrePage(ids, language, 1, 40, mediaType).then(
        (data) => data.results
      ),
    enabled: !!user && ids.length > 0,
    staleTime: 300000,
  })

  if (!user || !ids.length) return null

  return (
    <section>
      {query.isError ? (
        <div className="community-panel">
          <p>
            {ar
              ? 'تعذر تحميل اقتراحات أنواعك.'
              : 'Your genre picks could not load.'}
          </p>
          <button className="profile-button" onClick={() => query.refetch()}>
            {ar ? 'حاول مجدداً' : 'Try again'}
          </button>
        </div>
      ) : (
        <MediaCarousel
          title={ar ? 'من أنواعك المفضلة' : 'From your favorite genres'}
          items={query.data || []}
          isLoading={query.isPending}
          seeAllLink="/discover/favorite-genres"
          badgeVariant=""
          onCardClick={onCardClick}
        />
      )}
      <Link to="/profile?tab=preferences" className="profile-text-button">
        {ar ? 'ضبط أنواعك المفضلة' : 'Fine-tune your genres'} ↗
      </Link>
    </section>
  )
}
