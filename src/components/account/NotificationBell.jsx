import { useState, useEffect, useRef, useCallback } from 'react'
import { FaBell } from 'react-icons/fa'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useSession } from '../../hooks/useSession'
import { scoutRequest } from '../../services/scoutApi'
import ProfileDialog from './ProfileDialog'
export default function NotificationBell() {
  const { data: user } = useSession(),
    { i18n } = useTranslation(),
    ar = i18n.language.startsWith('ar')
  const [open, setOpen] = useState(false),
    [page, setPage] = useState(1),
    [toast, setToast] = useState(null),
    [error, setError] = useState('')
  const seen = useRef(null),
    client = useQueryClient()
  const key = ['account', 'notifications', user?._id, page]
  const query = useQuery({
    queryKey: key,
    queryFn: () =>
      scoutRequest('/community/notifications?page=' + page).then((r) => r.data),
    enabled: !!user,
    refetchInterval: 15000,
    refetchIntervalInBackground: false,
  })
  const label = (type) =>
    ({
      follow: ar ? 'متابع جديد' : 'New follower',
      follow_request: ar ? 'طلب متابعة جديد' : 'New follow request',
      follow_approved: ar ? 'تم قبول طلب المتابعة' : 'Follow request approved',
      reply: ar ? 'رد جديد على تعليقك' : 'New reply to your comment',
      reaction: ar ? 'تفاعل جديد على تعليقك' : 'New reaction to your comment',
      report: ar ? 'بلاغ جديد يحتاج مراجعة' : 'New report to review',
      moderation: ar
        ? 'تم حذف تعليق بعد بلاغ'
        : 'A comment was deleted after a report',
    })[type]
  useEffect(() => {
    seen.current = null
  }, [user?._id])
  useEffect(() => {
    if (!query.data || page !== 1) return
    const newest = query.data.items[0]
    if (
      seen.current &&
      newest &&
      newest._id !== seen.current &&
      !newest.seenAt
    ) {
      const token = user._id + ':' + newest._id
      try {
        if (localStorage.getItem('scout-last-notification') !== token) {
          localStorage.setItem('scout-last-notification', token)
          queueMicrotask(() => setToast(newest))
        }
      } catch {
        queueMicrotask(() => setToast(newest))
      }
    }
    seen.current = newest?._id || 'empty'
  }, [query.data, page, user?._id])
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 7000)
    return () => clearTimeout(timer)
  }, [toast])
  const mark = useCallback(
    async (ids, state) => {
      if (!ids.length) return
      try {
        await scoutRequest('/community/notifications', {
          method: 'PATCH',
          body: { ids, state },
        })
        setError('')
        await client.invalidateQueries({
          queryKey: ['account', 'notifications'],
        })
      } catch {
        setError(ar ? 'تعذر تحديث الإشعارات' : 'Could not update notifications')
      }
    },
    [ar, client]
  )
  useEffect(() => {
    if (!open || !query.data || typeof IntersectionObserver === 'undefined')
      return
    const observer = new IntersectionObserver(
      (entries) => {
        const ids = entries
          .filter((entry) => entry.isIntersecting)
          .map((entry) => entry.target.dataset.notificationId)
        const unseen = ids.filter((id) =>
          query.data.items.some((n) => n._id === id && !n.seenAt)
        )
        if (unseen.length) mark(unseen, 'seen')
      },
      { threshold: 0.6 }
    )
    document
      .querySelectorAll('[data-notification-id]')
      .forEach((node) => observer.observe(node))
    return () => observer.disconnect()
  }, [open, query.data, mark])
  if (!user) return null
  return (
    <>
      <button
        className="profile-button notification-bell"
        aria-label={
          ar
            ? `الإشعارات، ${query.data?.unread || 0} غير مقروءة`
            : `Notifications, ${query.data?.unread || 0} unread`
        }
        onClick={() => {
          setOpen(true)
        }}
      >
        <FaBell aria-hidden />{' '}
        <span aria-hidden>
          {query.data?.unread > 99 ? '99+' : query.data?.unread || ''}
        </span>
      </button>
      {open && (
        <ProfileDialog
          title={ar ? 'الإشعارات' : 'Notifications'}
          onClose={() => setOpen(false)}
        >
          {error && <p role="alert">{error}</p>}
          {query.isError && (
            <button onClick={() => query.refetch()}>
              {ar ? 'إعادة المحاولة' : 'Retry'}
            </button>
          )}
          {!query.data?.items.length && (
            <p>{ar ? 'لا توجد إشعارات' : 'No notifications yet'}</p>
          )}
          {query.data?.items.map((n) => (
            <div
              key={n._id}
              data-notification-id={n._id}
              className={
                'notification-row ' +
                (n.readAt ? 'read' : n.seenAt ? 'seen' : 'unseen')
              }
            >
              <Link
                to={n.url}
                onClick={() => {
                  mark([n._id], 'read')
                  setOpen(false)
                }}
              >
                {label(n.type)}
              </Link>
              <span>
                {n.readAt
                  ? ar
                    ? 'مقروء'
                    : 'Read'
                  : n.seenAt
                    ? ar
                      ? 'تم عرضه'
                      : 'Seen'
                    : ar
                      ? 'جديد'
                      : 'New'}
              </span>
              {!n.readAt && (
                <button onClick={() => mark([n._id], 'read')}>
                  {ar ? 'تحديد كمقروء' : 'Mark as read'}
                </button>
              )}
            </div>
          ))}
          <button
            className="profile-button"
            onClick={() =>
              mark(
                (query.data?.items || [])
                  .filter((n) => !n.readAt)
                  .map((n) => n._id),
                'read'
              )
            }
          >
            {ar ? 'تحديد المعروض كمقروء' : 'Mark displayed as read'}
          </button>
          <div className="flex gap-3">
            <button disabled={page === 1} onClick={() => setPage(page - 1)}>
              {ar ? 'السابق' : 'Previous'}
            </button>
            <button
              disabled={!query.data?.hasMore}
              onClick={() => {
                setPage(page + 1)
              }}
            >
              {ar ? 'التالي' : 'Next'}
            </button>
          </div>
        </ProfileDialog>
      )}
      {toast && (
        <div
          role="status"
          className="notification-toast"
          dir={ar ? 'rtl' : 'ltr'}
        >
          <Link
            to={toast.url}
            onClick={() => {
              mark([toast._id], 'read')
              setToast(null)
            }}
          >
            {label(toast.type)}
          </Link>
          <button
            aria-label={ar ? 'إغلاق' : 'Dismiss'}
            onClick={() => setToast(null)}
          >
            ×
          </button>
        </div>
      )}
    </>
  )
}
