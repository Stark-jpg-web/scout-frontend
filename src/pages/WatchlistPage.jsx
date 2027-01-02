import LoadingSkeleton from '../components/ui/LoadingSkeleton'
import AccountNotice from '../components/account/AccountNotice'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { ImLibrary } from 'react-icons/im'
import MediaGrid from '../components/media/MediaGrid.jsx'
import EmptyState from '../components/library/EmptyState.jsx'
import CollectionFilterToolbar from '../components/library/CollectionFilterToolbar.jsx'
import { useCollections } from '../hooks/useCollections'
import {
  useCollectionCards,
  collectionCardMedia,
} from '../hooks/useCollectionCards'
import { useCollectionView } from '../hooks/useCollectionView'
import { useVisibleLibraryHydration } from '../hooks/useVisibleLibraryHydration'
import LibraryImport from '../components/library/LibraryImport'
import { CURATED_GENRES } from '../utils/constants.js'
import { CiCircleList } from 'react-icons/ci'

function WatchlistPage() {
  const { t } = useTranslation()
  const {
    mediaType,
    setMediaType,
    searchQuery,
    setSearchQuery,
    sortBy,
    setSortBy,
    sortByGenre,
    setSortByGenre,
    limit,
    setLimit,
  } = useCollectionView('watchlist')

  const {
    watchlist,
    user,
    isPending: membershipPending,
    error: membershipError,
  } = useCollections()
  const cards = useCollectionCards(user, 'watchlist', {
    mediaType,
    searchQuery,
    sortBy,
    sortByGenre,
  })
  const isPending = user ? cards.isPending : membershipPending
  const error = user ? cards.error : membershipError
  const refetch = cards.refetch
  const allWatchlistItems = useMemo(
    () => Object.values(watchlist || {}),
    [watchlist]
  )

  const filteredWatchlist = useMemo(() => {
    // 1. Convert dictionary to array
    let list = [...allWatchlistItems]
    // 2. Filter by Media Type ('all' | 'movie' | 'tv')
    if (mediaType !== 'all') {
      list = list.filter((item) => item.media_type === mediaType)
    }
    // 3. Filter by Search Query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim()
      list = list.filter((item) => item.title?.toLowerCase().includes(query))
    }
    // 4. Filter by Genre (via CURATED_GENRES)
    if (sortByGenre !== 'all') {
      const genreDef = CURATED_GENRES.find((g) => g.key === sortByGenre)
      if (genreDef) {
        const genreIds = new Set(
          [genreDef.movieId, genreDef.tvId].filter(Boolean)
        )
        list = list.filter((item) => {
          const itemGenres =
            item.genre_ids || item.genres?.map((g) => g.id) || []
          return itemGenres.some((id) => genreIds.has(id))
        })
      }
    }

    // 5. Sort by criteria
    return list.sort((a, b) => {
      switch (sortBy) {
        case 'date_asc':
          return (a.addedAt || 0) - (b.addedAt || 0)
        case 'rating_desc':
          return (b.vote_average || 0) - (a.vote_average || 0)
        case 'rating_asc':
          return (a.vote_average || 0) - (b.vote_average || 0)
        case 'title_asc':
          return (a.title || '').localeCompare(b.title || '')
        case 'title_desc':
          return (b.title || '').localeCompare(a.title || '')
        case 'date_desc':
        default:
          return (b.addedAt || 0) - (a.addedAt || 0)
      }
    })
  }, [allWatchlistItems, mediaType, searchQuery, sortBy, sortByGenre])
  const visibleWatchlist = useMemo(
    () =>
      user
        ? Array.from(
            new Map(
              (cards.data?.pages || [])
                .flatMap((page) => page.library)
                .filter(
                  (item) =>
                    membershipPending ||
                    membershipError ||
                    watchlist[`${item.mediaType}:${item.mediaId}`]
                )
                .map((item) => [
                  `${item.mediaType}:${item.mediaId}`,
                  collectionCardMedia(item),
                ])
            ).values()
          )
        : filteredWatchlist.slice(0, limit),
    [
      user,
      cards.data,
      membershipPending,
      membershipError,
      watchlist,
      filteredWatchlist,
      limit,
    ]
  )
  const hydratedWatchlist = useVisibleLibraryHydration(visibleWatchlist)
  const isWatchlistEmpty = user
    ? !membershipPending &&
      !membershipError &&
      allWatchlistItems.length === 0 &&
      visibleWatchlist.length === 0
    : allWatchlistItems.length === 0
  const isFilteredEmpty =
    !isWatchlistEmpty && visibleWatchlist.length === 0 && !cards.hasNextPage

  return (
    <div className="flex flex-col gap-4">
      <div className="section-header">
        <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-foreground flex items-center gap-2">
          {t('navigation.watchlist')}{' '}
          <CiCircleList className="text-3xl text-primary" />
        </h2>
      </div>

      <AccountNotice />
      <LibraryImport />
      {error && (
        <button className="profile-button" onClick={() => refetch()}>
          {t('account.retry', 'Retry')}
        </button>
      )}

      <CollectionFilterToolbar
        mediaType={mediaType}
        onMediaTypeChange={setMediaType}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        sortBy={sortBy}
        onSortChange={setSortBy}
        sortByGenre={sortByGenre}
        onSortByGenreChange={setSortByGenre}
      />

      {isPending ? (
        <LoadingSkeleton variant="cards" />
      ) : isWatchlistEmpty ? (
        <EmptyState
          title={t('watchlist.emptyWatchlistTitle')}
          description={t('watchlist.emptyWatchlistDesc')}
          icon={<ImLibrary className="text-6xl" />}
          actionLabel={t('watchlist.exploreDiscover')}
          actionTo="/"
        />
      ) : isFilteredEmpty ? (
        <EmptyState
          title={t('watchlist.emptyFilterTitle')}
          description={t('watchlist.emptyFilterDesc')}
          icon={<ImLibrary className="text-6xl" />}
          actionLabel={t('watchlist.exploreDiscover')}
          actionTo="/"
        />
      ) : (
        <>
          <MediaGrid items={hydratedWatchlist} badgeVariant="" />
          {(user ? cards.hasNextPage : limit < filteredWatchlist.length) && (
            <button
              type="button"
              className="profile-button self-center"
              disabled={cards.isFetchingNextPage}
              onClick={() =>
                user ? cards.fetchNextPage() : setLimit((count) => count + 24)
              }
            >
              {t('general.loadMore')}
            </button>
          )}
        </>
      )}
    </div>
  )
}

export default WatchlistPage
