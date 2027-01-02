import LoadingSkeleton from '../ui/LoadingSkeleton'
import { useState, useEffect, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import useNotificationHost from '../../hooks/useNotificationHost'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useSession } from '../../hooks/useSession'
import { scoutRequest } from '../../services/scoutApi'
import { avatarUrl } from '../../services/profileApi'
import {
  FaCheck,
  FaCommentDots,
  FaEnvelopeOpen,
  FaSpinner,
  FaTimes,
  FaUserCheck,
  FaUserTimes,
} from 'react-icons/fa'
import BlackHoleIcon from '../ui/BlackHoleIcon'
import ProfileDialog from './ProfileDialog'

let sharedAudioCtx = null

function getAudioContext() {
  if (typeof window === 'undefined') return null
  const Ctx = window.AudioContext || window.webkitAudioContext
  if (!Ctx) return null
  if (!sharedAudioCtx) sharedAudioCtx = new Ctx()
  return sharedAudioCtx
}

function playNotificationSound() {
  try {
    if (localStorage.getItem('scout-notification-sound') === 'off') return
  } catch {
    // Ignore storage access errors
  }
  try {
    const ctx = getAudioContext()
    if (!ctx) return
    if (ctx.state === 'suspended') {
      const resumed = ctx.resume?.()
      if (resumed && typeof resumed.catch === 'function') {
        resumed.catch(() => {})
      }
    }
    const now = ctx.currentTime
    const notes = [
      { freq: 587.33, offset: 0, dur: 0.36, peak: 0.08 },
      { freq: 880, offset: 0.08, dur: 0.42, peak: 0.065 },
    ]
    for (const note of notes) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(note.freq, now + note.offset)
      gain.gain.setValueAtTime(0.0001, now + note.offset)
      gain.gain.linearRampToValueAtTime(note.peak, now + note.offset + 0.02)
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        now + note.offset + note.dur
      )
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + note.offset)
      osc.stop(now + note.offset + note.dur + 0.02)
    }
  } catch {
    // Fail silently if audio is unavailable or blocked by autoplay policy
  }
}

function formatRelativeTime(dateString, ar) {
  if (!dateString) return ''
  const date = new Date(dateString)
  if (Number.isNaN(date.getTime())) return ''
  const diffSec = Math.round((Date.now() - date.getTime()) / 1000)
  if (diffSec < 45) return ar ? 'الآن' : 'Just now'
  const diffMin = Math.round(diffSec / 60)
  if (diffMin < 60) return ar ? `منذ ${diffMin} د` : `${diffMin}m ago`
  const diffHr = Math.round(diffMin / 60)
  if (diffHr < 24) return ar ? `منذ ${diffHr} س` : `${diffHr}h ago`
  const diffDay = Math.round(diffHr / 24)
  if (diffDay < 7) return ar ? `منذ ${diffDay} ي` : `${diffDay}d ago`
  return date.toLocaleDateString(ar ? 'ar-EG' : 'en-US', {
    day: 'numeric',
    month: 'short',
  })
}

function actorMeta(actor, ar) {
  if (!actor || typeof actor !== 'object') {
    return { name: '', initial: 'S', avatar: '' }
  }
  const username = actor.username ? `@${actor.username}` : ''
  const display = actor.firstName || username || (ar ? 'عضو Scout' : 'Scout')
  const name = username || display
  const avatar = avatarUrl(actor.avatar?.url)
  const initial = (actor.firstName || actor.username || 'S')
    .slice(0, 1)
    .toUpperCase()
  return { name, display, username, initial, avatar }
}

