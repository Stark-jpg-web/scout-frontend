import { fetchByGenre } from '../services/tmdb/movieApi'

// TMDB uses separate genre ids for movies and TV. Map the movie ids stored in
// profile preferences to their closest TV equivalents so favorite genres work
// for both Movies and TV Shows.
const MOVIE_TO_TV_GENRE = {
  28: [10759], // Action -> Action & Adventure
  12: [10759], // Adventure -> Action & Adventure
  16: [16], // Animation
  35: [35], // Comedy
  80: [80], // Crime
  99: [99], // Documentary
  18: [18], // Drama
  10751: [10751], // Family
  14: [10765], // Fantasy -> Sci-Fi & Fantasy
  9648: [9648], // Mystery
  878: [10765], // Science Fiction -> Sci-Fi & Fantasy
  10752: [10768], // War -> War & Politics
  37: [37], // Western
}

export function tvGenreIdsFor(ids = []) {
  return Array.from(
    new Set(ids.flatMap((id) => MOVIE_TO_TV_GENRE[id] || []))
  )
}

export function mixGenreResults(pages, limit = 40) {
  const seen = new Set()
  const result = []
  const maxItems = Math.max(0, ...pages.map((page) => page.results?.length || 0))
  for (let index = 0; index < maxItems && result.length < limit; index++) {
    for (const page of pages) {
      const item = page.results?.[index]
      if (!item) continue
      const type = item.media_type || page.mediaType || 'movie'
      const key = `${type}:${item.id}`
      if (seen.has(key)) continue
      seen.add(key)
      result.push({ ...item, media_type: type })
      if (result.length >= limit) break
    }
  }
  return result
}

export async function fetchPreferredGenrePage(
  genreIds = [],
  language = 'en-US',
  page = 1,
  limit = 40,
  mediaType = 'movie'
) {
  const ids =
    mediaType === 'tv' ? tvGenreIdsFor(genreIds) : genreIds
  if (!ids.length) return { results: [], page, totalPages: 0 }

  const pages = await Promise.all(
    ids.map((id) =>
      fetchByGenre(mediaType, id, language, page).then((data) => ({
        ...data,
        mediaType,
        results: (data.results || []).map((item) => ({
          ...item,
          media_type: mediaType,
        })),
      }))
    )
  )
  const totalPages = Math.max(1, ...pages.map((item) => Number(item.total_pages) || 0))
  return {
    results: mixGenreResults(pages, limit),
    page,
    totalPages,
  }
}
