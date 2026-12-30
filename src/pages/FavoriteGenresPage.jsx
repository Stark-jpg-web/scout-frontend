import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useInfiniteQuery } from '@tanstack/react-query'
import { FaSpinner } from 'react-icons/fa'
import { useSession } from '../hooks/useSession'
import useStore from '../store/useStore.js'
import { useCurrentLanguage } from '../utils/constants.js'
import { fetchPreferredGenrePage } from '../utils/preferredGenres'
import MediaGrid from '../components/media/MediaGrid.jsx'
import MediaCardSkeleton from '../components/media/MediaCardSkeleton.jsx'
import MediaTypeSwitcher from '../components/ui/MediaTypeSwitcher.jsx'

function FavoriteGenresPage() {
  const { t, i18n } = useTranslation()
  const ar = i18n.language.startsWith('ar')
  const { data: user, isPending: sessionPending } = useSession()
  const mediaType = useStore((state) => state.mediaType)
  const language = useCurrentLanguage()
  const ids = [...(user?.favoriteGenres || [])].sort((a, b) => a - b)

  const query = useInfiniteQuery({
    queryKey: ['preferred-genres-all', ids, language, mediaType],
    queryFn: ({ pageParam = 1 }) =>
      fetchPreferredGenrePage(ids, language, pageParam, 80, mediaType),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.totalPages && lastPage.page < 20
        ? lastPage.page + 1
        : undefined,
    enabled: ids.length > 0,
    staleTime: 300000,
  })

  const allItems = Array.from(
    new Map(
      query.data?.pages
        .flatMap((page) => page.results || [])
        .map((item) => [`${item.media_type}:${item.id}`, item])
    ).values()
  )

  const observerRef = useRef(null)
  const { fetchNextPage, hasNextPage, isFetchingNextPage } = query
  useEffect(() => {
    if (!observerRef.current || !hasNextPage || isFetchingNextPage) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) fetchNextPage()
      },
      { rootMargin: '400px' }
    )
    observer.observe(observerRef.current)
    return () => observer.disconnect()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage])

  const title = ar ? 'من أنواعك المفضلة' : 'From your favorite genres'
  const subtitle =
    mediaType === 'tv'
      ? ar
        ? 'مسلسلات مختارة من أنواعك المفضلة.'
        : 'Shows picked from your favorite genres.'
      : ar
        ? 'أفلام مختارة من أنواعك المفضلة.'
        : 'Movies picked from your favorite genres.'

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-primary transition-colors"
        >
          <span className="rtl:rotate-180">←</span>
          <span>{t('general.backToDiscover')}</span>
        </Link>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-border/40">
        <div className="space-y-1">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
            {title}
          </h1>
          <p className="text-sm text-muted">{subtitle}</p>
        </div>
        <MediaTypeSwitcher />
      </div>

      {!sessionPending && !ids.length ? (
        <div className="community-panel">
          <p className="text-sm text-muted">
            {ar
              ? 'اختر أنواعك المفضلة من إعدادات الملف الشخصي أولاً.'
              : 'Choose your favorite genres in profile preferences first.'}
          </p>
          <Link to="/profile?tab=preferences" className="profile-primary">
            {ar ? 'اختيار الأنواع المفضلة' : 'Choose favorite genres'}
          </Link>
        </div>
      ) : (
        <>
          <MediaGrid
            items={allItems}
            isLoading={query.isPending || sessionPending}
            skeletonCount={18}
            badgeVariant=""
          />
          {query.isFetchingNextPage && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-6 pt-4">
              {Array.from({ length: 18 }).map((_, index) => (
                <MediaCardSkeleton key={index} />
              ))}
            </div>
          )}
          {query.hasNextPage && (
            <div ref={observerRef} className="flex justify-center py-6">
              <button
                type="button"
                onClick={() => query.fetchNextPage()}
                disabled={query.isFetchingNextPage}
                className="min-w-[200px] px-6 py-2.5 rounded-xl bg-surface border border-border/60 hover:border-primary/50 text-foreground font-semibold text-sm transition-all duration-200 cursor-pointer flex items-center justify-center gap-2"
              >
                {query.isFetchingNextPage ? (
                  <>
                    <FaSpinner className="animate-spin text-primary" />
                    <span>{t('general.loadingMore')}</span>
                  </>
                ) : (
                  <span>{t('general.loadMore')}</span>
                )}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default FavoriteGenresPage
