import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams, useNavigate } from 'react-router-dom'
import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useSession } from '../hooks/useSession'
import { useMessaging } from '../hooks/useMessaging'
import { scoutRequest } from '../services/scoutApi'
import ReportDialog from '../components/account/ReportDialog'
import UserIdentity from '../components/account/UserIdentity'
import {
  historyOptions,
  newestChat,
  mergeMessages,
} from '../services/messageQueries'
import MessageActions from '../components/messaging/MessageActions'
import MediaPicker from '../components/media/MediaPicker'
import ProfileDialog from '../components/account/ProfileDialog'
import { getImageUrl } from '../utils/constants'

export default function MessagesPage() {
  const { data: user, isPending } = useSession()
  const { id } = useParams()
  const [search] = useSearchParams()
  const { i18n } = useTranslation()
  const ar = i18n.language.startsWith('ar')
  if (isPending) return <p role="status">{ar ? 'جارٍ التحميل…' : 'Loading…'}</p>
  if (!user)
    return (
      <Link to="/login" className="profile-primary">
        {ar ? 'سجل الدخول للمراسلة' : 'Sign in to message'}
      </Link>
    )
  return (
    <Messenger
      key={user._id + ':' + (id || search.get('to') || 'inbox')}
      user={user}
      ar={ar}
    />
  )
}
function Messenger({ user, ar }) {
  const { id } = useParams()
  const [search] = useSearchParams()
  const recipient = search.get('to')
  const [requests, setRequests] = useState(false)
  const [page, setPage] = useState(1)
  const draftKey = [
    'account',
    user._id,
    'chat-draft',
    id || recipient || 'inbox',
  ]
  const draftClient = useQueryClient()
  const [text, setTextState] = useState(
    () => draftClient.getQueryData(draftKey) || ''
  )
  const setText = (value) => {
    setTextState(value)
    draftClient.setQueryData(draftKey, value)
  }
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [reportId, setReportId] = useState(null)
  const [action, setAction] = useState(null)
  const [editText, setEditText] = useState('')
  const [themeOpen, setThemeOpen] = useState(false)
  const active = useRef(true)
  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
    }
  }, [])
  const endRef = useRef(null)
  const historyRef = useRef(null)
  const nearBottom = useRef(true)
  const [showLatest, setShowLatest] = useState(false)
  const acknowledgedRead = useRef(0)
  const navigate = useNavigate()
  const client = useQueryClient()
  const {
    status,
    pending = [],
    performSend,
    discard,
    reconcile,
  } = useMessaging()
  const prefix = ['account', user._id, 'messages']
  const inbox = useQuery({
    queryKey: [...prefix, 'inbox', requests, page],
    queryFn: ({ signal }) =>
      scoutRequest(`/messaging/inbox?requests=${requests}&page=${page}`, {
        signal,
      }).then((r) => r.data),
    staleTime: 0,
  })
  const peerQuery = useQuery({
    queryKey: [...prefix, 'peer', recipient],
    queryFn: ({ signal }) =>
      scoutRequest('/messaging/peer/' + encodeURIComponent(recipient), {
        signal,
      }).then((r) => r.data),
    enabled: !!recipient && !id,
  })
  const threadId = id || peerQuery.data?.thread?._id
  const history = useInfiniteQuery({
    ...historyOptions(user._id, threadId),
    enabled: !!threadId,
  })
  const autoThread = newestChat(inbox.data)?._id
  useEffect(() => {
    if (!id && !recipient && !requests && !search.has('list') && autoThread)
      navigate('/messages/' + autoThread, { replace: true })
  }, [id, recipient, requests, search, autoThread, navigate])
  const latest = history.data?.pages[0]
  const peer = latest?.peer || peerQuery.data?.peer
  const thread = latest?.thread || peerQuery.data?.thread
  const savedItems =
    history.data?.pages
      .slice()
      .reverse()
      .flatMap((p) => p.items) || []
  const matching = pending.filter(
    (m) =>
      (peer && m.recipient === peer._id) ||
      (threadId && m.threadId === threadId)
  )
  const items = mergeMessages(savedItems, matching, user._id)
  const receivedIds = savedItems
    .filter(
      (m) =>
        m.sender === user._id && matching.some((p) => p.clientId === m.clientId)
    )
    .map((m) => m.clientId)
    .join(',')
  useEffect(() => {
    if (receivedIds) reconcile?.(receivedIds.split(','))
  }, [receivedIds, reconcile])
  const outstanding = matching.some((m) => m.sending || m.failed)
  const lastSeq = latest?.items.at(-1)?.seq
  const lastReceivedSeq = latest?.items
    .filter((m) => m.sender !== user._id)
    .at(-1)?.seq
  useEffect(() => {
    if (!threadId || !lastReceivedSeq) return
    void scoutRequest(`/messaging/${threadId}/receipt`, {
      method: 'POST',
      body: { kind: 'delivered', seq: lastReceivedSeq },
    }).catch(() => {})
  }, [threadId, lastReceivedSeq])
  useEffect(() => {
    if (!threadId || !historyRef.current) return
    const visible = new Set()
    const acknowledge = () => {
      if (document.visibilityState !== 'visible' || !document.hasFocus()) return
      const seq = Math.max(0, ...visible)
      if (
        seq <=
        Math.max(
          acknowledgedRead.current,
          latest?.thread.readThrough?.[user._id] || 0
        )
      )
        return
      acknowledgedRead.current = seq
      void scoutRequest(`/messaging/${threadId}/receipt`, {
        method: 'POST',
        body: { kind: 'read', seq },
      })
        .then(() =>
          client.invalidateQueries({
            queryKey: ['account', user._id, 'messages', 'inbox'],
          })
        )
        .catch(() => {
          acknowledgedRead.current = 0
        })
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const seq = Number(entry.target.dataset.chatReadSeq)
        if (entry.isIntersecting) visible.add(seq)
        else visible.delete(seq)
      })
      acknowledge()
    })
    historyRef.current
      .querySelectorAll('[data-chat-read-seq]')
      .forEach((node) => observer.observe(node))
    window.addEventListener('focus', acknowledge)
    document.addEventListener('visibilitychange', acknowledge)
    return () => {
      observer.disconnect()
      window.removeEventListener('focus', acknowledge)
      document.removeEventListener('visibilitychange', acknowledge)
    }
  }, [threadId, history.data, latest?.thread.readThrough, user._id, client])
  useEffect(() => {
    if (nearBottom.current) endRef.current?.scrollIntoView({ block: 'nearest' })
  }, [lastSeq, threadId, items.length])
  const refresh = () => client.invalidateQueries({ queryKey: prefix })
  const send = async (event) => {
    event.preventDefault()
    if (!text.trim() || !peer || !performSend || (!thread && outstanding))
      return
    const message = {
      clientId: crypto.randomUUID(),
      recipient: peer._id,
      threadId,
      body: text.trim(),
      createdAt: new Date().toISOString(),
      sender: user._id,
    }
    setText('')
    setError('')
    nearBottom.current = true
    const result = await performSend(message)
    if (result && !threadId && active.current)
      navigate('/messages/' + result.thread._id, { replace: true })
  }
  const updateMessage = async () => {
    if (!action || busy) return
    setBusy(true)
    setError('')
    try {
      await scoutRequest(
        '/messaging/' + threadId + '/messages/' + action.message._id,
        {
          method: action.kind === 'edit' ? 'PATCH' : 'DELETE',
          body:
            action.kind === 'edit'
              ? { text: editText, revision: action.message.revision || 0 }
              : undefined,
        }
      )
      setAction(null)
      await refresh()
    } catch {
      setError(ar ? 'تعذر تحديث الرسالة' : 'Could not update message')
      await refresh()
    } finally {
      setBusy(false)
    }
  }
  const changeTheme = async (path) => {
    setBusy(true)
    try {
      await scoutRequest('/messaging/' + threadId + '/theme', {
        method: 'PATCH',
        body: { backdropPath: path },
      })
      setThemeOpen(false)
      await refresh()
    } catch {
      setError(ar ? 'تعذر تغيير الخلفية' : 'Could not change backdrop')
    } finally {
      setBusy(false)
    }
  }
  const decide = async (decision) => {
    setBusy(true)
    setError('')
    try {
      await scoutRequest(`/messaging/${threadId}/decision`, {
        method: 'POST',
        body: { decision },
      })
      await refresh()
      if (decision === 'decline') navigate('/messages')
    } catch (e) {
      setError(ar ? 'تعذر تحديث الطلب' : e.message)
    } finally {
      setBusy(false)
    }
  }
  const pendingIncoming =
    thread?.status === 'pending' && thread.requestTo === user._id
  const canSend =
    peer &&
    (latest ? latest.canSend : true) &&
    !latest?.blocked &&
    (thread ? thread.status === 'accepted' : peerQuery.data?.canSend)
  return (
    <section
      className={
        'chat-shell ' + (threadId || recipient ? 'chat-open' : 'chat-listing')
      }
      dir={ar ? 'rtl' : 'ltr'}
    >
      <aside className="chat-sidebar">
        <h1>{ar ? 'الرسائل' : 'Messages'}</h1>
        <div className="chat-tabs">
          {[false, true].map((value) => (
            <button
              className="profile-button"
              key={String(value)}
              aria-pressed={requests === value}
              onClick={() => {
                setRequests(value)
                setPage(1)
              }}
            >
              {value
                ? ar
                  ? 'طلبات الرسائل'
                  : 'Requests'
                : ar
                  ? 'الوارد'
                  : 'Inbox'}{' '}
              <span className="chat-tab-count">
                {value
                  ? inbox.data?.requestCount || 0
                  : inbox.data?.inboxUnread || 0}
              </span>
            </button>
          ))}
        </div>
        {inbox.isPending && (
          <p role="status">{ar ? 'جارٍ التحميل…' : 'Loading…'}</p>
        )}
        {inbox.isError && (
          <button className="profile-button" onClick={() => inbox.refetch()}>
            {ar ? 'إعادة المحاولة' : 'Retry'}
          </button>
        )}
        {inbox.data?.items.map((item) => (
          <Link
            className="chat-thread"
            aria-current={threadId === item._id ? 'page' : undefined}
            to={'/messages/' + item._id}
            key={item._id}
          >
            <span className="chat-row-copy">
              <UserIdentity user={item.peer} />
              <span className="chat-preview" dir="auto">
                {item.previewDeleted
                  ? ar
                    ? 'أزيلت الرسالة'
                    : 'Message removed'
                  : (item.previewOwn ? (ar ? 'أنت: ' : 'You: ') : '') +
                    (item.preview || '')}
              </span>
              <time className="chat-row-time">
                {item.updatedAt &&
                  new Date(item.updatedAt).toLocaleTimeString(
                    ar ? 'ar-EG' : 'en-US',
                    { hour: '2-digit', minute: '2-digit' }
                  )}
              </time>
            </span>
            {item.unread > 0 && (
              <span className="chat-unread">{item.unread}</span>
            )}
          </Link>
        ))}
        {inbox.data?.items.length === 0 && (
          <p className="text-muted">
            {ar
              ? 'لا توجد محادثات بعد. يمكنك مراسلة شخص من ملفه.'
              : 'No conversations yet. Message someone from their profile.'}
          </p>
        )}
        <div className="chat-tabs">
          <button disabled={page === 1} onClick={() => setPage(page - 1)}>
            {ar ? 'السابق' : 'Previous'}
          </button>
          <button
            disabled={!inbox.data?.hasMore}
            onClick={() => setPage(page + 1)}
          >
            {ar ? 'التالي' : 'Next'}
          </button>
        </div>
      </aside>
      <div className="chat-conversation">
        {(peer || threadId || recipient) && (
          <header className="chat-heading">
            <Link
              className="chat-back profile-button"
              to="/messages?list=1"
              aria-label={ar ? 'الوارد' : 'Inbox'}
            >
              {ar ? '→' : '←'}
            </Link>
            {peer ? (
              <Link
                className="chat-peer"
                to={'/u/' + (peer.username || peer._id)}
              >
                <UserIdentity user={peer} />
              </Link>
            ) : (
              <span className="chat-peer">
                {ar ? 'جارٍ التحميل…' : 'Loading…'}
              </span>
            )}
            {threadId && peer && (
              <button
                className="profile-button"
                onClick={() => setThemeOpen(true)}
              >
                {ar ? 'الخلفية' : 'Theme'}
              </button>
            )}
          </header>
        )}
        <p className="chat-connection" role="status">
          {status === 'live'
            ? ar
              ? 'متصل'
              : 'Connected'
            : status === 'unconfigured'
              ? ar
                ? 'التحديثات المباشرة قيد الإعداد. يمكنك تحديث المحادثة.'
                : 'Live updates are being set up. You can refresh the conversation.'
              : ar
                ? 'جارٍ إعادة الاتصال…'
                : 'Reconnecting…'}{' '}
          {status !== 'live' && (
            <button onClick={refresh}>{ar ? 'تحديث' : 'Refresh'}</button>
          )}
        </p>
        {(history.isError || peerQuery.isError) && (
          <p role="alert">
            {ar ? 'المحادثة غير متاحة' : 'Conversation unavailable'}{' '}
            <button onClick={refresh}>{ar ? 'إعادة المحاولة' : 'Retry'}</button>
          </p>
        )}
        {!peer && !threadId && !recipient && (
          <p className="chat-placeholder">
            {ar
              ? 'اختر محادثة، أو ابدأ واحدة من ملف شخص.'
              : 'Choose a conversation, or start one from a profile.'}
          </p>
        )}
        <div
          className={'chat-history ' + (thread?.theme ? 'chat-cinema' : '')}
          style={
            thread?.theme
              ? {
                  backgroundImage: `linear-gradient(#15131a99,#15131add),url("${getImageUrl(thread.theme, 'w780')}")`,
                }
              : undefined
          }
          ref={historyRef}
          onScroll={(event) => {
            const node = event.currentTarget
            nearBottom.current =
              node.scrollHeight - node.scrollTop - node.clientHeight < 100
            setShowLatest(!nearBottom.current)
          }}
          aria-label={ar ? 'المحادثة' : 'Conversation'}
        >
          {history.hasNextPage && (
            <button
              className="profile-button"
              disabled={history.isFetchingNextPage}
              onClick={async () => {
                const node = historyRef.current
                const height = node?.scrollHeight || 0
                const top = node?.scrollTop || 0
                await history.fetchNextPage()
                requestAnimationFrame(() => {
                  if (node) node.scrollTop = top + node.scrollHeight - height
                })
              }}
            >
              {ar ? 'رسائل أقدم' : 'Older messages'}
            </button>
          )}
          {items.map((message, i) => (
            <div
              key={message.sender + ':' + (message.clientId || message._id)}
              className={
                'chat-line ' + (message.sender === user._id ? 'own' : '')
              }
            >
              {(i === 0 ||
                new Date(items[i - 1].createdAt).toDateString() !==
                  new Date(message.createdAt).toDateString()) && (
                <div className="chat-day">
                  {new Date(message.createdAt).toLocaleDateString(
                    ar ? 'ar-EG' : 'en-US',
                    { dateStyle: 'medium' }
                  )}
                </div>
              )}
              <MessageActions
                message={message}
                own={message.sender === user._id}
                ar={ar}
                onEdit={() => {
                  setAction({ kind: 'edit', message })
                  setEditText(message.body)
                }}
                onDelete={() => setAction({ kind: 'delete', message })}
                onReport={() => setReportId(message._id)}
                onRetry={() => performSend(message)}
                onDiscard={() => discard(message.clientId)}
              >
                <article
                  className={
                    'chat-message ' +
                    (message.sender === user._id ? 'own' : '') +
                    (message.sending ? ' chat-new' : '')
                  }
                  key={message._id}
                >
                  <p dir="auto">
                    {message.deletedAt
                      ? ar
                        ? 'أزيلت هذه الرسالة.'
                        : 'This message was removed.'
                      : message.body}
                  </p>
                  {message.sender !== user._id && (
                    <span
                      className="chat-read-marker"
                      data-chat-read-seq={message.seq}
                      aria-hidden="true"
                    />
                  )}
                  <time dateTime={message.createdAt}>
                    {new Date(message.createdAt).toLocaleTimeString(
                      ar ? 'ar-EG' : 'en',
                      { hour: '2-digit', minute: '2-digit' }
                    )}
                  </time>
                  {message.editedAt && !message.deletedAt && (
                    <span>{ar ? 'تم التعديل' : 'Edited'}</span>
                  )}
                  {message.sender === user._id &&
                    !message.sending &&
                    !message.failed &&
                    !message.deletedAt && (
                      <span>
                        {(thread?.readThrough?.[peer?._id] || 0) >= message.seq
                          ? ar
                            ? 'مقروءة'
                            : 'Read'
                          : (thread?.deliveredThrough?.[peer?._id] || 0) >=
                              message.seq
                            ? ar
                              ? 'تم التسليم'
                              : 'Delivered'
                            : ar
                              ? 'تم الإرسال'
                              : 'Sent'}
                      </span>
                    )}
                  {message.failed && (
                    <div className="chat-failed" role="status">
                      {ar ? 'تعذر الإرسال' : 'Could not send'}{' '}
                      {!message.permanent && (
                        <button onClick={() => performSend(message)}>
                          {ar ? 'إعادة المحاولة' : 'Retry'}
                        </button>
                      )}
                    </div>
                  )}
                </article>
              </MessageActions>
            </div>
          ))}
          <div ref={endRef} />
        </div>
        {showLatest && (
          <button
            className="profile-button"
            onClick={() => {
              nearBottom.current = true
              setShowLatest(false)
              endRef.current?.scrollIntoView({ block: 'nearest' })
            }}
          >
            {ar ? 'أحدث الرسائل' : 'Latest messages'}
          </button>
        )}
        {pendingIncoming && (
          <div className="chat-request">
            <p>
              {ar
                ? 'اقبل طلب الرسالة لمتابعة المحادثة.'
                : 'Accept this message request to continue the conversation.'}
            </p>
            <button
              className="profile-primary"
              disabled={busy}
              onClick={() => decide('accept')}
            >
              {ar ? 'قبول' : 'Accept'}
            </button>
            <button
              className="profile-button"
              disabled={busy}
              onClick={() => decide('decline')}
            >
              {ar ? 'رفض' : 'Decline'}
            </button>
          </div>
        )}
        {thread?.status === 'pending' && !pendingIncoming && (
          <p>
            {ar
              ? 'في انتظار قبول طلب الرسالة.'
              : 'Waiting for your message request to be accepted.'}
          </p>
        )}
        {latest?.blocked && (
          <p>
            {ar
              ? 'المراسلة غير متاحة بسبب الحظر.'
              : 'Messaging is unavailable because of a block.'}
          </p>
        )}
        {peer &&
          !canSend &&
          thread?.status !== 'pending' &&
          !latest?.blocked && (
            <p className="text-muted">
              {ar
                ? 'المراسلة غير متاحة لهذا الحساب.'
                : 'Messaging is unavailable for this account.'}
            </p>
          )}
        {canSend && (
          <form className="chat-composer" onSubmit={send}>
            <label className="sr-only" htmlFor="chat-message">
              {ar ? 'رسالتك' : 'Your message'}
            </label>
            <textarea
              id="chat-message"
              dir="auto"
              value={text}
              maxLength={10000}
              rows={3}
              onChange={(event) => setText(event.target.value)}
              placeholder={ar ? 'اكتب رسالة…' : 'Write a message…'}
              onKeyDown={(e) => {
                if (
                  e.key === 'Enter' &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing &&
                  window.matchMedia('(pointer:fine)').matches
                ) {
                  e.preventDefault()
                  e.currentTarget.form.requestSubmit()
                }
              }}
              disabled={!thread && outstanding}
            />
            <button
              className="profile-primary"
              disabled={!text.trim() || (!thread && outstanding)}
            >
              {ar ? 'إرسال' : 'Send'}
            </button>
          </form>
        )}
        {themeOpen && (
          <ProfileDialog
            title={ar ? 'خلفية المحادثة' : 'Chat backdrop'}
            onClose={() => setThemeOpen(false)}
          >
            <button
              className="profile-button"
              disabled={busy}
              onClick={() => changeTheme('')}
            >
              {ar ? 'خلفية Scout' : 'Scout default'}
            </button>
            <MediaPicker
              backdrop
              disabled={busy}
              onSelect={(m) => changeTheme(m.backdrop_path)}
            />
            {error && <p role="alert">{error}</p>}
          </ProfileDialog>
        )}
        {action && (
          <ProfileDialog
            title={
              action.kind === 'edit'
                ? ar
                  ? 'تعديل الرسالة'
                  : 'Edit message'
                : ar
                  ? 'حذف لدى الجميع؟'
                  : 'Delete for everyone?'
            }
            onClose={() => setAction(null)}
          >
            {action.kind === 'edit' && (
              <textarea
                value={editText}
                maxLength={10000}
                onChange={(e) => setEditText(e.target.value)}
                aria-label={ar ? 'الرسالة' : 'Message'}
              />
            )}
            <button
              className="profile-primary"
              disabled={busy || (action.kind === 'edit' && !editText.trim())}
              onClick={updateMessage}
            >
              {action.kind === 'edit'
                ? ar
                  ? 'حفظ'
                  : 'Save'
                : ar
                  ? 'حذف'
                  : 'Delete'}
            </button>
            {error && <p role="alert">{error}</p>}
          </ProfileDialog>
        )}
        {reportId && (
          <ReportDialog
            kind="messages"
            targetId={reportId}
            targetLabel={peer?.username || peer?.name || ''}
            ar={ar}
            onClose={() => setReportId(null)}
          />
        )}
        {error && !reportId && <p role="alert">{error}</p>}
      </div>
    </section>
  )
}
