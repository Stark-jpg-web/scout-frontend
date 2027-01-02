import { beforeEach, expect, it, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import ListCommunity from './ListCommunity'
import { scoutRequest } from '../../services/scoutApi'

vi.mock('../../services/scoutApi', () => ({
  scoutRequest: vi.fn(async () => ({
    data: {
      comments: [
        {
          _id: 'comment-1',
          content: 'Great collection',
          createdAt: '2027-01-02T00:00:00.000Z',
          user: { _id: 'member-2', firstName: 'Alex', username: 'alex' },
        },
      ],
      page: 1,
      hasMore: false,
      ratingAverage: 8.5,
      ratingCount: 2,
      myRating: null,
      canInteract: true,
    },
  })),
}))

beforeEach(() => vi.clearAllMocks())

function mount(user, ownerId = 'creator') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ListCommunity
          id="list-1"
          ownerId={ownerId}
          user={user}
          L={(english) => english}
          ar={false}
        />
      </MemoryRouter>
    </QueryClientProvider>
  )
}

it('offers ratings and comments to another signed-in member', async () => {
  mount({ _id: 'member-1' })
  expect(await screen.findByText('Great collection')).toBeVisible()
  expect(screen.getByLabelText('Rate this list from 1 to 10')).toBeVisible()
  expect(screen.getByLabelText('Leave a comment')).toBeVisible()
  expect(screen.getByText(/8\.5\/10/)).toBeVisible()
})

it('does not offer rating or comment controls to the list creator', async () => {
  scoutRequest.mockResolvedValueOnce({
    data: {
      comments: [
        {
          _id: 'comment-1',
          content: 'Great collection',
          createdAt: '2027-01-02T00:00:00.000Z',
          user: { _id: 'member-2', firstName: 'Alex', username: 'alex' },
        },
      ],
      page: 1,
      hasMore: false,
      ratingAverage: 8.5,
      ratingCount: 2,
      myRating: null,
      canInteract: false,
    },
  })
  mount({ _id: 'creator' }, 'creator')
  expect(await screen.findByText('Great collection')).toBeVisible()
  expect(screen.queryByLabelText('Rate this list from 1 to 10')).toBeNull()
  expect(screen.queryByLabelText('Leave a comment')).toBeNull()
  expect(
    screen.getByText(
      'You created this list. You can reply to reviews and comments.'
    )
  ).toBeVisible()
})

it('uses the confirmed rating response immediately', async () => {
  scoutRequest.mockImplementation(async (url, options) => {
    if (options?.method === 'PUT')
      return { data: { ratingAverage: 9, ratingCount: 3, myRating: 10 } }
    if (url.includes('/community')) {
      if (scoutRequest.mock.calls.some(([, o]) => o?.method === 'PUT'))
        return new Promise(() => {})
      return {
        data: {
          comments: [],
          ratingAverage: 8.5,
          ratingCount: 2,
          myRating: null,
          page: 1,
        },
      }
    }
    return { data: {} }
  })
  mount({ _id: 'member-1' })
  fireEvent.click(
    await screen.findByRole('button', { name: 'Rate 10 out of 10' })
  )
  await waitFor(() =>
    expect(screen.getByText(/9\.0\/10 · 3 ratings/)).toBeVisible()
  )
  expect(
    screen.getByRole('button', { name: 'Rate 10 out of 10' })
  ).toHaveAttribute('aria-pressed', 'true')
})
