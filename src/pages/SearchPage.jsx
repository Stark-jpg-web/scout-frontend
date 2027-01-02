import { useEffect } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import useStore from '../store/useStore.js'
import { useSearchMedia } from '../hooks/useMovies.js'
import { useDebounce } from '../hooks/useDebounce.js'
import { scoutRequest } from '../services/scoutApi.js'
import { avatarUrl } from '../services/profileApi.js'
import { CURATED_GENRES } from '../utils/constants.js'
import MediaGrid from '../components/media/MediaGrid.jsx'
import MediaTypeSwitcher from '../components/ui/MediaTypeSwitcher.jsx'
import BadgePill from '../components/account/BadgePill.jsx'
import { FaSearch, FaTimes } from 'react-icons/fa'

function SearchPage() {
  const { t } = useTranslation()
  const [searchParams, setSearchParams] = useSearchParams()
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  const initialQuery = searchParams.get('q') || ''
  const typeParam = searchParams.get('type')
  const urlType =
    typeParam === 'movie' || typeParam === 'tv' || typeParam === 'users'
      ? typeParam
      : null
  const storedType = useStore((state) => state.mediaType)
  const setStoredType = useStore((state) => state.setMediaType)
  const mediaType = urlType || storedType
  const searchingUsers = mediaType === 'users'

  useEffect(() => {
    if ((urlType === 'movie' || urlType === 'tv') && urlType !== storedType) {
      setStoredType(urlType)
    }
  }, [urlType, storedType, setStoredType])

  useEffect(() => {
    if (urlType) return
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.set('type', storedType)
        return next
      },
      { replace: true }
    )
  }, [urlType, storedType, setSearchParams])

  const setInputQuery = (value) => {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.delete('page')
        if (value) next.set('q', value)
        else next.delete('q')
        return next
      },
      { replace: true }
    )
  }
  const debouncedQuery = useDebounce(initialQuery, 400)
  const hasSearched = debouncedQuery.trim().length > 0

  // Execute TMDB search when searching movies/tv
  const mediaQuery = useSearchMedia(
    searchingUsers ? '' : debouncedQuery,
    searchingUsers ? storedType : mediaType,
    page
  )

  // Execute Scout user search when searching users
  const usersQuery = useQuery({
    queryKey: ['scout-user-search', debouncedQuery],
    queryFn: ({ signal }) =>
      scoutRequest(`/social/search?q=${encodeURIComponent(debouncedQuery)}`, {
        signal,
      }).then((r) => r.data),
    enabled: searchingUsers && hasSearched,
    staleTime: 30000,
  })

  const results = mediaQuery.data?.results || []
  const userResults = usersQuery.data?.users || []
  const totalResults = searchingUsers
    ? usersQuery.data?.total || 0
    : mediaQuery.data?.total_results || 0
  const hasData = Boolean(searchingUsers ? usersQuery.data : mediaQuery.data)
  const isLoading = searchingUsers ? usersQuery.isPending : mediaQuery.isLoading
  const isFetching = searchingUsers
    ? usersQuery.isFetching
    : mediaQuery.isFetching
  const isError = searchingUsers ? usersQuery.isError : mediaQuery.isError
  const refetch = searchingUsers ? usersQuery.refetch : mediaQuery.refetch
  const otherType = mediaType === 'movie' ? 'tv' : 'movie'

  const chooseType = (nextType) => {
    if (nextType !== 'users') setStoredType(nextType)
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.set('type', nextType)
        next.delete('page')
        return next
      },
      { replace: true }
    )
  }

  const handleClear = () => {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.delete('q')
        return next
      },
      { replace: true }
    )
  }

  return (
    <div className="space-y-8">
      {/* Search Header & Input Bar */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground flex items-center gap-2">
              {t('navigation.search')}{' '}
              <FaSearch className="text-primary text-2xl " />
            </h1>
            <p className="text-sm text-muted">
              {hasSearched
                ? searchingUsers
                  ? t('search.usersFound', {
                      count: totalResults.toLocaleString(),
                    })
                  : t('search.resultsFound', {
                      count: totalResults.toLocaleString(),
                    })
                : searchingUsers
                  ? t('search.usersStart')
                  : t('search.startSearching')}
            </p>
          </div>

          {/* Media Type Switcher Tabs (+ Scout users) */}
          <div>
            <MediaTypeSwitcher
              value={mediaType}
              onChange={chooseType}
              includeUsers
            />
          </div>
        </div>

        {/* Input Container */}
        <div className="relative">
          <span className="absolute inset-y-0 start-0 flex items-center ps-4 pointer-events-none text-muted">
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
          </span>

          <input
            type="search"
            value={initialQuery}
            onChange={(e) => setInputQuery(e.target.value)}
            placeholder={
              searchingUsers
                ? t('search.usersPlaceholder', 'Search by name or @username…')
                : t('search.placeholder')
            }
            aria-label={t('navigation.search')}
            className="w-full h-14 ps-12 pe-12 rounded-2xl bg-surface/80 border border-border/60 text-foreground placeholder:text-muted/60 text-base sm:text-lg focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary transition-all shadow-inner"
            autoFocus
          />

          {initialQuery && (
            <button
              type="button"
              onClick={handleClear}
              className="absolute inset-y-0 end-0 flex items-center pe-4 text-muted hover:text-foreground transition-colors"
              aria-label={t('search.clear', 'Clear search')}
            >
              <span className="p-1 rounded-full hover:bg-surface-muted">
                <FaTimes aria-hidden="true" />
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Results View */}
      {hasSearched ? (
        <div aria-busy={isFetching || undefined}>
          {isError ? (
            <div role="alert" className="profile-stack">
              <p>
                {searchingUsers
                  ? t('search.usersUnavailable')
                  : t('general.feedUnavailable')}
              </p>
              <button
                type="button"
                className="profile-button"
                onClick={() => refetch()}
              >
                {t('account.retry')}
              </button>
            </div>
          ) : searchingUsers ? (
            isLoading ? (
              <p role="status" className="text-sm text-muted">
                {t('search.searchingUsers')}
              </p>
            ) : userResults.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {userResults.map((u) => {
                  const displayName = u.firstName || u.username
                  const avatar = avatarUrl(u.avatar?.url)
                  return (
                    <Link
                      key={u._id}
                      to={`/u/${encodeURIComponent(u.username)}`}
                      className="flex items-center gap-4 rounded-2xl border border-border/70 bg-surface p-4 transition hover:border-primary"
                    >
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full border border-border bg-surface-elevated grid place-items-center text-lg font-bold text-primary">
                        {avatar ? (
                          <img
                            src={avatar}
                            alt=""
                            className="h-full w-full object-cover"
                            loading="lazy"
                          />
                        ) : (
                          displayName.slice(0, 1).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="truncate font-semibold text-foreground">
                          {displayName}
                        </p>
                        <p className="truncate text-sm text-muted" dir="ltr">
                          @{u.username}
                        </p>
                        <BadgePill badge={u.badge} />
                      </div>
                    </Link>
                  )
                })}
              </div>
            ) : (
              <div className="py-16 text-center space-y-3 rounded-2xl bg-surface/30 border border-border/40">
                <span className="text-4xl block" aria-hidden="true">
                  👤
                </span>
                <h3 className="text-xl font-bold text-foreground">
                  {t('search.noResults', { query: debouncedQuery })}
                </h3>
                <p className="text-sm text-muted max-w-md mx-auto">
                  {t('search.usersNoResultsHint')}
                </p>
              </div>
            )
          ) : (isLoading || isFetching) && !hasData ? (
            <MediaGrid isLoading={true} skeletonCount={12} />
          ) : results.length > 0 ? (
            <>
              {isFetching && (
                <p role="status" className="sr-only">
                  {t('search.updating', 'Updating results…')}
                </p>
              )}
              <div
                className={
                  mediaQuery.isPlaceholderData ? 'opacity-60' : undefined
                }
              >
                <MediaGrid items={results} badgeVariant="" />
                {(page > 1 || mediaQuery.data?.total_pages > page) && (
                  <div className="scout-list-actions mt-4">
                    <button
                      className="profile-button"
                      disabled={page === 1}
                      onClick={() =>
                        setSearchParams((p) => {
                          const n = new URLSearchParams(p)
                          n.set('page', String(page - 1))
                          return n
                        })
                      }
                    >
                      {t('general.previous')}
                    </button>
                    <span>{page}</span>
                    <button
                      className="profile-button"
                      disabled={page >= mediaQuery.data?.total_pages}
                      onClick={() =>
                        setSearchParams((p) => {
                          const n = new URLSearchParams(p)
                          n.set('page', String(page + 1))
                          return n
                        })
                      }
                    >
                      {t('general.next')}
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            /* No Results Empty State */
            <div className="py-16 text-center space-y-3 rounded-2xl bg-surface/30 border border-border/40">
              <span className="text-4xl block" aria-hidden="true">
                🔍
              </span>
              <h3 className="text-xl font-bold text-foreground">
                {t('search.noResults', { query: debouncedQuery })}
              </h3>
              <p className="text-sm text-muted max-w-md mx-auto">
                {t('search.noResultsHint')}
              </p>
              <button
                type="button"
                className="profile-button"
                onClick={() => chooseType(otherType)}
              >
                {t('search.tryOtherType', {
                  type:
                    otherType === 'tv' ? t('media.shows') : t('media.movies'),
                  defaultValue: 'Search {{type}} instead',
                })}
              </button>
            </div>
          )}
        </div>
      ) : searchingUsers ? (
        <div className="py-12 text-center rounded-2xl bg-surface/30 border border-border/40 text-sm text-muted">
          {t('search.usersIdle')}
        </div>
      ) : (
        /* Empty Search Prompt & Curated Genre Quick Tags */
        <div className="space-y-6 pt-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">
            {t('search.exploreGenres')}
          </h2>

          <div className="flex flex-wrap gap-2.5">
            {CURATED_GENRES.map((genre) => (
              <Link
                key={genre.key}
                to={`/discover/${genre.key}`}
                className="px-4 py-2 text-sm font-medium rounded-xl bg-surface border border-border/50 text-foreground hover:border-primary hover:text-primary transition-colors shadow-sm"
              >
                {t(genre.labelKey)}
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default SearchPage
