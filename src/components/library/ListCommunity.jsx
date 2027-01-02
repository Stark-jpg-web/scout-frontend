import { useEffect, useId, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { scoutRequest } from '../../services/scoutApi'
import { sessionKey } from '../../hooks/useSession'
import ReportDialog from '../account/ReportDialog'
import UserIdentity from '../account/UserIdentity'
import MentionInput, { MentionText } from './MentionInput'
import LoadingSkeleton from '../ui/LoadingSkeleton'

function patchListRating(data, id, fields) {
  if (!data) return data
  if (data.list && String(data.list._id) === String(id))
    return { ...data, list: { ...data.list, ...fields } }
  if (data.items)
    return {
      ...data,
      items: data.items.map((item) =>
        String(item._id) === String(id) ? { ...item, ...fields } : item
      ),
    }
  if (data.comments) return { ...data, ...fields }
  return data
}
const ratingFields = (data) => ({
  ratingAverage: data.ratingAverage ?? data.average ?? 0,
  ratingCount: data.ratingCount ?? data.count ?? 0,
  myRating: data.myRating ?? data.mine ?? null,
})
function PageButtons({ page, more, setPage, L }) {
  return (
    (page > 1 || more) && (
      <div className="scout-list-actions">
        <button
          className="profile-button"
          disabled={page === 1}
          onClick={() => setPage(page - 1)}
        >
          {L('Previous', 'السابق')}
        </button>
        <span>{page}</span>
        <button
          className="profile-button"
          disabled={!more}
          onClick={() => setPage(page + 1)}
        >
          {L('Next', 'التالي')}
        </button>
      </div>
    )
  )
}
function Composer({
  id,
  L,
  ar,
  value,
  setValue,
  submit,
  busy,
  label,
  allowEmpty = false,
  button,
  spoiler,
  setSpoiler,
  error,
}) {
  const errorId = useId()
  return (
    <form
      className="profile-stack"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <label className="profile-field">
        {label}
        <MentionInput
          listId={id}
          ar={ar}
          value={value}
          onChange={setValue}
          rows={3}
          disabled={busy}
          dir="auto"
          aria-invalid={!!error}
          aria-describedby={error ? errorId : undefined}
          placeholder={L(
            'What do you think of this list?',
            'إيه رأيك في اختيارات القائمة دي؟'
          )}
        />
      </label>
      {error && (
        <p id={errorId} role="alert" className="text-red-500 text-sm">
          {error}
        </p>
      )}
      <div className="flex flex-wrap justify-between items-center gap-3">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={spoiler}
            onChange={(e) => setSpoiler(e.target.checked)}
            disabled={busy}
          />
          {L('Contains spoilers', 'يحتوي على حرق')}
        </label>
        <button
          className="profile-primary"
          disabled={busy || (!allowEmpty && !value.trim())}
        >
          {busy ? L('Saving…', 'جارٍ الحفظ…') : button}
        </button>
      </div>
    </form>
  )
}
function Comment({
  comment,
  id,
  user,
  L,
  ar,
  refresh,
  nested = false,
  target,
  location,
  onReply,
}) {
  const client = useQueryClient()
  const [open, setOpen] = useState(null)
  const [page, setPage] = useState(1)
  const [draft, setDraft] = useState('')
  const [replyTo, setReplyTo] = useState(null)
  const [spoiler, setSpoiler] = useState(false)
  const [editing, setEditing] = useState(false)
  const [edit, setEdit] = useState(comment.content || '')
  const [editSpoiler, setEditSpoiler] = useState(!!comment.containsSpoilers)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [report, setReport] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const retry = useRef(null)
  const ref = useRef(null)
  const own = user && String(comment.user?._id) === String(user._id)
  const autoOpen =
    !nested && location?.parent === String(comment._id) && !!location.replyPage
  const currentPage = autoOpen && open === null ? location.replyPage : page
  const shown = open ?? autoOpen
  const replies = useQuery({
    queryKey: [
      'lists',
      user?._id || 'guest',
      'thread',
      id,
      comment._id,
      currentPage,
    ],
    queryFn: ({ signal }) =>
      scoutRequest(
        `/lists/${id}/community?parent=${comment._id}&page=${currentPage}`,
        { signal }
      ).then((r) => r.data),
    enabled: !nested && shown,
  })
  useEffect(() => {
    if (target !== String(comment._id)) return
    ref.current?.scrollIntoView?.({ block: 'center' })
    ref.current?.focus({ preventScroll: true })
    const el = ref.current
    el?.classList.add('list-comment-highlight')
    const timer = setTimeout(
      () => el?.classList.remove('list-comment-highlight'),
      1500
    )
    return () => clearTimeout(timer)
  }, [target, comment._id])
  async function act(fn) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await fn()
      await refresh()
    } catch {
      setError(
        L('Could not save. Please try again.', 'تعذر الحفظ. حاول مرة أخرى.')
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <article
      ref={ref}
      tabIndex={-1}
      id={'list-comment-' + comment._id}
      className="community-comment list-thread-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <UserIdentity user={comment.user} />
        {comment.isReview && comment.rating != null && (
          <strong className="text-primary">★ {comment.rating}/10</strong>
        )}
      </div>
      <time className="text-xs text-muted" dateTime={comment.createdAt}>
        {new Date(comment.createdAt).toLocaleDateString(ar ? 'ar-EG' : 'en-US')}
      </time>
      {comment.deletedAt ? (
        <p className="text-muted">
          {L('This comment was removed.', 'تم حذف هذا التعليق.')}
        </p>
      ) : editing ? (
        <Composer
          id={id}
          L={L}
          ar={ar}
          value={edit}
          setValue={setEdit}
          spoiler={editSpoiler}
          setSpoiler={setEditSpoiler}
          busy={busy}
          label={L('Edit comment', 'تعديل التعليق')}
          button={L('Save', 'حفظ')}
          allowEmpty={comment.isReview}
          error={error}
          submit={() =>
            act(async () => {
              await scoutRequest(`/lists/${id}/comments/${comment._id}`, {
                method: 'PATCH',
                body: { content: edit, containsSpoilers: editSpoiler },
              })
              setEditing(false)
            })
          }
        />
      ) : comment.containsSpoilers ? (
        <details className="community-spoiler">
          <summary>{L('Reveal spoilers', 'إظهار الحرق')}</summary>
          <p dir="auto" className="whitespace-pre-wrap">
            <MentionText
              content={comment.content}
              mentions={comment.mentions}
            />
          </p>
        </details>
      ) : (
        <p dir="auto" className="whitespace-pre-wrap break-words">
          <MentionText content={comment.content} mentions={comment.mentions} />
        </p>
      )}
      {!comment.deletedAt && (
        <div className="community-reactions">
          {[
            ['like', '👍', 'Helpful', 'مفيد'],
            ['love', '❤️', 'Love', 'أحببته'],
            ['funny', '😂', 'Funny', 'مضحك'],
            ['surprised', '🤯', 'Surprised', 'مذهل'],
            ['dislike', '👎', 'Disagree', 'لا أتفق'],
          ].map(([kind, icon, en, a]) => (
            <button
              type="button"
              className="community-reaction"
              key={kind}
              disabled={!user || busy}
              aria-label={L(en, a)}
              aria-pressed={comment.viewerReaction === kind}
              onClick={() =>
                act(() =>
                  scoutRequest(
                    `/lists/${id}/comments/${comment._id}/reactions`,
                    {
                      method: 'POST',
                      body: {
                        reaction: kind,
                        active: comment.viewerReaction !== kind,
                      },
                    }
                  )
                )
              }
            >
              {icon} {comment.reactions?.[kind] || 0}
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        {!nested && (
          <button
            className="profile-text-button"
            onClick={() => {
              setOpen(!shown)
              setPage(currentPage)
            }}
          >
            {shown ? L('Hide replies', 'إخفاء الردود') : L('Replies', 'الردود')}
          </button>
        )}
        {!comment.deletedAt && user && (
          <button
            className="profile-text-button"
            onClick={() => {
              if (nested) {
                onReply?.(comment)
              } else {
                setOpen(true)
                setPage(currentPage)
                setReplyTo(null)
                retry.current = null
                setDraft(
                  comment.user?.username
                    ? '@' + comment.user.username + ' '
                    : ''
                )
              }
            }}
          >
            {L('Reply', 'رد')}
          </button>
        )}
        {!comment.deletedAt && own && (
          <button
            className="profile-text-button"
            onClick={() => setEditing(!editing)}
          >
            {editing ? L('Cancel', 'إلغاء') : L('Edit', 'تعديل')}
          </button>
        )}
        {!comment.deletedAt && own && (
          <button
            className="profile-text-button"
            onClick={() => setConfirm(!confirm)}
          >
            {L('Delete', 'حذف')}
          </button>
        )}
        {!comment.deletedAt && !own && user && (
          <button
            className="profile-text-button"
            onClick={() => setReport(true)}
          >
            {L('Report', 'إبلاغ')}
          </button>
        )}
        <button
          className="profile-text-button"
          onClick={() => {
            const link = new URL(location?.href || window.location.href)
            link.searchParams.set(
              'comment',
              nested ? comment.parent : comment._id
            )
            if (nested) link.searchParams.set('reply', comment._id)
            else link.searchParams.delete('reply')
            navigator.clipboard
              ?.writeText(link.href)
              .catch(() =>
                setError(L('Unable to copy link', 'تعذر نسخ الرابط'))
              )
          }}
        >
          {L('Copy link', 'نسخ الرابط')}
        </button>
      </div>
      {confirm && (
        <div className="flex flex-wrap items-center gap-2">
          <span>{L('Remove this post?', 'حذف هذا التعليق؟')}</span>
          <button className="profile-button" onClick={() => setConfirm(false)}>
            {L('Cancel', 'إلغاء')}
          </button>
          <button
            className="profile-primary"
            disabled={busy}
            onClick={() =>
              act(async () => {
                await scoutRequest(`/lists/${id}/comments/${comment._id}`, {
                  method: 'DELETE',
                })
                setConfirm(false)
              })
            }
          >
            {L('Delete', 'حذف')}
          </button>
        </div>
      )}
      {error && !editing && (
        <p role="alert" className="text-red-500 text-sm">
          {error}
        </p>
      )}
      {!nested && shown && (
        <div className="list-replies profile-stack">
          {replies.isPending && <LoadingSkeleton variant="rows" />}
          {replies.isError && (
            <button
              className="profile-button"
              onClick={() => replies.refetch()}
            >
              {L('Retry', 'إعادة المحاولة')}
            </button>
          )}
          {replies.data?.comments?.map((c) => (
            <Comment
              key={c._id}
              comment={c}
              id={id}
              L={L}
              ar={ar}
              user={user}
              refresh={refresh}
              nested
              target={target}
              location={location}
              onReply={(item) => {
                setReplyTo(item._id)
                retry.current = null
                setDraft(
                  item.user?.username ? '@' + item.user.username + ' ' : ''
                )
              }}
            />
          ))}
          <PageButtons
            page={currentPage}
            more={replies.data?.hasMore}
            setPage={(value) => {
              setOpen(true)
              setPage(value)
            }}
            L={L}
          />
          {user && !comment.deletedAt && (
            <Composer
              id={id}
              L={L}
              ar={ar}
              value={draft}
              setValue={(value) => {
                retry.current = null
                setDraft(value)
              }}
              spoiler={spoiler}
              setSpoiler={setSpoiler}
              busy={busy}
              label={L('Write a reply', 'اكتب ردًا')}
              button={L('Reply', 'رد')}
              submit={() =>
                act(async () => {
                  retry.current ||= crypto.randomUUID()
                  const r = await scoutRequest(`/lists/${id}/comments`, {
                    method: 'POST',
                    body: {
                      content: draft,
                      parent: comment._id,
                      replyToReplyId: replyTo || undefined,
                      clientId: retry.current,
                      containsSpoilers: spoiler,
                    },
                  })
                  retry.current = null
                  setDraft('')
                  setReplyTo(null)
                  setSpoiler(false)
                  if (
                    client.getQueryData(sessionKey)?._id === user._id &&
                    !replies.data?.hasMore
                  )
                    client.setQueryData(
                      [
                        'lists',
                        user._id,
                        'thread',
                        id,
                        comment._id,
                        currentPage,
                      ],
                      (old) =>
                        old
                          ? {
                              ...old,
                              comments: [
                                ...old.comments.filter(
                                  (c) => c._id !== r.data.comment._id
                                ),
                                r.data.comment,
                              ],
                            }
                          : old
                    )
                })
              }
            />
          )}
        </div>
      )}
      {report && (
        <ReportDialog
          kind="list_comments"
          targetId={comment._id}
          targetLabel={comment.user?.username || ''}
          ar={ar}
          onClose={() => setReport(false)}
        />
      )}
    </article>
  )
}
export default function ListCommunity({ id, ownerId, user, L, ar }) {
  const client = useQueryClient()
  const [params, setParams] = useSearchParams()
  const [page, setPage] = useState(1)
  const [content, setContent] = useState('')
  const [spoiler, setSpoiler] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [scoreDraft, setScoreDraft] = useState(undefined)
  const [mode, setMode] = useState('comment')
  const retry = useRef(null)
  const viewer = user?._id || 'guest'
  const target = params.get('reply') || params.get('comment')
  const locator = useQuery({
    queryKey: ['lists', viewer, 'locate', id, target],
    queryFn: ({ signal }) =>
      scoutRequest(`/lists/${id}/comments/${target}/location`, { signal }).then(
        (r) => r.data
      ),
    enabled: !!target,
  })
  const displayedPage = locator.data?.page || page
  const key = ['lists', viewer, 'community', id, displayedPage]
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) =>
      scoutRequest(`/lists/${id}/community?page=${displayedPage}`, {
        signal,
      }).then((r) => r.data),
  })
  const own = !!user && String(ownerId) === String(user._id)
  const rating = scoreDraft === undefined ? query.data?.myRating : scoreDraft
  const refresh = () =>
    client.invalidateQueries({ queryKey: ['lists', viewer] })
  const sameSession = () => {
    const session = client.getQueryData(sessionKey)
    return session === undefined || session?._id === user?._id
  }
  async function send(action, value) {
    if (busy) return
    setBusy(true)
    setError('')
    const previous = scoreDraft
    if (action === 'rating') setScoreDraft(value)
    try {
      await client.cancelQueries({ queryKey: ['lists', viewer] })
      retry.current ||= crypto.randomUUID()
      const result = await scoutRequest(
        `/lists/${id}/${action === 'comment' ? 'comments' : action}`,
        {
          method: action === 'comment' ? 'POST' : 'PUT',
          body:
            action === 'rating'
              ? { rating: value }
              : {
                  content,
                  containsSpoilers: spoiler,
                  clientId: retry.current,
                  ...(action === 'review' ? { rating } : {}),
                },
        }
      )
      if (!sameSession()) return
      const data = result.data
      if (action !== 'comment') {
        const fields = ratingFields(data)
        client.setQueriesData(
          {
            predicate: (q) =>
              q.queryKey[0] === 'lists' &&
              q.queryKey[1] === viewer &&
              (q.queryKey.length === 3 ||
                (['community', 'thread'].includes(q.queryKey[2]) &&
                  q.queryKey[3] === id)),
          },
          (old) => patchListRating(old, id, fields)
        )
        setScoreDraft(undefined)
      }
      if (data.comment) {
        const confirmed = {
          ...data.comment,
          ...(action === 'review' ? { rating: data.myRating } : {}),
        }
        client.setQueryData(key, (old) =>
          old
            ? {
                ...old,
                comments: [
                  confirmed,
                  ...old.comments.filter((c) => c._id !== confirmed._id),
                ],
              }
            : old
        )
        setContent('')
        setSpoiler(false)
        retry.current = null
        const next = new URLSearchParams(params)
        next.set('comment', data.comment._id)
        next.delete('reply')
        setParams(next, { replace: true })
      }
      void refresh()
    } catch {
      if (sameSession()) {
        setScoreDraft(previous)
        setError(
          L(
            'Unable to save. Your changes are still here. Please retry.',
            'تعذر الحفظ. حاول مرة أخرى، لم نفقد مسودتك.'
          )
        )
      }
    } finally {
      setBusy(false)
    }
  }
  return (
    <section
      id="list-discussion"
      className="community-panel list-community"
      aria-labelledby="list-community-title"
    >
      <div className="profile-section-heading">
        <h2 id="list-community-title" className="text-xl font-bold">
          {L('Discussion & reviews', 'النقاش والمراجعات')}
        </h2>
        <p className="text-sm text-muted" aria-live="polite">
          {query.data?.ratingCount
            ? `★ ${query.data.ratingAverage.toFixed(1)}/10 · ${query.data.ratingCount} ${L('ratings', 'تقييمات')}`
            : L('No ratings yet', 'لا توجد تقييمات بعد')}
        </p>
      </div>
      {query.isPending && <LoadingSkeleton variant="rows" />}
      {query.isError && (
        <button className="profile-button" onClick={() => query.refetch()}>
          {L('Retry', 'إعادة المحاولة')}
        </button>
      )}
      {locator.isError && (
        <p role="status">
          {L('This post is unavailable.', 'هذا التعليق غير متاح.')}
        </p>
      )}
      {user && query.isSuccess && (
        <>
          {!own && (
            <fieldset className="community-rating" disabled={busy}>
              <legend>{L('Your rating', 'تقييمك')}</legend>
              <div
                className="flex flex-wrap gap-1"
                role="group"
                aria-label={L(
                  'Rate this list from 1 to 10',
                  'قيّم القائمة من ١ إلى ١٠'
                )}
              >
                {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                  <button
                    type="button"
                    key={n}
                    aria-label={L(`Rate ${n} out of 10`, `تقييم ${n} من ١٠`)}
                    aria-pressed={rating === n}
                    className={n <= rating ? 'is-filled' : ''}
                    onClick={() => send('rating', n)}
                  >
                    ★<small>{n}</small>
                  </button>
                ))}
              </div>
              {rating > 0 && (
                <button
                  className="profile-text-button"
                  onClick={() => send('rating', null)}
                >
                  {L('Clear rating', 'مسح التقييم')}
                </button>
              )}
            </fieldset>
          )}
          {!own && (
            <div className="scout-list-actions">
              <button
                className={
                  mode === 'comment' ? 'profile-primary' : 'profile-button'
                }
                onClick={() => setMode('comment')}
                aria-pressed={mode === 'comment'}
              >
                {L('Comment', 'تعليق')}
              </button>
              <button
                className={
                  mode === 'review' ? 'profile-primary' : 'profile-button'
                }
                aria-pressed={mode === 'review'}
                onClick={() => setMode('review')}
              >
                {L('Review', 'مراجعة')}
              </button>
            </div>
          )}
          {!own && (
            <Composer
              id={id}
              L={L}
              ar={ar}
              value={content}
              setValue={(v) => {
                retry.current = null
                setContent(v)
              }}
              spoiler={spoiler}
              setSpoiler={setSpoiler}
              busy={busy}
              error={error}
              allowEmpty={mode === 'review' && !!rating}
              label={
                mode === 'review'
                  ? L('Your review', 'مراجعتك')
                  : L('Leave a comment', 'اترك تعليقاً')
              }
              button={
                mode === 'review'
                  ? L('Publish review', 'نشر المراجعة')
                  : L('Post comment', 'نشر التعليق')
              }
              submit={() => {
                if (mode === 'review' && !rating) {
                  setError(L('Choose a rating first.', 'اختر تقييمًا أولًا.'))
                  return
                }
                send(mode)
              }}
            />
          )}
          {own && (
            <p className="text-muted">
              {L(
                'You created this list. You can reply to reviews and comments.',
                'أنشأت هذه القائمة. يمكنك الرد على المراجعات والتعليقات.'
              )}
            </p>
          )}
        </>
      )}
      {!user && (
        <Link className="profile-text-button" to="/login">
          {L(
            'Sign in to join the discussion',
            'سجّل الدخول للمشاركة في النقاش'
          )}
        </Link>
      )}
      {query.data?.comments?.map((c) => (
        <Comment
          key={c._id}
          comment={c}
          id={id}
          user={user}
          ar={ar}
          L={L}
          refresh={refresh}
          target={target}
          location={locator.data}
        />
      ))}
      {query.data?.comments?.length === 0 && (
        <p className="text-muted">
          {L('No comments yet.', 'لا توجد تعليقات بعد.')}
        </p>
      )}
      <PageButtons
        page={displayedPage}
        more={query.data?.hasMore}
        L={L}
        setPage={(n) => {
          const next = new URLSearchParams(params)
          next.delete('comment')
          next.delete('reply')
          setParams(next, { replace: true })
          setPage(n)
        }}
      />
    </section>
  )
}
