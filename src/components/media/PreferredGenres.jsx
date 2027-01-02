import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useSession } from '../../hooks/useSession'
import useStore from '../../store/useStore'
import useNearViewport from '../../hooks/useNearViewport'
import { mixGenreResults, tvGenreIdsFor } from '../../utils/preferredGenres'
import { genreQuery } from '../../hooks/useMovies'
import MediaCarousel from './MediaCarousel'

export default function PreferredGenres({ onCardClick }) {
  const queryClient = useQueryClient()
  const { data: user } = useSession()
  const { i18n } = useTranslation()
  const mediaType = useStore((state) => state.mediaType)
  const ar = i18n.language.startsWith('ar')
  const ids = [...(user?.favoriteGenres || [])].sort((a, b) => a - b)
  const language = ar ? 'ar-SA' : 'en-US'
  const mappedIds = mediaType === 'tv' ? tvGenreIdsFor(ids) : ids
  const [rowRef, near] = useNearViewport({
    once: true,
    rootMargin: '350px 0px',
    enabled: Boolean(user && mappedIds.length),
  })
  const query = useQuery({
    queryKey: ['preferred-genres', mappedIds, language, mediaType],
    queryFn: async ({ signal }) => {
      const pages = []
      let failure
      for (let start = 0; start < mappedIds.length; start += 2) {
        if (signal.aborted) throw signal.reason
        const batch = await Promise.allSettled(
          mappedIds
            .slice(start, start + 2)
            .map((id) =>
              queryClient.fetchQuery(genreQuery(mediaType, id, language))
            )
        )
        for (const item of batch) {
          if (item.status === 'fulfilled')
            pages.push({ ...item.value, mediaType })
          else failure = item.reason
        }
      }
      if (failure && !pages.length) throw failure
      return mixGenreResults(pages, 12)
    },
    enabled: near && !!user && mappedIds.length > 0,
    staleTime: 300000,
  })

  if (!user || !mappedIds.length) return null

  return (
    <section
      ref={rowRef}
      className="min-h-[20rem] sm:min-h-[25rem] md:min-h-[29rem] space-y-2"
    >
      <div className="flex justify-end px-1">
        <Link
          to="/profile?tab=preferences#favorite-genres"
          className="profile-text-button text-xs sm:text-sm font-medium hover:underline underline-offset-4"
        >
          {ar ? 'ضبط أنواعك المفضلة' : 'Fine-tune your genres'} ↗
        </Link>
      </div>
      {!near ? (
        <h2 className="text-lg font-bold">
          {ar ? 'من أنواعك المفضلة' : 'From your favorite genres'}
        </h2>
      ) : query.isError ? (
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
    </section>
  )
}
