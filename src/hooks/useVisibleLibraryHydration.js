import { useMemo } from 'react'
import { useQueries } from '@tanstack/react-query'
import { mediaKeys } from './useMovies'
import { fetchMediaDetails } from '../services/tmdb/movieApi'
import { useCurrentLanguage } from '../utils/constants'
import { getMediaType, mediaKey } from '../utils/mediaIdentity'

export const HYDRATION_CONCURRENCY = 4

let activeHydrations = 0
const hydrationQueue = []

function abortError() {
  const error = new Error('Aborted')
  error.name = 'AbortError'
  return error
}

function runHydrationQueue() {
  while (
    activeHydrations < HYDRATION_CONCURRENCY &&
    hydrationQueue.length > 0
  ) {
    const job = hydrationQueue.shift()
    if (job.signal?.aborted) {
      job.reject(abortError())
      continue
    }
    activeHydrations += 1
    Promise.resolve()
      .then(() => job.task())
      .then(job.resolve, job.reject)
      .finally(() => {
        activeHydrations -= 1
        runHydrationQueue()
      })
  }
}

function scheduleHydration(task, signal) {
  if (signal?.aborted) return Promise.reject(abortError())
  return new Promise((resolve, reject) => {
    const job = { task, signal, resolve, reject }
    hydrationQueue.push(job)
    const remove = () => {
      const index = hydrationQueue.indexOf(job)
      if (index !== -1) hydrationQueue.splice(index, 1)
      signal?.removeEventListener('abort', onAbort)
    }
    const onAbort = () => {
      remove()
      reject(abortError())
    }
    signal?.addEventListener('abort', onAbort, { once: true })
    const queuedTask = job.task
    job.task = () => {
      signal?.removeEventListener('abort', onAbort)
      return queuedTask()
    }
    runHydrationQueue()
  })
}

export function needsLegacyHydration(item) {
  return Boolean(item?.id) && (!item.title || !item.poster_path)
}

export function mergeLegacySnapshot(item, detail) {
  if (!detail) return item
  return {
    ...item,
    title:
      item.title ||
      detail.title ||
      detail.name ||
      detail.original_title ||
      detail.original_name ||
      '',
    poster_path: item.poster_path || detail.poster_path || '',
    overview: item.overview || detail.overview || '',
    vote_average: item.vote_average ?? detail.vote_average,
    release_date:
      item.release_date || detail.release_date || detail.first_air_date || '',
    genre_ids:
      item.genre_ids?.length > 0
        ? item.genre_ids
        : detail.genres?.map((genre) => genre.id) ||
          detail.genre_ids ||
          [],
  }
}

export function useVisibleLibraryHydration(items = []) {
  const language = useCurrentLanguage()
  const visible = useMemo(() => (Array.isArray(items) ? items : []), [items])
  const targets = useMemo(
    () => visible.filter(needsLegacyHydration),
    [visible]
  )
  const queries = useQueries({
    queries: targets.map((item) => {
      const mediaType = getMediaType(item)
      return {
        queryKey: mediaKeys.detail(mediaType, item.id, language),
        queryFn: ({ signal }) =>
          scheduleHydration(
            () => fetchMediaDetails(mediaType, item.id, language, signal),
            signal
          ),
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        retry: false,
      }
    }),
  })

  const hydrated = new Map()
  targets.forEach((item, index) => {
    const detail = queries[index]?.data
    if (detail) hydrated.set(mediaKey(item), detail)
  })
  if (hydrated.size === 0) return visible
  return visible.map((item) =>
    mergeLegacySnapshot(item, hydrated.get(mediaKey(item)))
  )
}

export default useVisibleLibraryHydration
