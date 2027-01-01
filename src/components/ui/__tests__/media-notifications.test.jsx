import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import MediaNotifications from '../MediaNotifications'
import FavoriteBadge from '../FavoriteBadge'
import Watchlist from '../Watchlist'
import { notifyMedia } from '../../../utils/notifyMedia'
import { sessionKey } from '../../../hooks/useSession'
import { libraryKey } from '../../../hooks/useCollections'
import i18n from '../../../i18n'

const user = { _id: 'member-one' }
const movie = { id: 157336, media_type: 'movie', title: 'Interstellar' }
let client
let dialog
beforeEach(async () => {
  await i18n.changeLanguage('en')
  client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Infinity },
      mutations: { retry: false },
    },
  })
  client.setQueryData(sessionKey, user)
  client.setQueryData(libraryKey(user._id), [])
})
afterEach(() => {
  client.clear()
  dialog?.remove()
  dialog = null
  vi.unstubAllGlobals()
  vi.useRealTimers()
})
const mount = (children) =>
  render(
    <QueryClientProvider client={client}>
      {children}
      <MediaNotifications />
    </QueryClientProvider>
  )
const response = (status, data) => ({
  ok: status < 400,
  status,
  json: async () => data,
})

it('confirms a favorite with its title only after the save succeeds', async () => {
  let complete
  vi.stubGlobal(
    'fetch',
    vi.fn(
      () =>
        new Promise((resolve) => {
          complete = resolve
        })
    )
  )
  mount(<FavoriteBadge media={movie} />)
  fireEvent.click(screen.getByRole('button', { name: 'Add to Favorites' }))
  await waitFor(() => expect(complete).toBeTypeOf('function'))
  expect(
    screen.queryByText('You favorited Interstellar.')
  ).not.toBeInTheDocument()
  await act(async () =>
    complete(
      response(200, {
        data: {
          item: {
            mediaId: movie.id,
            mediaType: 'movie',
            title: movie.title,
            isFavorite: true,
          },
        },
      })
    )
  )
  expect(await screen.findByText('You favorited Interstellar.')).toBeVisible()
  expect(
    screen
      .getByText('You favorited Interstellar.')
      .closest('aside')
      .querySelector('svg')
  ).toBeTruthy()
})

it('shows a friendly watchlist error and rolls back the optimistic item', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => response(503, { message: 'internal provider failure' }))
  )
  mount(<Watchlist media={movie} />)
  fireEvent.click(screen.getByRole('button', { name: 'Add to watchlist' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Couldn’t add Interstellar to your watchlist. Please try again.'
  )
  expect(client.getQueryData(libraryKey(user._id))).toEqual([])
  expect(screen.getByRole('alert')).not.toHaveTextContent('provider')
})

it('uses the show name in watchlist confirmations', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      response(200, {
        data: {
          item: {
            mediaId: 12,
            mediaType: 'tv',
            title: 'Hunter',
            isWatchlisted: true,
          },
        },
      })
    )
  )
  mount(<Watchlist media={{ id: 12, media_type: 'tv', name: 'Hunter' }} />)
  fireEvent.click(screen.getByRole('button', { name: 'Add to watchlist' }))
  expect(
    await screen.findByText('You added Hunter to your watchlist.')
  ).toBeVisible()
})

it('shows profile feedback inside the active picker dialog and keeps it visible after the dialog closes', async () => {
  mount(null)
  dialog = document.createElement('dialog')
  dialog.setAttribute('open', '')
  document.body.append(dialog)
  act(() =>
    notifyMedia('profileFavoriteAdded', { name: 'Hunter' }, 'success', user._id)
  )
  expect(within(dialog).getByRole('status')).toHaveTextContent(
    'You added Hunter to your profile favorites.'
  )
  act(() => dialog.remove())
  await waitFor(() =>
    expect(
      screen.getByText('You added Hunter to your profile favorites.')
    ).toBeVisible()
  )
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
  expect(
    screen.queryByText('You added Hunter to your profile favorites.')
  ).not.toBeInTheDocument()
})

it('localizes messages and hides notifications on account changes', async () => {
  await i18n.changeLanguage('ar')
  mount(null)
  act(() => notifyMedia('favoriteAdded', movie, 'success', user._id))
  expect(screen.getByRole('status')).toHaveTextContent(
    'أضفت «Interstellar» إلى مفضلتك.'
  )
  expect(screen.getByRole('status').closest('aside')).toHaveAttribute(
    'dir',
    'rtl'
  )
  act(() => client.setQueryData(sessionKey, { _id: 'another-member' }))
  await waitFor(() =>
    expect(
      screen.queryByText('أضفت «Interstellar» إلى مفضلتك.')
    ).not.toBeInTheDocument()
  )
})

it('automatically dismisses a notice without storing anything in the browser', () => {
  vi.useFakeTimers()
  mount(null)
  act(() =>
    notifyMedia(
      'profileFavoriteAddFailed',
      { title: 'Interstellar' },
      'error',
      user._id
    )
  )
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Couldn’t add Interstellar to your profile favorites.'
  )
  act(() => vi.advanceTimersByTime(8001))
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})
