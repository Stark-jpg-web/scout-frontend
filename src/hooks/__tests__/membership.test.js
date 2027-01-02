import { afterEach, expect, it, vi } from 'vitest'
import { fetchMembership } from '../useCollections'

afterEach(() => vi.unstubAllGlobals())

it('fetches older membership beyond the former 1000-title cap', async () => {
  const rows = Array.from({ length: 1201 }, (_, i) => ({
    mediaId: i + 1,
    mediaType: i % 2 ? 'tv' : 'movie',
    isFavorite: true,
  }))
  const fetch = vi.fn(async (url) => {
    const query = new URL(url, 'https://scout.test').searchParams
    expect(query.get('view')).toBe('membership')
    const offset = Number(query.get('cursor') || 0)
    const library = rows.slice(offset, offset + 500)
    const next = offset + library.length
    return new Response(
      JSON.stringify({
        data: {
          library,
          hasMore: next < rows.length,
          nextCursor: String(next),
        },
      })
    )
  })
  vi.stubGlobal('fetch', fetch)
  expect(await fetchMembership(new AbortController().signal)).toEqual(rows)
  expect(fetch).toHaveBeenCalledTimes(3)
})

it('rejects a looping pagination cursor', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            data: { library: [], hasMore: true, nextCursor: 'same' },
          })
        )
    )
  )
  await expect(fetchMembership()).rejects.toThrow(
    'Invalid library paging cursor'
  )
})