function notificationAction(type, hasActor, ar, url = '') {
  if (type === 'unavailable')
    return ar
      ? 'هذا المحتوى لم يعد متاحًا'
      : 'This content is no longer available'
  if (type === 'mention') {
    const context = url.startsWith('/lists/')
      ? ar
        ? 'نقاش قائمة'
        : 'a list discussion'
      : url.includes('/episode/')
        ? ar
          ? 'نقاش حلقة'
          : 'an episode discussion'
        : url.startsWith('/tv/')
          ? ar
            ? 'نقاش مسلسل'
            : 'a show discussion'
          : ar
            ? 'نقاش فيلم'
            : 'a movie discussion'
    return ar ? `أشار إليك في ${context}` : `mentioned you in ${context}`
  }
  if (hasActor) {
    return (
      {
        follow: ar ? 'بدأ بمتابعتك' : 'has started following you',
        follow_request: ar ? 'طلب متابعتك' : 'has requested to follow you',
        follow_approved: ar
          ? 'قبل طلب متابعتك'
          : 'has approved your follow request',
        reply: ar ? 'ردّ على تعليقك' : 'has replied to your comment',
        mention: ar ? 'أشار إليك في تعليق' : 'mentioned you in a comment',
        reaction: ar ? 'تفاعل مع تعليقك' : 'has reacted to your comment',
        report: ar
          ? 'أرسل بلاغاً للمراجعة'
          : 'has submitted a report to review',
        moderation: ar
          ? 'حذف تعليقاً بعد بلاغ'
          : 'deleted a comment after a report',
        badge: ar ? 'منحك' : 'awarded you the',
      }[type] || (ar ? 'أرسل إشعاراً جديداً' : 'sent a new notification')
    )
  }
  return (
    {
      follow: ar ? 'متابع جديد' : 'New follower',
      follow_request: ar ? 'طلب متابعة جديد' : 'New follow request',
      follow_approved: ar ? 'تم قبول طلب المتابعة' : 'Follow request approved',
      reply: ar ? 'رد جديد على تعليقك' : 'New reply to your comment',
      mention: ar ? 'إشارة جديدة إليك' : 'New mention',
      reaction: ar ? 'تفاعل جديد على تعليقك' : 'New reaction to your comment',
      report: ar ? 'بلاغ جديد يحتاج مراجعة' : 'New report to review',
      moderation: ar
        ? 'تم حذف تعليق بعد بلاغ'
        : 'A comment was deleted after a report',
      badge: ar ? 'حصلت على شارة جديدة' : 'You received a new badge',
    }[type] || (ar ? 'إشعار جديد' : 'New notification')
  )
}

function NotificationAvatar({ actor, ar, size = 'md' }) {
  const meta = actorMeta(actor, ar)
  return (
    <span
      className={`notification-avatar ${size === 'sm' ? 'notification-avatar-sm' : ''}`}
      aria-hidden="true"
    >
      {meta.avatar ? (
        <img src={meta.avatar} alt="" loading="lazy" />
      ) : (
        <span>{meta.initial}</span>
      )}
    </span>
  )
}

function NotificationBadge({ badge, ar }) {
  const lang = ar ? 'ar' : 'en'
  const name = badge.name?.[lang] || badge.name?.en || badge.key || ''
  const edition = badge.editionNumber
    ? ` #${String(badge.editionNumber).padStart(2, '0')}/50`
    : ''
  return (
    <span
      className="notification-badge-award"
      data-rarity={badge.rarity}
      title={badge.description?.[lang]}
    >
      <span className="notification-badge-award-icon" aria-hidden="true">
        {badge.key === 'scout' ? (
          <img src="/scout-mark.webp" alt="" width="16" height="16" />
        ) : (
          badge.icon
        )}
      </span>
      <span className="notification-badge-award-name">
        {name}
        {edition}
      </span>
    </span>
  )
}

