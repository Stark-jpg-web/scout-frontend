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
import { avatarUrl } from '../services/profileApi'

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
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [reportId, setReportId] = useState(null)
  const retry = useRef(null)
  const endRef = useRef(null)
  const historyRef = useRef(null)
  const nearBottom = useRef(true)
  const [showLatest, setShowLatest] = useState(false)
  const acknowledgedRead = useRef(0)
  const navigate = useNavigate()
  const client = useQueryClient()
  const { status } = useMessaging()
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
    queryKey: [...prefix, 'history', threadId],
    queryFn: ({ pageParam, signal }) =>
      scoutRequest(
        `/messaging/${threadId}/messages${pageParam ? '?before=' + pageParam : ''}`,
        { signal }
      ).then((r) => r.data),
    initialPageParam: null,
    getNextPageParam: (last) => (last.hasMore ? last.items[0]?.seq : undefined),
    enabled: !!threadId,
    staleTime: 0,
  })
  const latest = history.data?.pages[0]
  const peer = latest?.peer || peerQuery.data?.peer
  const thread = latest?.thread || peerQuery.data?.thread
  const items =
    history.data?.pages
      .slice()
      .reverse()
      .flatMap((p) => p.items) || []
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
  }, [lastSeq, threadId])
  const refresh = () => client.invalidateQueries({ queryKey: prefix })
  const send = async (event) => {
    event.preventDefault()
    if (busy || !text.trim() || !peer) return
    setBusy(true)
    setError('')
    const payload = text
    if (
      !retry.current ||
      retry.current.text !== payload ||
      retry.current.recipient !== peer._id
    )
      retry.current = {
        text: payload,
        recipient: peer._id,
        clientId: crypto.randomUUID(),
      }
    try {
      const result = await scoutRequest('/messaging/send', {
        method: 'POST',
        body: retry.current,
      })
      retry.current = null
      setText('')
      nearBottom.current = true
      navigate('/messages/' + result.data.thread._id, { replace: true })
      await refresh()
    } catch (e) {
      setError(
        ar
          ? e.status === 403
            ? 'المراسلة غير متاحة لهذا الحساب.'
            : 'تعذر إرسال الرسالة. يمكنك إعادة المحاولة.'
          : e.message
      )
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
    <section className="chat-shell" dir={ar ? 'rtl' : 'ltr'}>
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
                  : 'Inbox'}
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
            <span>
              {item.peer?.firstName ||
                item.peer?.username ||
                item.peer?.name ||
                (ar ? 'حساب غير متاح' : 'Unavailable account')}{' '}
              <bdi className="text-muted">
                @{item.peer?.username || item.peer?.name}
              </bdi>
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
        {peer && (
          <header className="chat-heading">
            {avatarUrl(peer.avatar?.url) && (
              <img
                className="chat-avatar"
                src={avatarUrl(peer.avatar.url)}
                alt=""
              />
            )}
            <Link to={'/u/' + (peer.username || peer._id)}>
              {peer.firstName || peer.username || peer.name}{' '}
              <bdi>@{peer.username || peer.name}</bdi>
            </Link>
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
          className="chat-history"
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
              onClick={() => history.fetchNextPage()}
            >
              {ar ? 'رسائل أقدم' : 'Older messages'}
            </button>
          )}
          {items.map((message) => (
            <article
              className={
                'chat-message ' + (message.sender === user._id ? 'own' : '')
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
              {message.sender !== user._id && !message.deletedAt && (
                <button
                  className="chat-report"
                  onClick={() => setReportId(message._id)}
                >
                  {ar ? 'إبلاغ' : 'Report'}
                </button>
              )}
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
              {message.sender === user._id && (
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
            </article>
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
              disabled={busy}
            />
            <button className="profile-primary" disabled={busy || !text.trim()}>
              {busy
                ? ar
                  ? 'جارٍ الإرسال…'
                  : 'Sending…'
                : ar
                  ? 'إرسال'
                  : 'Send'}
            </button>
          </form>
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
