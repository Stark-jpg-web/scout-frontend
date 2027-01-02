import { it, expect, vi, afterEach } from 'vitest'
import { searchMedia } from '../tmdb/movieApi'
afterEach(() => vi.unstubAllGlobals())
it('retrieves and ranks a title', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({
      ok: true,
      json: async () => ({
        results: [{ id: 42, title: 'Interstellar', vote_count: 10000 }],
      }),
    }))
  )
  const result = await searchMedia('Interstellar', 'movie')
  expect(result.results[0].id).toBe(42)
  expect(fetch).toHaveBeenCalledTimes(1)
})
it('retrieves missing word-boundary candidates before ranking by popularity', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url) => {
      const query = new URL(url).searchParams.get('query')
      return {
        ok: true,
        json: async () => ({
          page: 1,
          total_results: 1,
          results:
            query === 'la la land'
              ? [{ id: 313369, title: 'La La Land', popularity: 100 }]
              : [{ id: 1, title: 'Lala Land', popularity: 1 }],
        }),
      }
    })
  )
  const result = await searchMedia('Lala land', 'movie')
  // The compact match is already strong. It must still check spacing alternatives.
  expect(result.results[0].id).toBe(313369)
})

it('orders relevant candidates by popularity before title similarity', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({
      ok: true,
      json: async () => ({
        results: [
          { id: 1, title: 'La La Land', popularity: 10, vote_count: 10000 },
          { id: 2, title: 'La La Land Stories', popularity: 500 },
        ],
      }),
    }))
  )
  const result = await searchMedia('La La Land', 'movie')
  expect(result.results.map((x) => x.id)).toEqual([2, 1])
})

it('recovers a transposition through a bounded prefix search and excludes unrelated popularity', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url) => {
      const q = new URL(url).searchParams.get('query')
      return {
        ok: true,
        json: async () => ({
          results:
            q === 'la la'
              ? [{ id: 313369, title: 'La La Land', popularity: 200 }]
              : [
                  {
                    id: 777,
                    title: 'Completely unrelated blockbuster',
                    popularity: 999999,
                  },
                ],
        }),
      }
    })
  )
  const result = await searchMedia('La La Lnad', 'movie')
  expect(result.results.map((m) => m.id)).toEqual([313369])
  expect(fetch.mock.calls.length).toBeLessThanOrEqual(8)
})
