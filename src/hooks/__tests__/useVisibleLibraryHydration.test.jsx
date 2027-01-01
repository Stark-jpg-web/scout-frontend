import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  HYDRATION_CONCURRENCY,
  mergeLegacySnapshot,
  needsLegacyHydration,
  useVisibleLibraryHydration,
} from '../useVisibleLibraryHydration.js'
import i18n from '../../i18n.js'

const mockState = vi.hoisted(() => ({
  active: 0,
  maxActive: 0,
  fetches: 0,
  pending: [],
}))

vi.mock('../../services/tmdb/movieApi', () => ({
  fetchMediaDetails: vi.fn((type, id, language, signal) => {
    mockState.fetches += 1
    mockState.active += 1
    mockState.maxActive = Math.max(mockState.maxActive, mockState.active)
    return new Promise((resolve, reject) => {
      const onAbort = () => {
        mockState.active -= 1
        reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }))
      }
      signal?.addEventListener('abort', onAbort, { once: true })
      mockState.pending.push(() => {
        signal?.removeEventListener('abort', onAbort)
        mockState.active -= 1
        resolve({
          id,
          title: `Title ${id}`,
          poster_path: `/poster-${id}.jpg`,
          overview: `Overview ${id}`,
          vote_average: 7.5,
          release_date: '2020-01-01',
          genres: [{ id: 28 }],
        })
      })
    })
  }),
}))

function wrapperFor(client) {
  return function Wrapper({ children }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    )
  }
}

async function settlePending() {
  await waitFor(() =>
    expect(mockState.pending.length).toBeGreaterThan(0)
  )
  const batch = mockState.pending.splice(0)
  await act(async () => {
    batch.forEach((resolve) => resolve())
  })
}

beforeEach(async () => {
  mockState.active = 0
  mockState.maxActive = 0
  mockState.fetches = 0
  mockState.pending = []
  await i18n.changeLanguage('en')
})

describe('visible library hydration', () => {
  it('identifies only snapshots missing display metadata', () => {
    expect(
      needsLegacyHydration({ id: 1, title: 'Saved', poster_path: '/a.jpg' })
    ).toBe(false)
    expect(
      needsLegacyHydration({ id: 1, title: '', poster_path: '/a.jpg' })
    ).toBe(true)
    expect(
      needsLegacyHydration({ id: 1, title: 'Saved', poster_path: '' })
    ).toBe(true)
  })

  it('merges hydrated fields without overwriting saved snapshots', () => {
    const merged = mergeLegacySnapshot(
      {
        id: 1,
        media_type: 'movie',
        title: 'Saved title',
        poster_path: '',
        overview: '',
        vote_average: 0,
        genre_ids: [],
      },
      {
        title: 'Remote title',
        poster_path: '/remote.jpg',
        overview: 'Remote overview',
        vote_average: 8.1,
        release_date: '2021-05-01',
        genres: [{ id: 878 }],
      }
    )
    expect(merged).toMatchObject({
      title: 'Saved title',
      poster_path: '/remote.jpg',
      overview: 'Remote overview',
      vote_average: 0,
      genre_ids: [878],
    })
  })

  it('caps concurrency, hydrates visible legacy items and reuses cached details', async () => {
    const items = Array.from({ length: 10 }, (_, index) => ({
      id: index + 1,
      media_type: 'movie',
      title: '',
      poster_path: '',
    }))
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: Infinity } },
    })

    const first = renderHook(() => useVisibleLibraryHydration(items), {
      wrapper: wrapperFor(client),
    })
    await waitFor(() =>
      expect(mockState.active).toBe(HYDRATION_CONCURRENCY)
    )
    expect(mockState.maxActive).toBe(HYDRATION_CONCURRENCY)

    while (mockState.fetches < items.length || mockState.active > 0) {
      await settlePending()
    }
    await waitFor(() =>
      expect(first.result.current.every((item) => item.title)).toBe(true)
    )
    expect(mockState.maxActive).toBe(HYDRATION_CONCURRENCY)
    expect(first.result.current[0]).toMatchObject({
      title: 'Title 1',
      poster_path: '/poster-1.jpg',
      overview: 'Overview 1',
    })

    first.unmount()
    const second = renderHook(() => useVisibleLibraryHydration(items), {
      wrapper: wrapperFor(client),
    })
    await waitFor(() =>
      expect(second.result.current.every((item) => item.title)).toBe(true)
    )
    expect(mockState.fetches).toBe(items.length)
    client.clear()
  })

  it('does not fetch complete snapshots', async () => {
    const items = [
      { id: 1, media_type: 'movie', title: 'Complete', poster_path: '/x.jpg' },
      { id: 2, media_type: 'movie', title: '', poster_path: '' },
      { id: 3, media_type: 'tv', title: 'Show', poster_path: '/y.jpg' },
      { id: 4, media_type: 'tv', title: 'No poster', poster_path: '' },
    ]
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: Infinity } },
    })
    const { result } = renderHook(
      () => useVisibleLibraryHydration(items),
      { wrapper: wrapperFor(client) }
    )
    await waitFor(() => expect(mockState.fetches).toBe(2))
    while (mockState.fetches > 0 && mockState.pending.length > 0) {
      await settlePending()
    }
    await waitFor(() =>
      expect(result.current[1].title).toBe('Title 2')
    )
    expect(result.current[0].title).toBe('Complete')
    expect(mockState.fetches).toBe(2)
    client.clear()
  })
})