function NotificationText({ notification, ar }) {
  const showActor =
    notification.type !== 'moderation' &&
    notification.actor &&
    typeof notification.actor === 'object' &&
    (notification.actor.username || notification.actor.firstName)
  const meta = actorMeta(notification.actor, ar)
  const action = notificationAction(
    notification.type,
    showActor,
    ar,
    notification.url
  )
  const badge =
    notification.type === 'badge' && notification.badge
      ? notification.badge
      : null
  const message = showActor ? (
    <span className="notification-message">
      <strong className="notification-actor-name">
        <bdi>{meta.display || meta.name}</bdi>
        {meta.username && (
          <bdi className="notification-handle" dir="ltr">
            {meta.username}
          </bdi>
        )}
      </strong>{' '}
      <span className="notification-action">{action}</span>
    </span>
  ) : (
    <span className="notification-message">{action}</span>
  )
  if (!badge) return message
  return (
    <span className="notification-award">
      {message}
      <NotificationBadge badge={badge} ar={ar} />
    </span>
  )
}

function RequestActions({
  ar,
  kind,
  busy,
  accepting,
  declining,
  onAccept,
  onDecline,
}) {
  const follow = kind === 'follow'
  const AcceptIcon = follow ? FaUserCheck : FaCheck
  const DeclineIcon = follow ? FaUserTimes : FaTimes
  const labels = follow
    ? {
        accept: ar ? 'قبول' : 'Approve',
        accepting: ar ? 'جارٍ القبول' : 'Approving',
        decline: ar ? 'رفض' : 'Reject',
        declining: ar ? 'جارٍ الرفض' : 'Rejecting',
        group: ar ? 'إجراءات طلب المتابعة' : 'Follow request actions',
      }
    : {
        accept: ar ? 'قبول' : 'Accept',
        accepting: ar ? 'جارٍ القبول' : 'Accepting',
        decline: ar ? 'رفض' : 'Decline',
        declining: ar ? 'جارٍ الرفض' : 'Declining',
        group: ar ? 'إجراءات طلب الرسالة' : 'Message request actions',
      }
  return (
    <div
      className="notification-request-actions"
      role="group"
      aria-label={labels.group}
    >
      <button
        type="button"
        className="notification-action-btn is-primary"
        disabled={busy}
        onClick={onAccept}
      >
        {accepting ? (
          <FaSpinner
            className="notification-action-spinner"
            aria-hidden="true"
          />
        ) : (
          <AcceptIcon aria-hidden="true" />
        )}
        <span>{accepting ? labels.accepting : labels.accept}</span>
      </button>
      <button
        type="button"
        className="notification-action-btn"
        disabled={busy}
        onClick={onDecline}
      >
        {declining ? (
          <FaSpinner
            className="notification-action-spinner"
            aria-hidden="true"
          />
        ) : (
          <DeclineIcon aria-hidden="true" />
        )}
        <span>{declining ? labels.declining : labels.decline}</span>
      </button>
    </div>
  )
}

function chunkIds(ids, size = 100) {
  const out = []
  for (let i = 0; i < ids.length; i += size) out.push(ids.slice(i, i + size))
  return out
}

export default function NotificationBell() {
  const { data: user } = useSession()
  return user ? <AccountNotifications key={user._id} user={user} /> : null
}

