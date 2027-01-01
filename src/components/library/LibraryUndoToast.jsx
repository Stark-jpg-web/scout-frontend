import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { scoutRequest } from '../../services/scoutApi'
import {
  libraryKey,
  mediaSnapshot,
  mergeServerLibraryItem,
  restoreLibraryItem,
  updateLibraryItemFlag,
} from '../../hooks/useCollections'
import { sessionKey, useSession } from '../../hooks/useSession'

const DISMISS_AFTER_MS = 8000

function findItem(items, media) {
  if (!Array.isArray(items) || !media?.id) return null
  const mediaType = media.media_type || (media.name ? 'tv' : 'movie')
  return (
    items.find(
      (item) =>
        Number(item.mediaId) === Number(media.id) &&
        item.mediaType === mediaType
    ) || null
  )
}

export default function LibraryUndoToast() {
  const { t } = useTranslation()
  const { data: user } = useSession()
  const queryClient = useQueryClient()
  const [removal, setRemoval] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const remember = (event) => {
      const { kind, media } = event.detail || {}
      if (!kind || !media?.id) return
      setError('')
      setRemoval({ kind, media, id: Date.now() })
    }
    window.addEventListener('scout-library-removed', remember)
    return () => window.removeEventListener('scout-library-removed', remember)
  }, [])

  useEffect(() => {
    if (!removal) return
    const timer = setTimeout(() => {
      setRemoval((current) => (current?.id === removal.id ? null : current))
    }, DISMISS_AFTER_MS)
    return () => clearTimeout(timer)
  }, [removal])

  if (!removal) return null

  const label =
    removal.kind === 'watchlist'
      ? t('media.removedFromWatchlist', 'Removed from watchlist')
      : t('media.removedFromFavorites', 'Removed from favorites')
  const title =
    removal.media.title ||
    removal.media.name ||
    t('media.untitled', 'Untitled')

  const undo = async () => {
    if (busy || !user) return
    const current = removal
    const userId = user._id
    setBusy(true)
    setError('')
    const items = queryClient.getQueryData(libraryKey(userId))
    const previousItem = findItem(items, current.media)
    queryClient.setQueryData(libraryKey(userId), (existing) =>
      updateLibraryItemFlag(existing, {
        media: current.media,
        kind: current.kind,
        active: true,
      })
    )
    try {
      const result = await scoutRequest(
        `/library/${current.kind}/${current.media.id}`,
        {
          method: 'POST',
          body: mediaSnapshot(current.media),
        }
      )
      const session = queryClient.getQueryData(sessionKey)
      if (String(session?._id || session?.id) !== String(userId)) return
      const serverItem = result?.data?.item
      if (serverItem) {
        queryClient.setQueryData(libraryKey(userId), (existing) =>
          mergeServerLibraryItem(existing, serverItem)
        )
      }
      queryClient.invalidateQueries({
        queryKey: ['account', userId, 'stats'],
      })
      setRemoval(null)
    } catch {
      const session = queryClient.getQueryData(sessionKey)
      if (String(session?._id || session?.id) === String(userId)) {
        queryClient.setQueryData(libraryKey(userId), (existing) =>
          restoreLibraryItem(existing, current.media, previousItem)
        )
      }
      setError(
        t('media.undoFailed', 'Couldn’t restore this item. Please try again.')
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 bottom-4 z-50 mx-auto flex w-[calc(100%-2rem)] max-w-md items-center justify-between gap-3 rounded-xl border border-border bg-surface/95 px-4 py-3 text-sm shadow-xl backdrop-blur-md"
    >
      <div className="min-w-0">
        <p className="font-semibold text-foreground">{label}</p>
        <p className="truncate text-xs text-muted">{title}</p>
        {error && (
          <p role="alert" className="mt-1 text-xs text-red-400">
            {error}
          </p>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          disabled={busy || !user}
          onClick={undo}
          className="profile-primary px-3 py-2 text-xs"
        >
          {busy ? t('media.saving', 'Saving…') : t('media.undo', 'Undo')}
        </button>
        <button
          type="button"
          onClick={() => setRemoval(null)}
          aria-label={t('media.dismiss', 'Dismiss')}
          className="profile-text-button px-2 py-2 text-xs"
        >
          ✕
        </button>
      </div>
    </div>
  )
}
