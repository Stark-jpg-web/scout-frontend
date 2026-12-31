import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render as testingRender, screen, fireEvent } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import RatingBadge from '../RatingBadge.jsx'
import FavoriteBadge from '../FavoriteBadge.jsx'
import Watchlist from '../Watchlist.jsx'
import MediaTypeSwitcher from '../MediaTypeSwitcher.jsx'
import useStore from '../../../store/useStore.js'

function render(element) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
  client.setQueryData(['account', 'session'], null)
  return testingRender(<QueryClientProvider client={client}>{element}</QueryClientProvider>)
}

// Helper wrapper to provide routing context
function renderWithRouter(ui) {
  return render(<BrowserRouter>{ui}</BrowserRouter>)
}

describe('UI Badges & Switchers', () => {
  beforeEach(() => {
    useStore.setState({
      theme: 'dark',
      mediaType: 'movie',
      favorites: {},
      watchlist: {},
      ratings: {},
    })
  })

  describe('RatingBadge', () => {
    it('renders formatted 1-decimal score correctly', () => {
      render(<RatingBadge rating={8.432} />)
      expect(screen.getByText('8.4')).toBeInTheDocument()
    })

    it('displays -- for undefined or null rating', () => {
      render(<RatingBadge rating={undefined} />)
      expect(screen.getByText('--')).toBeInTheDocument()
    })
  })

  describe('FavoriteBadge', () => {
    const sampleMovie = { id: 101, title: 'Inception' }

    it('prompts guests to join before saving favorites', () => {
      render(<FavoriteBadge media={sampleMovie} />)
      const btn = screen.getByRole('button')

      expect(useStore.getState().favorites['movie:101']).toBeUndefined()

      const listener = vi.fn()
      window.addEventListener('scout-require-account', listener, { once: true })
      fireEvent.click(btn)
      expect(listener).toHaveBeenCalled()
      expect(useStore.getState().favorites['movie:101']).toBeUndefined()

      fireEvent.click(btn)
      expect(useStore.getState().favorites['movie:101']).toBeUndefined()
    })
  })

  describe('Watchlist', () => {
    const sampleShow = { id: 202, name: 'Breaking Bad' }

    it('prompts guests to join before saving watchlist', () => {
      render(<Watchlist media={sampleShow} />)
      const btn = screen.getByRole('button')

      expect(useStore.getState().watchlist['tv:202']).toBeUndefined()

      const listener = vi.fn()
      window.addEventListener('scout-require-account', listener, { once: true })
      fireEvent.click(btn)
      expect(listener).toHaveBeenCalled()
      expect(useStore.getState().watchlist['tv:202']).toBeUndefined()

      fireEvent.click(btn)
      expect(useStore.getState().watchlist['tv:202']).toBeUndefined()
    })
  })

  describe('MediaTypeSwitcher', () => {
    it('renders segmented buttons and toggles mediaType in store', () => {
      renderWithRouter(<MediaTypeSwitcher />)
      const buttons = screen.getAllByRole('button')
      expect(buttons).toHaveLength(2)

      expect(useStore.getState().mediaType).toBe('movie')

      // Click TV Shows (second button)
      fireEvent.click(buttons[1])
      expect(useStore.getState().mediaType).toBe('tv')

      // Click Movies (first button)
      fireEvent.click(buttons[0])
      expect(useStore.getState().mediaType).toBe('movie')
    })
  })
})