function AccountNotifications({ user }) {
  const { i18n } = useTranslation()
  const ar = i18n.language.startsWith('ar')
  const [open, setOpen] = useState(false)
  const [page, setPage] = useState(1)
  const [toast, setToast] = useState(null)
  const [toastPaused, setToastPaused] = useState(false)
  const [error, setError] = useState('')
  const [requestBusy, setRequestBusy] = useState('')
  const [sessionNewIds, setSessionNewIds] = useState(() => new Set())
  const [sessionReadIds, setSessionReadIds] = useState(() => new Set())

  const seenNewestRef = useRef(null)
  const viewedUnseenRef = useRef(new Set())
  const readInSessionRef = useRef(new Set())
  const toastCloseTimerRef = useRef(null)
  const client = useQueryClient()
  const listRef = useRef(null)
  const [toastHost] = useNotificationHost(!!toast)

  const latest = useQuery({
    queryKey: ['account', 'notifications', user._id, 1],
    queryFn: ({ signal }) =>
      scoutRequest('/community/notifications?page=1', { signal }).then(
        (r) => r.data
      ),
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    refetchInterval: 15000,
    refetchIntervalInBackground: false,
  })
  const paged = useQuery({
    queryKey: ['account', 'notifications', user._id, page],
    queryFn: ({ signal }) =>
      scoutRequest('/community/notifications?page=' + page, { signal }).then(
        (r) => r.data
      ),
    enabled: page !== 1,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    refetchInterval: false,
    refetchIntervalInBackground: false,
  })

  const messageRequests = useQuery({
    queryKey: ['account', user._id, 'messages', 'inbox', true, 1],
    queryFn: ({ signal }) =>
      scoutRequest('/messaging/inbox?requests=true&page=1', { signal }).then(
        (r) => r.data
      ),
    enabled: open,
    staleTime: 0,
    refetchOnWindowFocus: true,
  })

  const query = page === 1 ? latest : paged

  // Unlock Web Audio context on first user gesture so live chimes work smoothly
  useEffect(() => {
    const unlock = () => {
      try {
        const ctx = getAudioContext()
        if (ctx && ctx.state === 'suspended') {
          ctx.resume?.().catch?.(() => {})
        }
      } catch {
        // Ignore
      }
    }
    window.addEventListener('pointerdown', unlock, { once: true })
    window.addEventListener('keydown', unlock, { once: true })
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }, [])

  const sendMark = useCallback(async (ids, state) => {
    const batches = chunkIds(ids, 100)
    for (const batch of batches) {
      await scoutRequest('/community/notifications', {
        method: 'PATCH',
        body: { ids: batch, state },
      })
    }
  }, [])

  const flushViewedAsSeen = useCallback(async () => {
    const ids = [...viewedUnseenRef.current].filter(
      (id) => !readInSessionRef.current.has(id)
    )
    if (!ids.length) return
    try {
      await sendMark(ids, 'seen')
      ids.forEach((id) => viewedUnseenRef.current.delete(id))
      await client.invalidateQueries({
        queryKey: ['account', 'notifications', user._id],
      })
    } catch {
      // Keep the receipts and retry when the panel is next closed.
      setError(ar ? 'تعذر تحديث الإشعارات' : 'Could not update notifications')
    }
  }, [ar, client, sendMark, user._id])

  // Only record rows that actually enter the dialog viewport. Defer Seen until close.
  useEffect(() => {
    if (!open || !listRef.current) return
    const rows = [...listRef.current.querySelectorAll('[data-notification-id]')]
    const unseen = new Set(
      (query.data?.items || [])
        .filter((n) => !n.seenAt && !n.readAt)
        .map((n) => n._id)
    )
    const viewed = (node) => {
      const id = node.dataset.notificationId
      if (unseen.has(id)) viewedUnseenRef.current.add(id)
    }
    queueMicrotask(() =>
      setSessionNewIds((prev) => new Set([...prev, ...unseen]))
    )
    if (!window.IntersectionObserver) {
      rows.forEach(viewed)
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) viewed(entry.target)
        })
      },
      { root: listRef.current.closest('dialog'), threshold: 0.5 }
    )
    rows.forEach((node) => observer.observe(node))
    return () => observer.disconnect()
  }, [open, query.data])

  useEffect(() => () => clearTimeout(toastCloseTimerRef.current), [])

  const closeDialog = useCallback(() => {
    setOpen(false)
    setSessionNewIds(new Set())
    setSessionReadIds(new Set())
    void flushViewedAsSeen()
  }, [flushViewedAsSeen])

  const markRead = useCallback(
    async (ids, { invalidate = true } = {}) => {
      if (!ids.length) return
      ids.forEach((id) => readInSessionRef.current.add(id))
      setSessionReadIds((prev) => {
        const next = new Set(prev)
        ids.forEach((id) => next.add(id))
        return next
      })
      try {
        await sendMark(ids, 'read')
        setError('')
        if (invalidate) {
          await client.invalidateQueries({
            queryKey: ['account', 'notifications'],
          })
        }
      } catch {
        ids.forEach((id) => readInSessionRef.current.delete(id))
        setSessionReadIds(
          (prev) => new Set([...prev].filter((id) => !ids.includes(id)))
        )
        setError(ar ? 'تعذر تحديث الإشعارات' : 'Could not update notifications')
      }
    },
    [ar, client, sendMark]
  )

  const dismissToast = useCallback(() => {
    clearTimeout(toastCloseTimerRef.current)
    setToast((current) =>
      current && !current.closing ? { ...current, closing: true } : current
    )
    toastCloseTimerRef.current = setTimeout(() => {
      setToast(null)
    }, 460)
  }, [])

  // Pop up toast + play sound when a newer unseen notification arrives while browsing
  useEffect(() => {
    if (!latest.data) return
    const newest = latest.data.items[0]
    if (
      seenNewestRef.current &&
      newest &&
      newest._id !== seenNewestRef.current &&
      !newest.seenAt
    ) {
      const token = user._id + ':' + newest._id
      let isDuplicate
      try {
        isDuplicate = localStorage.getItem('scout-last-notification') === token
        if (!isDuplicate) localStorage.setItem('scout-last-notification', token)
      } catch {
        isDuplicate = false
      }
      if (!isDuplicate) {
        queueMicrotask(() => {
          clearTimeout(toastCloseTimerRef.current)
          setToastPaused(false)
          setToast({ item: newest, closing: false })
          playNotificationSound()
        })
      }
    }
    seenNewestRef.current = newest?._id || 'empty'
  }, [latest.data, user._id])

  // Auto-fade toast after 5s unless hovered/focused
  useEffect(() => {
    if (!toast || toast.closing || toastPaused) return
    const timer = setTimeout(dismissToast, 5000)
    return () => clearTimeout(timer)
  }, [toast, toastPaused, dismissToast])

  const decideFollowRequest = async (notification, action) => {
    const actorId =
      typeof notification.actor === 'object'
        ? notification.actor?._id
        : notification.actor
    if (!actorId || requestBusy) return
    setRequestBusy(notification._id + ':' + action)
    setError('')
    try {
      await scoutRequest('/social/' + actorId + '/' + action, {
        method: 'POST',
      })
      await markRead([notification._id], { invalidate: false })
      await client.invalidateQueries({
        predicate: (q) =>
          ['social', 'account', 'public-profile'].includes(q.queryKey[0]),
      })
    } catch {
      setError(
        ar
          ? 'تعذر تحديث طلب المتابعة. حاول مجدداً.'
          : 'Could not update the follow request. Please try again.'
      )
    } finally {
      setRequestBusy('')
    }
  }

  const decideMessageRequest = async (id, decision) => {
    if (!id || requestBusy) return
    setRequestBusy(id + ':' + decision)
    setError('')
    try {
      await scoutRequest('/messaging/' + id + '/decision', {
        method: 'POST',
        body: { decision },
      })
      await client.invalidateQueries({
        queryKey: ['account', user._id, 'messages'],
      })
    } catch {
      setError(
        ar
          ? 'تعذر تحديث طلب الرسالة. حاول مجدداً.'
          : 'Could not update the message request. Please try again.'
      )
    } finally {
      setRequestBusy('')
    }
  }

  const messageRequestItems = (messageRequests.data?.items || []).filter(
    (request) => request?.peer && request?.status === 'pending'
  )
  const items = query.data?.items || []
  const unreadCount = latest.data?.unread || 0
  const hasUnreadOnPage = items.some(
    (n) => !n.readAt && !sessionReadIds.has(n._id)
  )

  const itemState = (n) => {
    if (n.readAt || sessionReadIds.has(n._id)) return 'read'
    if (sessionNewIds.has(n._id) || !n.seenAt) return 'unseen'
    return 'seen'
  }

  return (
    <>
      <button
        type="button"
        className="profile-button notification-bell"
        aria-label={
          ar
            ? `الإشعارات، ${unreadCount} غير مقروءة`
            : `Notifications, ${unreadCount} unread`
        }
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setError('')
          setPage(1)
          setOpen(true)
        }}
      >
        <BlackHoleIcon size={20} className="notification-bell-icon" />
        {unreadCount > 0 && (
          <span className="notification-badge" aria-hidden="true">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <ProfileDialog
          title={
            <span className="notification-dialog-title">
              <BlackHoleIcon size={22} className="text-primary shrink-0" />
              <span>{ar ? 'الإشعارات' : 'Notifications'}</span>
            </span>
          }
          onClose={closeDialog}
        >
          <div className="notification-dialog-body" dir={ar ? 'rtl' : 'ltr'}>
            {error && (
              <p role="alert" className="notification-error">
                {error}
              </p>
            )}
            {query.isError && (
              <div className="notification-empty">
                <button
                  type="button"
                  className="profile-button"
                  onClick={() => query.refetch()}
                >
                  {ar ? 'إعادة المحاولة' : 'Retry'}
                </button>
              </div>
            )}
            {messageRequestItems.length > 0 && (
              <section className="notification-requests">
                <h3 className="notification-requests-title">
                  <FaCommentDots aria-hidden="true" />
                  <span>{ar ? 'طلبات الرسائل' : 'Message requests'}</span>
                  <span className="notification-requests-count">
                    {messageRequestItems.length}
                  </span>
                </h3>
                <div className="notification-list">
                  {messageRequestItems.map((request) => (
                    <article
                      key={request._id}
                      className="notification-row unseen notification-request-row"
                    >
                      <div className="notification-row-main">
                        <Link
                          to={'/messages/' + request._id}
                          className="notification-row-link"
                          onClick={closeDialog}
                        >
                          <NotificationAvatar actor={request.peer} ar={ar} />
                          <div className="notification-body">
                            <span className="notification-message">
                              <strong className="notification-actor-name">
                                <bdi>{actorMeta(request.peer, ar).name}</bdi>
                              </strong>{' '}
                              <span className="notification-action">
                                {ar
                                  ? 'أرسل لك طلب رسالة'
                                  : 'sent you a message request'}
                              </span>
                            </span>
                            {request.preview && (
                              <p className="notification-preview" dir="auto">
                                {request.preview}
                              </p>
                            )}
                            {request.updatedAt && (
                              <div className="notification-meta">
                                <time dateTime={request.updatedAt}>
                                  {formatRelativeTime(request.updatedAt, ar)}
                                </time>
                              </div>
                            )}
                          </div>
                        </Link>
                        <RequestActions
                          ar={ar}
                          kind="message"
                          busy={!!requestBusy}
                          accepting={requestBusy === request._id + ':accept'}
                          declining={requestBusy === request._id + ':decline'}
                          onAccept={() =>
                            decideMessageRequest(request._id, 'accept')
                          }
                          onDecline={() =>
                            decideMessageRequest(request._id, 'decline')
                          }
                        />
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}
            {query.isPending && !items.length && <LoadingSkeleton count={3} />}
            {!query.isPending &&
              !query.isError &&
              !items.length &&
              !messageRequestItems.length && (
                <div className="notification-empty">
                  <BlackHoleIcon size={32} className="opacity-40" />
                  <p>{ar ? 'لا توجد إشعارات بعد' : 'No notifications yet'}</p>
                </div>
              )}

            {items.length > 0 && (
              <div className="notification-list" ref={listRef}>
                {items.map((n) => {
                  const state = itemState(n)
                  const isRead = state === 'read'
                  const statusLabel =
                    state === 'read'
                      ? ar
                        ? 'مقروء'
                        : 'Read'
                      : state === 'seen'
                        ? ar
                          ? 'تم عرضه'
                          : 'Seen'
                        : ar
                          ? 'جديد'
                          : 'New'
                  const isFollowRequest = n.type === 'follow_request'
                  return (
                    <article
                      key={n._id}
                      data-notification-id={n._id}
                      className={`notification-row ${state}`}
                    >
                      <div className="notification-row-main">
                        <Link
                          to={n.url || '#'}
                          className="notification-row-link"
                          onClick={(event) => {
                            if (!n.url) event.preventDefault()
                            markRead([n._id], { invalidate: false })
                            closeDialog()
                          }}
                        >
                          <NotificationAvatar actor={n.actor} ar={ar} />
                          <div className="notification-body">
                            <NotificationText notification={n} ar={ar} />
                            <div className="notification-meta">
                              <span
                                className={`notification-status notification-status-${state}`}
                              >
                                {statusLabel}
                              </span>
                              {n.createdAt && (
                                <time dateTime={n.createdAt}>
                                  {formatRelativeTime(n.createdAt, ar)}
                                </time>
                              )}
                            </div>
                          </div>
                        </Link>
                        {isFollowRequest && (
                          <RequestActions
                            ar={ar}
                            kind="follow"
                            busy={!!requestBusy}
                            accepting={requestBusy === n._id + ':approve'}
                            declining={requestBusy === n._id + ':reject'}
                            onAccept={() => decideFollowRequest(n, 'approve')}
                            onDecline={() => decideFollowRequest(n, 'reject')}
                          />
                        )}
                      </div>
                      {!isRead && !isFollowRequest && (
                        <div className="notification-row-actions">
                          <button
                            type="button"
                            className="notification-mark-read"
                            onClick={() => markRead([n._id])}
                          >
                            <FaEnvelopeOpen aria-hidden="true" />
                            <span>{ar ? 'تحديد كمقروء' : 'Mark as read'}</span>
                          </button>
                        </div>
                      )}
                    </article>
                  )
                })}
              </div>
            )}

            <div className="notification-footer">
              {hasUnreadOnPage && (
                <button
                  type="button"
                  className="profile-button notification-mark-all"
                  onClick={() =>
                    markRead(
                      items
                        .filter((n) => !n.readAt && !sessionReadIds.has(n._id))
                        .map((n) => n._id)
                    )
                  }
                >
                  {ar ? 'تحديد المعروض كمقروء' : 'Mark displayed as read'}
                </button>
              )}
              <div className="notification-pagination">
                <button
                  type="button"
                  className="profile-button notification-page-btn"
                  disabled={page === 1}
                  onClick={() => setPage(page - 1)}
                >
                  {ar ? 'السابق' : 'Previous'}
                </button>
                <span className="notification-page-label">
                  {ar ? `صفحة ${page}` : `Page ${page}`}
                </span>
                <button
                  type="button"
                  className="profile-button notification-page-btn"
                  disabled={!query.data?.hasMore}
                  onClick={() => setPage(page + 1)}
                >
                  {ar ? 'التالي' : 'Next'}
                </button>
              </div>
            </div>
          </div>
        </ProfileDialog>
      )}

      {toast &&
        createPortal(
          <div
            role="status"
            aria-live="polite"
            className={`notification-toast ${toast.closing ? 'is-closing' : ''}`}
            dir={ar ? 'rtl' : 'ltr'}
            onMouseEnter={() => setToastPaused(true)}
            onMouseLeave={() => setToastPaused(false)}
            onFocusCapture={() => setToastPaused(true)}
            onBlurCapture={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) {
                setToastPaused(false)
              }
            }}
          >
            <span className="notification-toast-icon" aria-hidden="true">
              <BlackHoleIcon size={16} />
            </span>
            <Link
              to={toast.item.url || '#'}
              className="notification-toast-link"
              onClick={() => {
                markRead([toast.item._id])
                clearTimeout(toastCloseTimerRef.current)
                setToast(null)
              }}
            >
              <NotificationAvatar actor={toast.item.actor} ar={ar} size="sm" />
              <NotificationText notification={toast.item} ar={ar} />
            </Link>
            <button
              type="button"
              className="notification-toast-close"
              aria-label={ar ? 'إغلاق' : 'Dismiss'}
              onClick={dismissToast}
            >
              ×
            </button>
          </div>,
          toastHost
        )}
    </>
  )
}
