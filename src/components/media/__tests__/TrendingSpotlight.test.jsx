import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import {
  render as testingRender,
  screen,
  fireEvent,
  act,
} from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import TrendingSpotlight from '../TrendingSpotlight.jsx'
import useStore from '../../../store/useStore.js'

function render(element) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  })
  client.setQueryData(['account', 'session'], null)
  return testingRender(element, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  })
}

// Simple mock for i18next
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key, defaultValue) => defaultValue || key,
  }),
}))

const sampleItems = [
  {
    id: 102,
    title: 'Dune: Part Two',
    overview: 'Paul Atreides unites with Chani and the Fremen.',
    vote_average: 8.5,
    release_date: '2024-03-01',
    backdrop_path: '/backdrop102.jpg',
  },
  {
    id: 103,
    title: 'Oppenheimer',
    overview: 'The story of J. Robert Oppenheimer.',
    vote_average: 8.9,
    release_date: '2023-07-21',
    backdrop_path: '/backdrop103.jpg',
  },
]

describe('TrendingSpotlight Component', () => {
  beforeEach(() => {
    useStore.setState({
      favorites: {},
      watchlist: {},
      ratings: {},
    })
  })

  it('renders loading skeleton when isLoading is true', () => {
    const { container } = render(
      <BrowserRouter>
        <TrendingSpotlight items={[]} isLoading={true} />
      </BrowserRouter>
    )
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument()
  })

  it('renders null when items array is empty and not loading', () => {
    const { container } = render(
      <BrowserRouter>
        <TrendingSpotlight items={[]} isLoading={false} />
      </BrowserRouter>
    )
    expect(container.firstChild).toBeNull()
  })

  it('renders spotlight with correct rank starting from #1', () => {
    render(
      <BrowserRouter>
        <TrendingSpotlight items={sampleItems} isLoading={false} />
      </BrowserRouter>
    )

    // Check title of first passed item (which is #1 overall trending)
    expect(
      screen.getByRole('heading', { name: 'Dune: Part Two' })
    ).toBeInTheDocument()
    // Rank label starting from #1
    expect(screen.getByText('#1 media.trending')).toBeInTheDocument()
    // Check overview
    expect(
      screen.getByText('Paul Atreides unites with Chani and the Fremen.')
    ).toBeInTheDocument()
  })

  it('invokes onCardClick when clicking View Details button', () => {
    const handleCardClick = vi.fn()
    render(
      <BrowserRouter>
        <TrendingSpotlight
          items={sampleItems}
          isLoading={false}
          onCardClick={handleCardClick}
        />
      </BrowserRouter>
    )

    const viewDetailsButtons = screen.getAllByText('media.viewDetails')
    fireEvent.click(viewDetailsButtons[0])
    expect(handleCardClick).toHaveBeenCalledWith(sampleItems[0])
  })

  it('observes the loaded hero and freezes autoplay when it leaves the viewport', () => {
    vi.useFakeTimers()
    let notify
    class Observer {
      constructor(callback) {
        notify = callback
      }
      observe() {}
      disconnect() {}
    }
    vi.stubGlobal('IntersectionObserver', Observer)
    const hero = (items, isLoading) => (
      <BrowserRouter>
        <TrendingSpotlight items={items} isLoading={isLoading} />
      </BrowserRouter>
    )
    try {
      const { rerender } = render(hero([], true))
      expect(notify).toBeUndefined()
      rerender(hero(sampleItems, false))
      act(() => notify([{ isIntersecting: true }]))
      act(() => vi.advanceTimersByTime(5500))
      expect(
        screen.getByRole('heading', { name: 'Oppenheimer' })
      ).toBeInTheDocument()
      act(() => notify([{ isIntersecting: false }]))
      act(() => vi.advanceTimersByTime(12000))
      expect(
        screen.getByRole('heading', { name: 'Oppenheimer' })
      ).toBeInTheDocument()
    } finally {
      vi.unstubAllGlobals()
      vi.useRealTimers()
    }
  })
})
