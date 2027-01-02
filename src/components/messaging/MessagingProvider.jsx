import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useSession } from '../../hooks/useSession'
import { MessagingContext } from '../../hooks/useMessaging'
import useNotificationHost from '../../hooks/useNotificationHost'
import { subscribeSharedInbox } from '../../services/messagingRealtime'
import { scoutRequest } from '../../services/scoutApi'
import BlackHoleIcon from '../ui/BlackHoleIcon'
import { avatarUrl } from '../../services/profileApi'

export default function MessagingProvider({ children }) {
  const { data: user } = useSession()
  return (
    <AccountMessaging key={user?._id || 'guest'} user={user}>
      {children}
    </AccountMessaging>
  )
}
function AccountMessaging({ user, children }) {
  const [status, setStatus] = useState('connecting')
  const [notice, setNotice] = useState(null)
  const previous = useRef(null)
  const client = useQueryClient()
  const { i18n } = useTranslation()
  const ar = i18n.language.startsWith('ar')
  const location = useLocation()
  const [host] = useNotificationHost(!!notice)
  const inbox = useQuery({
    queryKey: ['account', user?._id, 'messages', 'inbox', false, 1],
    queryFn: ({ signal }) =>
      scoutRequest('/messaging/inbox', { signal }).then((r) => r.data),
    enabled: !!user,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    // Safety reconciliation covers a missed publish even while a stream stays connected.
    refetchInterval: 30000,
    refetchIntervalInBackground: false,
  })
  useEffect(() => {
    if (!user) return
    const invalidate = () => {
      void client.invalidateQueries({
        queryKey: ['account', user._id, 'messages'],
      })
    }
    const stop = subscribeSharedInbox(user._id, {
      onChange: invalidate,
      onStatus: setStatus,
    })
    const reconcile = () => {
      if (document.visibilityState !== 'visible') return
      void scoutRequest('/messaging/sync', { method: 'POST' }).catch(() => {})
    }
    const interval = setInterval(reconcile, 30000)
    window.addEventListener('online', reconcile)
    return () => {
      stop()
      clearInterval(interval)
      window.removeEventListener('online', reconcile)
    }
  }, [user, client])
  useEffect(() => {
    const current = inbox.data
    if (!current) return
    const newest = current.arrival || current.items[0]
    if (
      previous.current &&
      current.unread > previous.current.unread &&
      newest &&
      !newest.blocked &&
      location.pathname !== '/messages/' + newest._id
    ) {
      queueMicrotask(() => setNotice(newest))
    }
    previous.current = current
  }, [inbox.data, location.pathname])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(null), 7000)
    return () => clearTimeout(timer)
  }, [notice])
  return (
    <MessagingContext.Provider
      value={{ status, unread: inbox.data?.unread || 0 }}
    >
      {children}
      {notice &&
        createPortal(
          <aside
            className="notification-toast"
            dir={ar ? 'rtl' : 'ltr'}
            role="status"
          >
            <BlackHoleIcon />
            {avatarUrl(notice.peer?.avatar?.url) && (
              <img
                className="chat-avatar"
                src={avatarUrl(notice.peer.avatar.url)}
                alt=""
              />
            )}
            <Link
              to={'/messages/' + notice._id}
              onClick={() => setNotice(null)}
            >
              <bdi>
                @{notice.peer?.username || notice.peer?.name || 'Scout'}
              </bdi>{' '}
              {ar ? 'أرسل لك رسالة' : 'sent you a message'}
            </Link>
            <button
              className="profile-icon"
              onClick={() => setNotice(null)}
              aria-label={ar ? 'إغلاق' : 'Dismiss'}
            >
              ×
            </button>
          </aside>,
          host
        )}
    </MessagingContext.Provider>
  )
}
