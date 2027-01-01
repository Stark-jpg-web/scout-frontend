import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import FavoriteBadge from '../FavoriteBadge.jsx'
import Watchlist from '../Watchlist.jsx'
import LibraryUndoToast from '../../library/LibraryUndoToast.jsx'
import { libraryKey } from '../../../hooks/useCollections.js'
import { sessionKey } from '../../../hooks/useSession.js'
import i18n from '../../../i18n.js'

const user = { _id: 'user-1', firstName: 'Alex' }
const movie = {
  id: 101,
  media_type: 'movie',
  title: 'Inception',
  poster_path: '/inception.jpg',
  release_date: '2010-07-16',
  genre_ids: [28, 878],
  vote_average: 8.4,
}
const response = (status, data) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => data,
})

let client

function setup() {
  client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false },
    },
  })
  client.setQueryData(sessionKey, user)
  client.setQueryData(libraryKey(user._id), [])
  return client
}

function renderWithClient(element) {
  return render(
    <QueryClientProvider client={client}>{element}</QueryClientProvider>
  )
}

beforeEach(async () => {
  await i18n.changeLanguage('en')
  setup()
})

afterEach(() => {
  client?.clear()
  vi.unstubAllGlobals()
})

describe('Library actions', () => {
  it('optimistically saves, shows pending and success feedback, and keeps the item', async () => {
    let release
    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise((resolve) => {
            release = () =>
              resolve(
                response(200, {
                  status: 'success',
                  data: {
                    item: {
                      mediaId: 101,
                      mediaType: 'movie',
                      title: 'Inception',
                      posterPath: '/inception.jpg',
                      releaseDate: '2010-07-16',
                      genreIds: [28, 878],
                      voteAverage: 8.4,
                      isFavorite: true,
                      isWatchlisted: false,
                    },
                  },
                })
              )
          })
      )
    )
    renderWithClient(<FavoriteBadge media={movie} />)
    fireEvent.click(screen.getByRole('button', { name: 'Add to Favorites' }))

    await waitFor(() =>
      expect(client.getQueryData(libraryKey(user._id))).toEqual([
        expect.objectContaining({
          mediaId: 101,
          mediaType: 'movie',
          isFavorite: true,
        }),
      ])
    )
    const button = screen.getByRole('button', { name: 'Remove from favorites' })
    expect(button).toHaveAttribute('data-state', 'pending')
    expect(button).toBeDisabled()

    await act(async () => {
      release()
    })
    await waitFor(() => expect(button).toHaveAttribute('data-state', 'success'))
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Saved')
    )
  })

  it('rolls back a failed save and exposes visible error state', async () => {
    let reject
    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise((resolve) => {
            reject = () =>
              resolve(
                response(500, { status: 'error', message: 'Could not save.' })
              )
          })
      )
    )
    renderWithClient(<FavoriteBadge media={movie} />)
    fireEvent.click(screen.getByRole('button', { name: 'Add to Favorites' }))

    await waitFor(() =>
      expect(client.getQueryData(libraryKey(user._id))).toHaveLength(1)
    )
    const button = screen.getByRole('button', { name: 'Remove from favorites' })
    expect(button).toHaveAttribute('data-state', 'pending')

    await act(async () => {
      reject()
    })
    await waitFor(() => expect(button).toHaveAttribute('data-state', 'error'))
    expect(
      screen.getByRole('button', { name: 'Add to Favorites' })
    ).toHaveAttribute('data-state', 'error')
    expect(client.getQueryData(libraryKey(user._id))).toEqual([])
    expect(screen.getByRole('status')).toHaveTextContent('Could not save.')
  })

  it('restores a removed item from the Undo toast', async () => {
    const removed = {
      mediaId: 101,
      mediaType: 'movie',
      title: 'Inception',
      posterPath: '/inception.jpg',
      releaseDate: '2010-07-16',
      genreIds: [28, 878],
      voteAverage: 8.4,
      isFavorite: false,
      isWatchlisted: false,
    }
    client.setQueryData(libraryKey(user._id), [removed])
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        response(200, {
          status: 'success',
          data: { item: { ...removed, isFavorite: true } },
        })
      )
    )
    renderWithClient(<LibraryUndoToast />)
    act(() => {
      window.dispatchEvent(
        new CustomEvent('scout-library-removed', {
          detail: { kind: 'favorites', media: movie },
        })
      )
    })
    expect(
      screen.getByText('You removed Inception from your favorites.')
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))

    await waitFor(() =>
      expect(client.getQueryData(libraryKey(user._id))[0].isFavorite).toBe(true)
    )
    await waitFor(() =>
      expect(
        screen.queryByText('You removed Inception from your favorites.')
      ).not.toBeInTheDocument()
    )
  })

  it('rolls back Undo when the restore request fails', async () => {
    const removed = {
      mediaId: 101,
      mediaType: 'movie',
      title: 'Inception',
      isFavorite: false,
      isWatchlisted: false,
    }
    client.setQueryData(libraryKey(user._id), [removed])
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        response(503, { status: 'error', message: 'Unavailable' })
      )
    )
    renderWithClient(<LibraryUndoToast />)
    act(() => {
      window.dispatchEvent(
        new CustomEvent('scout-library-removed', {
          detail: { kind: 'favorites', media: movie },
        })
      )
    })
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Couldn’t restore Inception'
      )
    )
    expect(client.getQueryData(libraryKey(user._id))[0].isFavorite).toBe(false)
  })

  it('keeps guest save buttons in the normal idle state while still prompting on click', async () => {
    client.removeQueries({ queryKey: sessionKey, exact: true })
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        response(500, { status: 'error', message: 'Account unavailable' })
      )
    )
    const listener = vi.fn()
    window.addEventListener('scout-require-account', listener, { once: true })
    renderWithClient(
      <>
        <FavoriteBadge media={movie} />
        <Watchlist media={movie} />
      </>
    )

    await waitFor(() =>
      expect(client.getQueryState(sessionKey)?.status).toBe('error')
    )
    const favorite = screen.getByRole('button', { name: 'Add to Favorites' })
    const watchlist = screen.getByRole('button', { name: 'Add to watchlist' })
    expect(favorite).toHaveAttribute('data-state', 'idle')
    expect(watchlist).toHaveAttribute('data-state', 'idle')
    expect(favorite.className).not.toContain('ring-red-500')
    expect(watchlist.className).not.toContain('ring-red-500')

    fireEvent.click(favorite)
    fireEvent.click(watchlist)
    expect(listener).toHaveBeenCalledTimes(1)
    expect(favorite).toHaveAttribute('data-state', 'idle')
    expect(watchlist).toHaveAttribute('data-state', 'idle')
  })

  it('does not show save error styling when only the library query fails', async () => {
    client.removeQueries({
      queryKey: libraryKey(user._id),
      exact: true,
    })
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        response(503, { status: 'error', message: 'Library unavailable' })
      )
    )
    renderWithClient(<FavoriteBadge media={movie} />)

    await waitFor(() =>
      expect(client.getQueryState(libraryKey(user._id))?.status).toBe('error')
    )
    const favorite = screen.getByRole('button', { name: 'Add to Favorites' })
    expect(favorite).toHaveAttribute('data-state', 'idle')
    expect(favorite.className).not.toContain('ring-red-500')
    expect(screen.getByRole('status')).toHaveTextContent('')
  })
})
