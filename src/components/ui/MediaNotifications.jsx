import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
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

const notificationHost = () =>
  [...document.querySelectorAll('dialog[open]')].at(-1) || document.body

export default function MediaNotifications() {
  const { t } = useTranslation()
  const { data: user } = useSession()
  const client = useQueryClient()
  const [notice, setNotice] = useState(null)
  const [host, setHost] = useState(() => document.body)
  const [busy, setBusy] = useState(false)
  const [paused, setPaused] = useState(false)
  const [error, setError] = useState(null)
  const sequence = useRef(0)
  const hasNotice = !!notice

  useEffect(() => {
    const receive = (event) => {
      const detail = event.detail || {}
      if (detail.userId && detail.userId !== user?._id) return
      if (
        event.type === 'scout-library-removed' &&
        (!['favorites', 'watchlist'].includes(detail.kind) || !detail.media?.id)
      )
        return
      const removed = event.type === 'scout-library-removed'
      if (!removed && !detail.message) return
      sequence.current += 1
      setHost(notificationHost())
      setError(null)
      setPaused(false)
      setNotice({
        id: sequence.current,
        message: removed
          ? detail.kind === 'watchlist'
            ? 'watchlistRemoved'
            : 'favoriteRemoved'
          : detail.message,
        title: removed
          ? detail.media.title || detail.media.name || ''
          : detail.title,
        tone: detail.tone || 'success',
        userId: detail.userId || user?._id,
        undo: removed ? { kind: detail.kind, media: detail.media } : null,
      })
    }
    window.addEventListener('scout-media-notice', receive)
    window.addEventListener('scout-library-removed', receive)
    return () => {
      window.removeEventListener('scout-media-notice', receive)
      window.removeEventListener('scout-library-removed', receive)
    }
  }, [user?._id])

  useEffect(() => {
    if (!hasNotice) return
    const observer = new MutationObserver(() => setHost(notificationHost()))
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['open'],
    })
    return () => observer.disconnect()
  }, [hasNotice])

  useEffect(() => {
    if (!notice || paused || busy) return
    const timer = setTimeout(
      () =>
        setNotice((current) => (current?.id === notice.id ? null : current)),
      8000
    )
    return () => clearTimeout(timer)
  }, [notice, paused, busy])

  useEffect(() => {
    const timer = setTimeout(
      () =>
        setNotice((current) =>
          current?.userId && current.userId !== user?._id ? null : current
        ),
      0
    )
    return () => clearTimeout(timer)
  }, [user?._id])

  if (!notice || (notice.userId && notice.userId !== user?._id)) return null
  const title = notice.title || t('notifications.thisTitle')
  const undo = async () => {
    if (busy || !user || !notice.undo) return
    const current = notice
    const { kind, media } = current.undo
    const userId = user._id
    const targetKey = libraryKey(userId)
    const items = client.getQueryData(targetKey)
    const previous =
      items?.find(
        (item) =>
          Number(item.mediaId) === Number(media.id) &&
          item.mediaType === mediaSnapshot(media).mediaType
      ) || null
    setBusy(true)
    setError(null)
    client.setQueryData(targetKey, (existing) =>
      updateLibraryItemFlag(existing, { media, kind, active: true })
    )
    try {
      const result = await scoutRequest(`/library/${kind}/${media.id}`, {
        method: 'POST',
        body: mediaSnapshot(media),
      })
      if (client.getQueryData(sessionKey)?._id !== userId) return
      if (result?.data?.item)
        client.setQueryData(targetKey, (existing) =>
          mergeServerLibraryItem(existing, result.data.item)
        )
      void client.invalidateQueries({ queryKey: ['account', userId, 'stats'] })
      setNotice((latest) =>
        latest?.id === current.id
          ? {
              ...current,
              undo: null,
              message:
                kind === 'watchlist' ? 'watchlistRestored' : 'favoriteRestored',
            }
          : latest
      )
    } catch {
      if (client.getQueryData(sessionKey)?._id !== userId) return
      client.setQueryData(targetKey, (existing) =>
        restoreLibraryItem(existing, media, previous)
      )
      setError({ id: current.id, title: current.title })
    } finally {
      setBusy(false)
    }
  }
  return createPortal(
    <aside
      className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] inset-x-4 z-[100] mx-auto flex max-w-md items-start gap-3 rounded-xl border border-border bg-surface px-5 py-4 text-sm shadow-xl"
      aria-label={t('notifications.label')}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false)
      }}
    >
      <span
        aria-hidden="true"
        className={notice.tone === 'error' ? 'text-red-500' : 'text-primary'}
      >
        {notice.tone === 'error' ? '!' : '✓'}
      </span>
      <div className="min-w-0 flex-1 leading-7">
        <p
          role={notice.tone === 'error' ? 'alert' : 'status'}
          className="break-words text-foreground"
        >
          {t(`notifications.${notice.message}`, { title })}
        </p>
        {error?.id === notice.id && (
          <p role="alert" className="text-red-400">
            {t('notifications.undoFailed', { title })}
          </p>
        )}
        {notice.undo && (
          <button
            type="button"
            disabled={busy}
            onClick={undo}
            className="profile-text-button mt-2"
          >
            {busy ? t('media.saving', 'Saving…') : t('media.undo', 'Undo')}
          </button>
        )}
      </div>
      <button
        type="button"
        onClick={() => setNotice(null)}
        aria-label={t('media.dismiss', 'Dismiss')}
        className="profile-text-button shrink-0 px-2 py-1"
      >
        ✕
      </button>
    </aside>,
    host
  )
}
