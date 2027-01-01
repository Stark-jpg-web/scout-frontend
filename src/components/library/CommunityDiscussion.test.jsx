import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import CommunityDiscussion from './CommunityDiscussion'
import { libraryKey } from '../../hooks/useCollections'
import { sessionKey } from '../../hooks/useSession'
import i18n from '../../i18n'

const user = { _id: 'member-one', firstName: 'Alex', username: 'alex' }
const media = { id: 101, media_type: 'movie', title: 'A film' }
const item = {
  mediaId: 101,
  mediaType: 'movie',
  title: 'A film',
  isFavorite: true,
  isWatchlisted: true,
  userRating: 4,
}
const key = ['discussions', 'movie', 101]
let client
let release
let fetchMock
beforeEach(async () => {
  await i18n.changeLanguage('en')
  client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Infinity },
      mutations: { retry: false },
    },
  })
  client.setQueryData(sessionKey, user)
  client.setQueryData(libraryKey(user._id), [item])
  const comment = {
    _id: 'review-one',
    user,
    mediaId: 101,
    mediaType: 'movie',
    content: 'My review',
    rating: 4,
    createdAt: '2026-12-30T12:00:00Z',
    reactions: {},
  }
  client.setQueryData([...key, 'mine', user._id], comment)
  client.setQueryData([...key, 'threads', user._id], {
    pages: [{ comments: [comment], hasMore: false }],
    pageParams: [1],
  })
  fetchMock = vi.fn(
    () =>
      new Promise((resolve) => {
        release = resolve
      })
  )
  vi.stubGlobal('fetch', fetchMock)
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <CommunityDiscussion media={media} />
      </MemoryRouter>
    </QueryClientProvider>
  )
})
afterEach(() => {
  client.clear()
  vi.unstubAllGlobals()
})
const reply = (status, data) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => data,
})

it('selects stars before the save completes, then merges the response without refetching library or discussions', async () => {
  const star = screen.getByRole('button', { name: 'Rate 8 out of 10' })
  fireEvent.click(star)
  await waitFor(() => expect(star).toHaveAttribute('aria-pressed', 'true'))
  expect(screen.getByRole('status')).toHaveTextContent('Saving your rating')
  expect(client.getQueryData(libraryKey(user._id))[0].userRating).toBe(8)
  await waitFor(() => expect(release).toBeTypeOf('function'))
  await act(async () =>
    release(reply(200, { data: { item: { ...item, userRating: 8 } } }))
  )
  await waitFor(() => expect(star).toBeEnabled())
  expect(fetchMock).toHaveBeenCalledTimes(1)
  expect(fetchMock.mock.calls[0][0]).toContain('/ratings/101')
  expect(client.getQueryData([...key, 'mine', user._id]).rating).toBe(8)
  expect(
    client.getQueryData([...key, 'threads', user._id]).pages[0].comments[0]
      .rating
  ).toBe(8)
  expect(client.getQueryData(libraryKey(user._id))[0].isFavorite).toBe(true)
})

it('restores the previous rating on rejection without losing saved flags', async () => {
  fireEvent.click(screen.getByRole('button', { name: 'Rate 9 out of 10' }))
  await waitFor(() =>
    expect(client.getQueryData(libraryKey(user._id))[0].userRating).toBe(9)
  )
  await waitFor(() => expect(release).toBeTypeOf('function'))
  await act(async () =>
    release(reply(503, { message: 'Could not save rating' }))
  )
  await screen.findByRole('alert')
  expect(
    screen.getByRole('button', { name: 'Rate 4 out of 10' })
  ).toHaveAttribute('aria-pressed', 'true')
  expect(client.getQueryData(libraryKey(user._id))[0]).toEqual(item)
  expect(fetchMock).toHaveBeenCalledTimes(1)
})

it('clears stars immediately and preserves favorites and watchlist when the server returns 204', async () => {
  fireEvent.click(screen.getByRole('button', { name: 'Clear rating' }))
  await waitFor(() =>
    expect(client.getQueryData(libraryKey(user._id))[0].userRating).toBe(null)
  )
  await waitFor(() => expect(release).toBeTypeOf('function'))
  await act(async () => release(reply(204, null)))
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: 'Rate 4 out of 10' })
    ).toBeEnabled()
  )
  expect(
    screen.getByRole('button', { name: 'Rate 4 out of 10' })
  ).toHaveAttribute('aria-pressed', 'false')
  expect(client.getQueryData(libraryKey(user._id))[0]).toMatchObject({
    isFavorite: true,
    isWatchlisted: true,
    userRating: null,
  })
  expect(fetchMock).toHaveBeenCalledTimes(1)
})
