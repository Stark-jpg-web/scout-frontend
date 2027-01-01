import { mediaKey, getMediaType } from '../utils/mediaIdentity.js'
import { create } from 'zustand'
import { devtools, persist } from 'zustand/middleware'

export const useStore = create(
  devtools(
    persist(
      (set) => ({
        // UI / App State
        theme: 'dark',
        accountPreferencesActive: false,

        toggleTheme: () =>
          set(
            (state) => ({ theme: state.theme === 'dark' ? 'light' : 'dark' }),
            false,
            'toggleTheme'
          ),

        // Media Type State
        mediaType: 'movie',
        setMediaType: (mediaType) =>
          set(
            { mediaType: mediaType === 'tv' ? 'tv' : 'movie' },
            false,
            'setMediaType'
          ),
        toggleMediaType: () =>
          set(
            (state) => ({
              mediaType: state.mediaType === 'movie' ? 'tv' : 'movie',
            }),
            false,
            'toggleMediaType'
          ),

        // Search & Filter State
        searchQuery: '',
        setSearchQuery: (query) =>
          set({ searchQuery: query }, false, 'setSearchQuery'),

        selectedFilter: 'all',
        setSelectedFilter: (filter) =>
          set({ selectedFilter: filter }, false, 'setSelectedFilter'),

        // Favorites Normalized Dictionary: { [key]: mediaSnapshot }
        favorites: {},
        toggleFavorite: (media) =>
          set(
            (state) => {
              if (!media?.id) return state
              const key = mediaKey(media)
              const next = { ...state.favorites }
              if (next[key]) {
                delete next[key]
              } else {
                next[key] = {
                  id: media.id,
                  title:
                    media.title ||
                    media.name ||
                    media.original_title ||
                    media.original_name ||
                    '',
                  poster_path: media.poster_path || '',
                  vote_average: media.vote_average ?? null,
                  release_date:
                    media.release_date || media.first_air_date || '',
                  media_type: getMediaType(media),
                  addedAt: Date.now(),
                  genre_ids: media.genre_ids || [],
                }
              }
              return { favorites: next }
            },
            false,
            'toggleFavorite'
          ),

        // Watchlist Normalized Dictionary: { [key]: mediaSnapshot }
        watchlist: {},
        toggleWatchlist: (media) =>
          set(
            (state) => {
              if (!media?.id) return state
              const key = mediaKey(media)
              const next = { ...state.watchlist }
              if (next[key]) {
                delete next[key]
              } else {
                next[key] = {
                  id: media.id,
                  title:
                    media.title ||
                    media.name ||
                    media.original_title ||
                    media.original_name ||
                    '',
                  poster_path: media.poster_path || '',
                  vote_average: media.vote_average ?? null,
                  release_date:
                    media.release_date || media.first_air_date || '',
                  media_type: getMediaType(media),
                  addedAt: Date.now(),
                  genre_ids:
                    media.genre_ids || media.genres?.map((g) => g.id) || [],
                }
              }
              return { watchlist: next }
            },
            false,
            'toggleWatchlist'
          ),
        comments: {},
        setComments: (media, comment, score) => {
          set(
            (state) => {
              if (!media?.id) {
                return state
              }
              const key = mediaKey(media)
              const trimmedComment =
                typeof comment === 'string' ? comment.trim() : ''
              const currentScore =
                typeof score === 'number' && score > 0
                  ? score
                  : (state.ratings?.[key]?.score ?? 0)
              const normalizedScore =
                currentScore > 0
                  ? Math.max(1, Math.min(10, Math.round(currentScore)))
                  : 0

              // Cannot post a review/comment without selecting stars
              if (normalizedScore <= 0) {
                return state
              }

              const next = { ...state.comments }
              next[key] = {
                id: media.id,
                comment: trimmedComment,
                score: normalizedScore,
                title:
                  media.title ||
                  media.name ||
                  media.original_title ||
                  media.original_name ||
                  '',
                poster_path: media.poster_path || '',
                vote_average: media.vote_average ?? null,
                release_date: media.release_date || media.first_air_date || '',
                media_type: getMediaType(media),
                genre_ids:
                  media.genre_ids || media.genres?.map((g) => g.id) || [],
                commentedAt: Date.now(),
                isCommented: true,
              }

              // Also keep rating in sync if score was provided
              let nextRatings = state.ratings
              if (normalizedScore > 0) {
                nextRatings = {
                  ...state.ratings,
                  [key]: {
                    id: media.id,
                    score: normalizedScore,
                    title: next[key].title,
                    poster_path: next[key].poster_path,
                    vote_average: next[key].vote_average,
                    release_date: next[key].release_date,
                    media_type: next[key].media_type,
                    genre_ids: next[key].genre_ids,
                    ratedAt: Date.now(),
                    isRated: true,
                  },
                }
              }

              return { comments: next, ratings: nextRatings }
            },
            false,
            'setComments'
          )
        },
        removeComment: (media) =>
          set(
            (state) => {
              const key = mediaKey(media)
              if (!key || !state.comments[key]) return state
              const next = { ...state.comments }
              delete next[key]
              return { comments: next }
            },
            false,
            'removeComment'
          ),
        // Ratings Normalized Dictionary: { [key]: { score, ratedAt, ...mediaSnapshot } }
        ratings: {},
        setRating: (media, score) => {
          set(
            (state) => {
              if (!media?.id || typeof score !== 'number') return state
              const key = mediaKey(media)
              const normalizedScore = Math.max(
                1,
                Math.min(10, Math.round(score))
              )
              const next = { ...state.ratings }
              next[key] = {
                id: media.id,
                score: normalizedScore,
                title:
                  media.title ||
                  media.name ||
                  media.original_title ||
                  media.original_name ||
                  '',
                poster_path: media.poster_path || '',
                vote_average: media.vote_average ?? null,
                release_date: media.release_date || media.first_air_date || '',
                media_type: getMediaType(media),
                genre_ids:
                  media.genre_ids || media.genres?.map((g) => g.id) || [],
                ratedAt: Date.now(),
                isRated: true,
              }
              let nextComments = state.comments
              if (state.comments[key]) {
                nextComments = {
                  ...state.comments,
                  [key]: {
                    ...state.comments[key],
                    score: normalizedScore,
                  },
                }
              }
              return { ratings: next, comments: nextComments }
            },
            false,
            'setRating'
          )
        },
        removeRating: (media) =>
          set(
            (state) => {
              const key = mediaKey(media)
              if (!key || !state.ratings[key]) return state
              const next = { ...state.ratings }
              delete next[key]
              return { ratings: next }
            },
            false,
            'removeRating'
          ),

        // Active / Selected items
        selectedItem: null,
        setSelectedItem: (item) =>
          set({ selectedItem: item }, false, 'setSelectedItem'),
        clearSelectedItem: () =>
          set({ selectedItem: null }, false, 'clearSelectedItem'),

        // Reset all store state
        resetStore: () =>
          set(
            {
              searchQuery: '',
              selectedFilter: 'all',
              selectedItem: null,
            },
            false,
            'resetStore'
          ),
      }),
      {
        name: 'frame-finder-storage', // name in localStorage
        version: 1,
        migrate: (state, version) => {
          if (version !== 0) return state
          const migrated = { ...state }
          for (const field of [
            'favorites',
            'watchlist',
            'ratings',
            'comments',
          ]) {
            migrated[field] = {}
            for (const item of Object.values(state[field] || {})) {
              const key = mediaKey(item)
              if (key) migrated[field][key] = item
            }
          }
          return migrated
        },
        partialize: (state) => ({
          ...(state.accountPreferencesActive ? {} : { theme: state.theme }),
          selectedFilter: state.selectedFilter,
          favorites: state.favorites,
          watchlist: state.watchlist,
          ratings: state.ratings,
          comments: state.comments,
        }),
      }
    ),
    { name: 'ScoutStore' }
  )
)

export default useStore
