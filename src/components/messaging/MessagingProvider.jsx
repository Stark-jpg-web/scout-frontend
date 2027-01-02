import { historyOptions, newestChat } from '../../services/messageQueries'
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
  const [pending, setPending] = useState([])
  const queue = useRef(new Map())
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    const pendingQueue=queue.current
    return () => {
      alive.current = false
      pendingQueue.clear()
    }
  }, [])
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
  const newestId = newestChat(inbox.data)?._id
  useEffect(() => {
    if (
      !user ||
      !newestId ||
      document.visibilityState !== 'visible' ||
      navigator.onLine === false ||
      navigator.connection?.saveData ||
      /2g/.test(navigator.connection?.effectiveType || '')
    )
      return
    let cancel
    const warm = () => {
      if (document.visibilityState === 'visible')
        void client.prefetchInfiniteQuery(historyOptions(user._id, newestId))
    }
    const loaded = () => {
      if (window.requestIdleCallback) {
        const idle = window.requestIdleCallback(warm, { timeout: 4000 })
        cancel = () => window.cancelIdleCallback(idle)
      } else {
        const timer = setTimeout(warm, 1200)
        cancel = () => clearTimeout(timer)
      }
    }
    if (document.readyState === 'complete') loaded()
    else window.addEventListener('load', loaded, { once: true })
    return () => {
      window.removeEventListener('load', loaded)
      cancel?.()
    }
  }, [user, newestId, client])
  const performSend = async (message) => {
    if (queue.current.has(message.clientId)) return
    queue.current.set(message.clientId, true)
    setPending((old) => [
      ...old.filter((m) => m.clientId !== message.clientId),
      { ...message, failed: false, sending: true },
    ])
    try {
      const result = await scoutRequest('/messaging/send', {
        method: 'POST',
        body: {
          recipient: message.recipient,
          text: message.body,
          clientId: message.clientId,
        },
      })
      if (!alive.current) return
      const saved = {
        ...result.data.message,
        recipient: message.recipient,
        threadId: result.data.thread._id,
        sending: false,
      }
      setPending((old) =>
        old.map((m) => (m.clientId === message.clientId ? saved : m))
      )
      await client.invalidateQueries({
        queryKey: ['account', user._id, 'messages'],
      })
      return result.data
    } catch (e) {
      if (alive.current)
        setPending((old) =>
          old.map((m) =>
            m.clientId === message.clientId && m.sending
              ? {
                  ...m,
                  sending: false,
                  failed: true,
                  permanent:
                    e.status === 403 || e.status === 400 || e.status === 409,
                }
              : m
          )
        )
    } finally {
      queue.current.delete(message.clientId)
    }
  }
  useEffect(() => {
    const current = inbox.data
    if (!current) return
    const newest = current.arrival
    if (
      previous.current &&
      newest?.messageId &&
      newest.messageId !== previous.current.arrival?.messageId &&
      (!previous.current.arrival?.createdAt ||
        new Date(newest.createdAt) >=
          new Date(previous.current.arrival.createdAt)) &&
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
      value={{
        status,
        unread: inbox.data?.unread || 0,
        pending,
        performSend,
        discard: (id) =>
          setPending((old) => old.filter((m) => m.clientId !== id)),
        reconcile: (ids) =>
          setPending((old) => old.filter((m) => !ids.includes(m.clientId))),
      }}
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
