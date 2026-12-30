import { describe, it, expect, beforeEach } from 'vitest'
import useStore from '../useStore.js'

describe('Zustand useStore', () => {
  beforeEach(() => {
    // Reset store state before each test
    useStore.setState({
      theme: 'dark',
      mediaType: 'movie',
      searchQuery: '',
      selectedFilter: 'all',
      favorites: {},
      watchlist: {},
      ratings: {},
      comments: {},
    })
  })

  it('keeps same-ID movies and shows independent across the journal', () => {
    const movie = { id: 42, title: 'Film' }
    const tv = { id: 42, media_type: 'tv', title: 'Show' }
    const actions = useStore.getState()
    for (const item of [movie, tv]) {
      actions.toggleFavorite(item)
      actions.toggleWatchlist(item)
      actions.setComments(item, item.title, 8)
    }
    actions.setRating(movie, 3)
    expect(useStore.getState().comments['tv:42'].score).toBe(8)
    actions.toggleFavorite(movie)
    actions.toggleWatchlist(movie)
    actions.removeRating(movie)
    actions.removeComment(movie)
    for (const field of ['favorites', 'watchlist', 'ratings', 'comments']) {
      expect(Object.keys(useStore.getState()[field])).toEqual(['tv:42'])
    }
  })

  it('rehydrates numeric keys without losing settings or journal data', async () => {
    const show = { id: 42, media_type: 'tv', title: 'Show', addedAt: 123 }
    const movie = {
      id: 42,
      media_type: 'movie',
      title: 'Film',
      score: 9,
      comment: 'Great',
    }
    const state = {
      theme: 'light',
      favorites: { 42: show },
      watchlist: { 42: show },
      comments: { 42: movie },
      ratings: { 42: movie },
    }
    localStorage.setItem(
      'frame-finder-storage',
      JSON.stringify({ version: 0, state })
    )
    await useStore.persist.rehydrate()
    expect(useStore.getState()).toMatchObject({
      theme: 'light',
      favorites: { 'tv:42': show },
      watchlist: { 'tv:42': show },
      comments: { 'movie:42': movie },
      ratings: { 'movie:42': movie },
    })
    expect(Object.keys(useStore.getState().favorites)).toEqual(['tv:42'])
    expect(
      JSON.parse(localStorage.getItem('frame-finder-storage')).version
    ).toBe(1)
  })

  describe('theme & mediaType toggles', () => {
    it('toggles theme between dark and light', () => {
      expect(useStore.getState().theme).toBe('dark')
      useStore.getState().toggleTheme()
      expect(useStore.getState().theme).toBe('light')
      useStore.getState().toggleTheme()
      expect(useStore.getState().theme).toBe('dark')
    })

    it('toggles mediaType between movie and tv', () => {
      expect(useStore.getState().mediaType).toBe('movie')
      useStore.getState().toggleMediaType()
      expect(useStore.getState().mediaType).toBe('tv')
      useStore.getState().toggleMediaType()
      expect(useStore.getState().mediaType).toBe('movie')
    })
  })

  describe('favorites collection management', () => {
    const sampleMovie = {
      id: 550,
      title: 'Fight Club',
      poster_path: '/fightclub.jpg',
      vote_average: 8.4,
      release_date: '1999-10-15',
    }

    it('adds and removes a movie from favorites dictionary', () => {
      expect(useStore.getState().favorites['movie:550']).toBeUndefined()

      // 1. Add to favorites
      useStore.getState().toggleFavorite(sampleMovie)
      const fav = useStore.getState().favorites['movie:550']
      expect(fav).toBeDefined()
      expect(fav.title).toBe('Fight Club')
      expect(fav.id).toBe(550)

      // 2. Remove from favorites
      useStore.getState().toggleFavorite(sampleMovie)
      expect(useStore.getState().favorites['movie:550']).toBeUndefined()
    })
  })

  describe('watchlist collection management', () => {
    const sampleShow = {
      id: 1399,
      name: 'Game of Thrones',
      poster_path: '/got.jpg',
      vote_average: 8.4,
      first_air_date: '2011-04-17',
    }

    it('adds and removes a show from watchlist dictionary', () => {
      expect(useStore.getState().watchlist['tv:1399']).toBeUndefined()

      // 1. Add to watchlist
      useStore.getState().toggleWatchlist(sampleShow)
      const item = useStore.getState().watchlist['tv:1399']
      expect(item).toBeDefined()
      expect(item.title).toBe('Game of Thrones')

      // 2. Remove from watchlist
      useStore.getState().toggleWatchlist(sampleShow)
      expect(useStore.getState().watchlist['tv:1399']).toBeUndefined()
    })
  })

  describe('ratings and comments management', () => {
    const sampleMedia = {
      id: 157336,
      title: 'Interstellar',
      poster_path: '/interstellar.jpg',
    }

    it('sets and removes personal rating for a title', () => {
      useStore.getState().setRating(sampleMedia, 9)
      expect(useStore.getState().ratings['movie:157336']?.score).toBe(9)

      useStore.getState().removeRating(sampleMedia)
      expect(useStore.getState().ratings['movie:157336']).toBeUndefined()
    })

    it('sets and removes review comments with score synchronization', () => {
      useStore.getState().setComments(sampleMedia, 'Masterpiece of cinema!', 10)
      const commentEntry = useStore.getState().comments['movie:157336']

      expect(commentEntry).toBeDefined()
      expect(commentEntry.comment).toBe('Masterpiece of cinema!')
      expect(commentEntry.score).toBe(10)
      expect(useStore.getState().ratings['movie:157336']?.score).toBe(10)

      // Remove comment
      useStore.getState().removeComment(sampleMedia)
      expect(useStore.getState().comments['movie:157336']).toBeUndefined()
    })
  })
})
