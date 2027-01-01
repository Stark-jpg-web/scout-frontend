import { it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import userEvent from '@testing-library/user-event'
import CommunityDiscussion from './CommunityDiscussion'
vi.mock('../../hooks/useSession', () => ({
  useSession: () => ({ data: null }),
}))
vi.mock('../../hooks/useLibrary', () => ({
  default: () => ({ rating: 0, setRating: vi.fn(), removeRating: vi.fn() }),
}))
vi.mock('../../services/scoutApi', () => ({
  scoutRequest: vi.fn(async () => ({
    data: {
      comments: [
        {
          _id: 'comment1',
          content: 'A thoughtful review',
          createdAt: '2027-01-01',
          user: { _id: 'writer', username: 'reader', firstName: 'Alex' },
        },
      ],
      page: 1,
      hasMore: false,
    },
  })),
}))
beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn()
})
it('shows identity together and shares a stable comment link', async () => {
  const user = userEvent.setup()
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter>
        <CommunityDiscussion
          media={{ id: 313369, media_type: 'movie', title: 'La La Land' }}
        />
      </MemoryRouter>
    </QueryClientProvider>
  )
  const text = await screen.findByText('A thoughtful review')
  const comment = text.closest('article')
  expect(within(comment).getByText('@reader')).toBeVisible()
  expect(within(comment).getByText('Alex')).toBeVisible()
  expect(within(comment).getByRole('button', { name: 'Report' })).toBeVisible()
  await user.click(within(comment).getByRole('button', { name: 'Share' }))
  const copied = await navigator.clipboard.readText()
  expect(copied).toContain('/movie/313369?comment=comment1')
})

it('covers a blocked author rating until the viewer opens it', async () => {
  const { scoutRequest } = await import('../../services/scoutApi')
  scoutRequest.mockResolvedValueOnce({
    data: {
      comments: [
        {
          _id: 'blocked1',
          blocked: true,
          content: 'Hidden review',
          rating: 8,
          user: {
            _id: 'blockeduser',
            username: 'blockedreader',
            firstName: 'Reader',
          },
        },
      ],
      page: 1,
      hasMore: false,
    },
  })
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter>
        <CommunityDiscussion
          media={{ id: 1, media_type: 'movie', title: 'Film' }}
        />
      </MemoryRouter>
    </QueryClientProvider>
  )
  const summary = await screen.findByText(/Blocked user.*blockedreader/)
  expect(screen.getByText('Hidden review')).not.toBeVisible()
  await userEvent.click(summary)
  expect(screen.getByText('Hidden review')).toBeVisible()
  expect(screen.getByText('★ 8/10')).toBeVisible()
})
