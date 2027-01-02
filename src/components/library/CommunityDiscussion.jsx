import LoadingSkeleton from '../ui/LoadingSkeleton'
import MentionInput, { MentionText } from './MentionInput'
import BadgePill from '../account/BadgePill'
import { requireAccount } from '../../utils/requireAccount'
import { useState, useEffect, useRef } from 'react'
import ShareButton from '../ui/ShareButton'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useSession, sessionKey } from '../../hooks/useSession'
import { notifyMedia } from '../../utils/notifyMedia'
import {
  useEpisodeRating,
  episodeApiPath,
  discussionPath,
} from '../../hooks/useEpisodeRatings'
import useLibrary from '../../hooks/useLibrary'
import useStore from '../../store/useStore'
import { getMediaType, mediaKey } from '../../utils/mediaIdentity'
import { scoutRequest } from '../../services/scoutApi'
import { avatarUrl } from '../../services/profileApi'
import ProfileDialog from '../account/ProfileDialog'
import ReportDialog from '../account/ReportDialog'

const reactions = [
  ['like', '👍', 'Helpful', 'مفيد'],
  ['love', '❤️', 'Love', 'أحببته'],
  ['funny', '😂', 'Funny', 'مضحك'],
  ['surprised', '🤯', 'Mind blown', 'مذهل'],
  ['dislike', '👎', 'Disagree', 'لا أتفق'],
]

function SignInPrompt({ ar }) {
  return (
    <div className="community-account-prompt">
      <span>
        {ar
          ? 'انضم للنقاش. التقييم والرد والتفاعل متاح للأعضاء.'
          : 'Join the conversation. Sign in to rate, reply and react.'}
      </span>
      <Link className="profile-primary" to="/signup">
        {ar ? 'حساب مجاني' : 'Join for free'}
      </Link>
      <Link className="profile-text-button" to="/login">
        {ar ? 'تسجيل الدخول' : 'Log in'}
      </Link>
    </div>
  )
}

function CommentCard(props) {
  if (props.comment.blocked)
    return (
      <details className="community-spoiler">
        <summary>
          {props.ar ? 'مستخدم محظور' : 'Blocked user'} (@
          {props.comment.user?.username}) ·{' '}
          {props.ar ? 'إظهار التقييم والتعليق' : 'Reveal rating and comment'}
        </summary>
        <CommentBody {...props} />
      </details>
    )
  return <CommentBody {...props} />
}

function CommentBody({
  comment,
  media,
  user,
  ar,
  refresh,
  reply = false,
  onReply,
}) {
  const cache = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(comment.content || '')
  const [spoiler, setSpoiler] = useState(!!comment.containsSpoilers)
  const [repliesExpanded, setShowReplies] = useState(null)
  const [replyText, setReplyText] = useState('')
  const [pendingReply, setPendingReply] = useState(null)
  const [replyTarget, setReplyTarget] = useState(null)
  const replyInput = useRef(null)
  const retryId = useRef(null)
  const [replySpoiler, setReplySpoiler] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [moderating, setModerating] = useState(false)
  const [searchParams] = useSearchParams()
  const hold = useRef(null)
  const [shareMenu, setShareMenu] = useState(false)
  const [reporting, setReporting] = useState(false)
  const [highlightActive, setHighlightActive] = useState(false)
  const scrolledRef = useRef(false)
  const kind = reply ? 'replies' : 'reviews'
  const targetReply = searchParams.get('reply')
  const targetId = targetReply || searchParams.get('comment')
  const isTarget = targetId === comment._id
  const showReplies =
    repliesExpanded ??
    (!reply && searchParams.get('comment') === comment._id && !!targetReply)
  useEffect(() => () => clearTimeout(hold.current), [])
  const author = comment.user
  const mine = user && String(user._id) === String(author?._id)
  const canModerate =
    user && !mine && ['admin', 'moderator', 'owner'].includes(user.role)
  const moderationLabel = reply
    ? ar
      ? 'حذف الرد'
      : 'Delete reply'
    : ar
      ? 'حذف التعليق'
      : 'Delete comment'
  const name =
    author?.firstName || author?.username || (ar ? 'عضو Scout' : 'Scout member')
  const title = media.title || media.name || comment.mediaTitle || ''
  const replies = useInfiniteQuery({
    queryKey: [
      'discussions',
      getMediaType(media),
      media.id,
      'replies',
      comment._id,
      user?._id || 'guest',
    ],
    queryFn: ({ pageParam, signal }) =>
      scoutRequest(
        `/discussions/reviews/${comment._id}/replies?page=${pageParam}`,
        { signal }
      ).then((r) => r.data),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
    enabled: !reply && showReplies,
  })
  useEffect(() => {
    if (
      showReplies &&
      replies.data &&
      replies.hasNextPage &&
      !replies.isFetching &&
      targetReply &&
      !replies.data.pages.some((p) =>
        p.comments.some((c) => c._id === targetReply)
      )
    )
      replies.fetchNextPage()
  }, [showReplies, replies, targetReply])
  useEffect(() => {
    if (!isTarget) {
      scrolledRef.current = false
      return
    }
    if (scrolledRef.current) return
    const node = document.getElementById('comment-' + comment._id)
    if (!node) return
    const raf = window.requestAnimationFrame(() => {
      node.scrollIntoView({ block: 'center', behavior: 'instant' })
      node.focus({ preventScroll: true })
      scrolledRef.current = true
      setHighlightActive(true)
    })
    return () => window.cancelAnimationFrame(raf)
  }, [isTarget, reply, comment._id])
  const act = async (task) => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await task()
      void refresh()
    } catch (err) {
      setError(ar ? 'تعذر إتمام الطلب. حاول مجدداً.' : err.message)
    } finally {
      setBusy(false)
    }
  }
  const react = async (reaction) => {
    if (!user) return requireAccount('reaction')
    if (busy) return
    setBusy(true)
    const active = comment.viewerReaction !== reaction
    const next = { ...comment.reactions }
    if (comment.viewerReaction)
      next[comment.viewerReaction] = Math.max(
        0,
        (next[comment.viewerReaction] || 0) - 1
      )
    if (active) next[reaction] = (next[reaction] || 0) + 1
    const prefix = ['discussions', getMediaType(media), media.id]
    const patch = (fields) => {
      for (const [key, data] of cache.getQueriesData({ queryKey: prefix })) {
        if (!data?.pages) continue
        cache.setQueryData(
          key,
          (old) =>
            old && {
              ...old,
              pages: old.pages.map((page) => ({
                ...page,
                comments: page.comments.map((item) =>
                  item._id === comment._id ? { ...item, ...fields } : item
                ),
              })),
            }
        )
      }
    }
    await cache.cancelQueries({ queryKey: prefix })
    patch({ reactions: next, viewerReaction: active ? reaction : null })
    try {
      await scoutRequest(`/discussions/${kind}/${comment._id}/reactions`, {
        method: 'POST',
        body: { reaction, active },
      })
    } catch {
      if (cache.getQueryData(sessionKey)?._id === user._id) {
        patch({
          reactions: comment.reactions,
          viewerReaction: comment.viewerReaction,
        })
        notifyMedia('actionFailed', null, 'error', user._id)
      }
    } finally {
      if (cache.getQueryData(sessionKey)?._id === user._id)
        void cache.invalidateQueries({ queryKey: prefix })
      setBusy(false)
    }
  }
  return (
    <article
      id={'comment-' + comment._id}
      tabIndex={-1}
      onAnimationEnd={(event) => {
        if (
          event.target === event.currentTarget &&
          event.animationName === 'comment-highlight-fade'
        )
          setHighlightActive(false)
      }}
      onPointerDown={(event) => {
        if (
          event.pointerType !== 'mouse' &&
          !event.target.closest('button,a,textarea,input,summary')
        )
          hold.current = setTimeout(() => setShareMenu(true), 550)
      }}
      onPointerUp={() => clearTimeout(hold.current)}
      onPointerCancel={() => clearTimeout(hold.current)}
      onPointerMove={() => clearTimeout(hold.current)}
      className={`community-comment ${reply ? 'community-reply' : ''} ${highlightActive && isTarget ? 'comment-target' : ''}`}
    >
      {comment.deleted ? (
        <p className="text-muted text-sm">
          {comment.removedByModeration
            ? ar
              ? 'أزالت الإدارة هذا التعليق.'
              : 'Removed by moderation.'
            : ar
              ? 'تم حذف هذا التعليق.'
              : 'This comment was removed.'}
        </p>
      ) : (
        <>
          <header className="flex items-start gap-3">
            <Link
              to={
                author?.username
                  ? `/u/${encodeURIComponent(/^[a-z0-9_]{3,30}$/.test(author.username) ? author.username : author._id)}`
                  : '#'
              }
              className="community-author"
              aria-label={ar ? `ملف ${name}` : `${name}’s profile`}
            >
              {avatarUrl(author?.avatar?.url) ? (
                <img src={avatarUrl(author.avatar.url)} alt="" loading="lazy" />
              ) : (
                <span>{name.slice(0, 1)}</span>
              )}
            </Link>
            <div className="min-w-0 flex-1">
              <div className="community-identity">
                <Link
                  className="font-semibold text-sm hover:text-primary"
                  to={
                    author?.username
                      ? `/u/${encodeURIComponent(/^[a-z0-9_]{3,30}$/.test(author.username) ? author.username : author._id)}`
                      : '#'
                  }
                >
                  {name}
                </Link>
                {author?.username && (
                  <bdi dir="ltr" className="text-muted text-xs">
                    @{author.username}
                  </bdi>
                )}
              </div>
              <BadgePill badge={author?.badge} />
              <div className="text-xs text-muted mt-1">
                <time dateTime={comment.createdAt}>
                  {comment.createdAt
                    ? new Date(comment.createdAt).toLocaleString(
                        ar ? 'ar-EG' : 'en-US',
                        { dateStyle: 'medium', timeStyle: 'short' }
                      )
                    : ''}
                </time>
                {comment.updatedAt &&
                  new Date(comment.updatedAt) - new Date(comment.createdAt) >
                    1500 && <span> · {ar ? 'معدّل' : 'edited'}</span>}
              </div>
            </div>
            {comment.rating > 0 && !reply && (
              <strong className="text-primary text-sm">
                ★ {comment.rating}/10
              </strong>
            )}
          </header>
          {!reply && title && (
            <Link
              to={discussionPath(media, getMediaType(media))}
              className="community-media-title"
            >
              🎬 {title}
            </Link>
          )}
          {editing ? (
            <form
              className="profile-stack"
              onSubmit={(event) => {
                event.preventDefault()
                act(async () => {
                  await scoutRequest(`/discussions/${kind}/${comment._id}`, {
                    method: 'PATCH',
                    body: { content: text, containsSpoilers: spoiler },
                  })
                  setEditing(false)
                })
              }}
            >
              <label className="profile-field">
                {ar ? 'تعديل التعليق' : 'Edit comment'}
                <MentionInput
                  ar={ar}
                  required
                  rows="3"
                  value={text}
                  onChange={setText}
                />
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={spoiler}
                  onChange={(e) => setSpoiler(e.target.checked)}
                />
                {ar ? 'يحتوي على حرق' : 'Contains spoilers'}
              </label>
              <div className="flex gap-2">
                <button className="profile-primary" disabled={busy}>
                  {ar ? 'حفظ' : 'Save'}
                </button>
                <button
                  type="button"
                  className="profile-button"
                  onClick={() => setEditing(false)}
                >
                  {ar ? 'إلغاء' : 'Cancel'}
                </button>
              </div>
            </form>
          ) : comment.content ? (
            comment.containsSpoilers ? (
              <details className="community-spoiler">
                <summary>
                  ⚠ {ar ? 'كشف تعليق يحتوي على حرق' : 'Reveal spoiler comment'}
                </summary>
                <p>
                  <MentionText
                    content={comment.content}
                    mentions={comment.mentions}
                  />
                </p>
              </details>
            ) : (
              <p className="community-content">
                <MentionText
                  content={comment.content}
                  mentions={comment.mentions}
                />
              </p>
            )
          ) : (
            <p className="text-xs italic text-muted">
              {ar ? 'تقييم بدون تعليق' : 'Rating only'}
            </p>
          )}
          <div className="community-actions">
            <ShareButton
              media={media}
              commentId={reply ? comment.review : comment._id}
              replyId={reply ? comment._id : undefined}
              compact
            />
            {!mine && (
              <button
                className="profile-text-button"
                onClick={() =>
                  user ? setReporting(true) : requireAccount('report')
                }
              >
                {ar ? 'إبلاغ' : 'Report'}
              </button>
            )}

            <div className="community-reactions">
              {reactions.map(([reaction, emoji, en, arabic]) => (
                <button
                  key={reaction}
                  disabled={busy}
                  aria-label={`${ar ? arabic : en} ${comment.reactions?.[reaction] || 0}`}
                  aria-pressed={comment.viewerReaction === reaction}
                  title={
                    !user
                      ? ar
                        ? 'سجل الدخول للتفاعل'
                        : 'Sign in to react'
                      : ar
                        ? arabic
                        : en
                  }
                  onClick={() => react(reaction)}
                >
                  {emoji}
                  <span>{comment.reactions?.[reaction] || 0}</span>
                </button>
              ))}
            </div>
            {reply && user && onReply && !comment.blocked && (
              <button
                type="button"
                className="profile-text-button"
                onClick={() => onReply(comment)}
              >
                {ar ? 'رد' : 'Reply'}
              </button>
            )}
            {mine && (
              <div className="flex gap-3">
                <button
                  className="profile-text-button"
                  onClick={() => {
                    setText(comment.content)
                    setSpoiler(!!comment.containsSpoilers)
                    setEditing(!editing)
                  }}
                >
                  {ar ? 'تعديل' : 'Edit'}
                </button>
                <button
                  className="community-remove"
                  disabled={busy}
                  onClick={() => setConfirmRemove(!confirmRemove)}
                >
                  {ar ? 'حذف' : 'Delete'}
                </button>
              </div>
            )}
          </div>
          {canModerate && (
            <details className="mt-2">
              <summary className="profile-text-button cursor-pointer">
                {ar ? 'إجراءات الإشراف' : 'Moderation actions'}
              </summary>
              <button
                type="button"
                className="community-remove"
                onClick={() => {
                  setError('')
                  setModerating(true)
                }}
              >
                {moderationLabel}
              </button>
            </details>
          )}
          {canModerate && moderating && (
            <ProfileDialog
              title={moderationLabel}
              onClose={() => {
                if (!busy) {
                  setModerating(false)
                  setError('')
                }
              }}
            >
              <form
                className="profile-stack"
                onSubmit={(event) => {
                  event.preventDefault()
                  const reason = new FormData(event.currentTarget)
                    .get('reason')
                    .trim()
                  if (!reason) {
                    setError(
                      ar ? 'أدخل سبب الحذف.' : 'Enter a moderation reason.'
                    )
                    return
                  }
                  act(async () => {
                    await scoutRequest(`/discussions/${kind}/${comment._id}`, {
                      method: 'DELETE',
                      body: { reason },
                    })
                    setModerating(false)
                  })
                }}
              >
                <blockquote
                  className="text-sm text-muted break-words"
                  dir="auto"
                >
                  {comment.content.slice(0, 160)}
                </blockquote>
                {!reply && (
                  <p>
                    {ar
                      ? 'ستبقى الردود الحالية متاحة.'
                      : 'Existing replies will remain visible.'}
                  </p>
                )}
                <label className="profile-field">
                  {ar ? 'سبب الحذف (خاص)' : 'Moderation reason (private)'}
                  <textarea name="reason" required maxLength={500} rows={3} />
                </label>
                {error && (
                  <p role="alert" className="profile-feedback">
                    {error}
                  </p>
                )}
                <div className="flex flex-wrap gap-3">
                  <button className="community-remove" disabled={busy}>
                    {moderationLabel}
                  </button>
                  <button
                    type="button"
                    className="profile-button"
                    disabled={busy}
                    onClick={() => {
                      setModerating(false)
                      setError('')
                    }}
                  >
                    {ar ? 'إلغاء' : 'Cancel'}
                  </button>
                </div>
              </form>
            </ProfileDialog>
          )}
          {shareMenu && (
            <ProfileDialog
              title={ar ? 'مشاركة التعليق' : 'Share comment'}
              onClose={() => setShareMenu(false)}
            >
              <ShareButton
                media={media}
                commentId={reply ? comment.review : comment._id}
                replyId={reply ? comment._id : undefined}
              />
            </ProfileDialog>
          )}
          {reporting && (
            <ReportDialog
              kind={kind}
              targetId={comment._id}
              targetLabel={
                comment.user?.username
                  ? `@${comment.user.username}`
                  : comment.content?.slice(0, 40)
              }
              ar={ar}
              onClose={() => setReporting(false)}
            />
          )}
          {confirmRemove && (
            <div className="community-confirm">
              <span>
                {ar
                  ? 'حذف التعليق؟ ستبقى الردود متاحة.'
                  : 'Remove this comment? Replies will stay available.'}
              </span>
              <button
                disabled={busy}
                className="community-remove"
                onClick={() =>
                  act(async () => {
                    await scoutRequest(`/discussions/${kind}/${comment._id}`, {
                      method: 'DELETE',
                    })
                    setConfirmRemove(false)
                  })
                }
              >
                {ar ? 'تأكيد الحذف' : 'Confirm removal'}
              </button>
              <button
                className="profile-button"
                onClick={() => setConfirmRemove(false)}
              >
                {ar ? 'إلغاء' : 'Cancel'}
              </button>
            </div>
          )}
        </>
      )}
      {!reply && (
        <>
          <button
            className="profile-text-button mt-3"
            aria-expanded={showReplies}
            onClick={() => setShowReplies(!showReplies)}
          >
            ↳{' '}
            {showReplies
              ? ar
                ? 'إخفاء الردود'
                : 'Hide replies'
              : `${ar ? 'الردود' : 'Replies'} (${comment.replyCount || 0})`}
          </button>
          {showReplies && (
            <div className="community-thread">
              {replies.isPending && <LoadingSkeleton variant="rows" />}
              {replies.isError && (
                <button
                  className="profile-button"
                  onClick={() => replies.refetch()}
                >
                  {ar ? 'إعادة المحاولة' : 'Retry replies'}
                </button>
              )}
              {replies.data?.pages
                .flatMap((page) => page.comments)
                .map((item) => (
                  <CommentCard
                    key={item._id}
                    comment={item}
                    media={media}
                    user={user}
                    ar={ar}
                    refresh={refresh}
                    reply
                    onReply={(target) => {
                      setReplyTarget(target)
                      setReplyText(
                        (old) =>
                          (target.user?.username
                            ? '@' + target.user.username + ' '
                            : '') + old
                      )
                      retryId.current = null
                      requestAnimationFrame(() => replyInput.current?.focus())
                    }}
                  />
                ))}
              {replies.hasNextPage && (
                <button
                  className="profile-button"
                  disabled={replies.isFetchingNextPage}
                  onClick={() => replies.fetchNextPage()}
                >
                  {ar ? 'المزيد من الردود' : 'More replies'}
                </button>
              )}
              {pendingReply && (
                <div className="community-comment opacity-80" role="status">
                  <p className="text-xs text-muted">
                    {ar ? 'جارٍ إرسال الرد…' : 'Sending reply…'}
                  </p>
                  <p className="whitespace-pre-wrap" dir="auto">
                    {pendingReply.spoiler
                      ? ar
                        ? 'يحتوي على حرق'
                        : 'Contains spoilers'
                      : pendingReply.text}
                  </p>
                </div>
              )}
              {!user ? (
                <SignInPrompt ar={ar} />
              ) : (
                !comment.deleted && (
                  <form
                    className="profile-stack"
                    onSubmit={(e) => {
                      e.preventDefault()
                      if (busy || !replyText.trim()) return
                      const submitted = replyText
                      setPendingReply({
                        text: submitted,
                        spoiler: replySpoiler,
                      })
                      act(async () => {
                        try {
                          const result = await scoutRequest(
                            `/discussions/reviews/${comment._id}/replies`,
                            {
                              method: 'POST',
                              body: {
                                content: replyText,
                                clientId: (retryId.current ||=
                                  crypto.randomUUID()),
                                ...(replyTarget
                                  ? { replyToReplyId: replyTarget._id }
                                  : {}),
                                containsSpoilers: replySpoiler,
                              },
                            }
                          )
                          if (cache.getQueryData(sessionKey)?._id !== user._id)
                            return
                          const confirmed = result.data?.comment
                          const replyKey = [
                            'discussions',
                            getMediaType(media),
                            media.id,
                            'replies',
                            comment._id,
                            user._id,
                          ]
                          if (confirmed?._id)
                            cache.setQueryData(replyKey, (old) => {
                              if (
                                !old?.pages?.length ||
                                old.pages.some((p) =>
                                  p.comments.some(
                                    (c) => c._id === confirmed._id
                                  )
                                )
                              )
                                return old
                              if (old.pages.at(-1).hasMore) return old
                              return {
                                ...old,
                                pages: old.pages.map((p, i) =>
                                  i === old.pages.length - 1
                                    ? {
                                        ...p,
                                        comments: [...p.comments, confirmed],
                                      }
                                    : p
                                ),
                              }
                            })
                          retryId.current = null
                          setReplyTarget(null)
                          setReplyText('')
                          setReplySpoiler(false)
                        } catch (err) {
                          notifyMedia('actionFailed', null, 'error', user._id)
                          throw err
                        } finally {
                          setPendingReply(null)
                        }
                      })
                    }}
                  >
                    <label className="profile-field">
                      {ar
                        ? `رد على ${replyTarget?.user?.username || name}`
                        : `Reply to ${replyTarget?.user?.username || name}`}
                      <MentionInput
                        ar={ar}
                        inputRef={replyInput}
                        required
                        disabled={!!pendingReply}
                        rows="2"
                        value={replyText}
                        onChange={(v) => {
                          setReplyText(v)
                          retryId.current = null
                        }}
                        placeholder={ar ? 'أضف فكرتك…' : 'Add your take…'}
                      />
                    </label>
                    {replyTarget && (
                      <button
                        type="button"
                        className="profile-text-button"
                        onClick={() => {
                          setReplyTarget(null)
                          retryId.current = null
                        }}
                      >
                        {ar ? 'إلغاء الرد الموجه' : 'Cancel reply target'}
                      </button>
                    )}
                    <div className="flex flex-wrap justify-between gap-3 items-center">
                      <label className="text-xs flex gap-2 items-center">
                        <input
                          type="checkbox"
                          checked={replySpoiler}
                          onChange={(e) => setReplySpoiler(e.target.checked)}
                        />
                        {ar ? 'يحتوي على حرق' : 'Contains spoilers'}
                      </label>
                      <button
                        className="profile-primary"
                        disabled={busy || !replyText.trim()}
                      >
                        {ar ? 'إرسال الرد' : 'Send reply'} ↗
                      </button>
                    </div>
                  </form>
                )
              )}
            </div>
          )}
        </>
      )}
      {error && !moderating && (
        <p role="alert" className="profile-feedback">
          {error}
        </p>
      )}
    </article>
  )
}

export default function CommunityDiscussion(props) {
  return getMediaType(props.media) === 'episode' ? (
    <EpisodeDiscussion {...props} />
  ) : (
    <TitleDiscussion {...props} />
  )
}
function EpisodeDiscussion(props) {
  const ratingState = useEpisodeRating(props.media)
  return <Discussion {...props} ratingState={ratingState} />
}
function TitleDiscussion(props) {
  const ratingState = useLibrary(props.media)
  return <Discussion {...props} ratingState={ratingState} />
}
function Discussion({ media, className = '', showLabel = true, ratingState }) {
  const { i18n } = useTranslation()
  const ar = i18n.language.startsWith('ar')
  const { data: user } = useSession()
  const { rating, setRating, removeRating, busy, ratingPending } = ratingState
  const queryClient = useQueryClient()
  const [text, setText] = useState('')
  const [spoiler, setSpoiler] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [pendingReview, setPendingReview] = useState(null)
  const [editing, setEditing] = useState(false)
  const draft = useStore((s) => s.comments[mediaKey(media)])
  const type = getMediaType(media)
  const key = ['discussions', type, media.id]
  const root =
    type === 'episode'
      ? episodeApiPath(media)
      : `/discussions/media/${type}/${media.id}`
  const threads = useInfiniteQuery({
    queryKey: [...key, 'threads', user?._id || 'guest'],
    queryFn: ({ pageParam, signal }) =>
      scoutRequest(`${root}?page=${pageParam}`, { signal }).then((r) => r.data),
    staleTime: 30000,
    initialPageParam: 1,
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
  })
  const mine = useQuery({
    queryKey: [...key, 'mine', user?._id],
    queryFn: () => scoutRequest(`${root}/mine`).then((r) => r.data.comment),
    enabled: !!user,
  })
  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: key }),
      ...(type === 'episode'
        ? [
            queryClient.invalidateQueries({
              queryKey: [
                'discussions',
                'episode-season',
                Number(media.showId),
                Number(media.seasonNumber),
              ],
            }),
          ]
        : []),
      queryClient.invalidateQueries({
        queryKey: ['account', user?._id, 'stats'],
      }),
      queryClient.invalidateQueries({
        queryKey: ['public-profile'],
        refetchType: 'none',
      }),
    ])
  }
  const act = async (task) => {
    if (saving) return
    setSaving(true)
    setError('')
    try {
      await task()
      void refresh()
    } catch (err) {
      setError(ar ? 'تعذر الحفظ. حاول مجدداً.' : err.message)
    } finally {
      setSaving(false)
    }
  }
  const [searchParams] = useSearchParams()
  const wanted = searchParams.get('comment')
  const wantedReply = searchParams.get('reply')
  const located = useQuery({
    queryKey: ['comment-location', wanted, wantedReply],
    queryFn: () =>
      scoutRequest(
        '/community/locate/' +
          (wantedReply ? 'replies' : 'reviews') +
          '/' +
          encodeURIComponent(wantedReply || wanted)
      ).then((r) => r.data),
    enabled: !!wanted,
    retry: false,
  })
  useEffect(() => {
    if (
      wanted &&
      located.data &&
      String(located.data.mediaId) === String(media.id) &&
      located.data.mediaType === type &&
      (threads.data?.pages.length || 0) < located.data.page &&
      threads.hasNextPage &&
      !threads.isFetching &&
      !threads.data?.pages.some((p) => p.comments.some((c) => c._id === wanted))
    )
      threads.fetchNextPage()
  }, [wanted, located.data, threads, media.id, type])
  const title = media.title || media.name || ''
  const changeRating = async (score) => {
    setError('')
    try {
      await (score ? setRating(score) : removeRating())
    } catch (err) {
      setError(
        ar ? 'تعذر حفظ التقييم. تمت استعادة تقييمك السابق.' : err.message
      )
    }
  }
  return (
    <section
      id="reviews"
      className={`community-panel ${className}`}
      aria-label={ar ? 'النقاش والمراجعات' : 'Discussion and reviews'}
    >
      {showLabel && (
        <header className="flex justify-between items-start gap-4">
          <div>
            <h2 className="text-lg font-semibold">
              🍿 {ar ? 'لنسمع رأيك' : 'Roll the conversation'}
            </h2>
            <p className="text-muted text-sm mt-2">
              {ar
                ? 'شارك رأيك، واترك مساحة لآراء الآخرين.'
                : 'Share your take. Leave room for someone else’s.'}
            </p>
          </div>
          <span className="text-primary font-semibold">
            {rating > 0 ? `★ ${rating}/10` : '☆'}
          </span>
        </header>
      )}
      {!user ? (
        <SignInPrompt ar={ar} />
      ) : (
        <>
          <fieldset disabled={busy || saving} className="community-rating">
            <legend className="text-sm mb-3">
              {ar ? 'تقييمك' : 'Your rating'}
            </legend>
            <div
              className="flex gap-1 flex-wrap"
              role="group"
              aria-label={ar ? 'التقييم من 1 إلى 10' : 'Rating from 1 to 10'}
            >
              {Array.from({ length: 10 }, (_, index) => index + 1).map(
                (score) => (
                  <button
                    key={score}
                    type="button"
                    aria-label={
                      ar ? `تقييم ${score} من 10` : `Rate ${score} out of 10`
                    }
                    aria-pressed={score === rating}
                    className={score <= rating ? 'is-filled' : ''}
                    onClick={() => changeRating(score)}
                  >
                    ★<small>{score}</small>
                  </button>
                )
              )}
            </div>
            {rating > 0 && (
              <button
                className="profile-text-button mt-2"
                onClick={() => changeRating(0)}
              >
                {ar ? 'مسح التقييم' : 'Clear rating'}
              </button>
            )}
          </fieldset>
          {ratingPending && (
            <p className="text-xs text-muted" role="status">
              {ar ? 'جارٍ حفظ التقييم…' : 'Saving your rating…'}
            </p>
          )}
          {mine.isError ? (
            <button className="profile-button" onClick={() => mine.refetch()}>
              {ar ? 'إعادة تحميل مراجعتك' : 'Retry your review'}
            </button>
          ) : mine.data && !editing ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted">
                {ar
                  ? 'رأيك جزء من النقاش أدناه.'
                  : 'Your take is part of the discussion below.'}
              </p>
              <button
                className="profile-button"
                onClick={() => {
                  setText(mine.data.content)
                  setSpoiler(!!mine.data.containsSpoilers)
                  setEditing(true)
                }}
              >
                {ar ? 'تعديل مراجعتي' : 'Edit my review'}
              </button>
            </div>
          ) : (
            <form
              className="profile-stack"
              onSubmit={(e) => {
                e.preventDefault()
                if (saving) return
                setPendingReview({ text, spoiler, rating })
                act(async () => {
                  try {
                    const result = await scoutRequest(root, {
                      method: 'PUT',
                      body: {
                        content: text,
                        containsSpoilers: spoiler,
                        rating,
                        title,
                        poster_path: media.poster_path,
                        genre_ids:
                          media.genre_ids || media.genres?.map((g) => g.id),
                      },
                    })
                    if (queryClient.getQueryData(sessionKey)?._id !== user._id)
                      return
                    const confirmed = result.data?.comment
                    if (confirmed?._id) {
                      queryClient.setQueryData(
                        [...key, 'mine', user._id],
                        confirmed
                      )
                      queryClient.setQueryData(
                        [...key, 'threads', user._id],
                        (old) => {
                          if (!old?.pages?.length) return old
                          const exists = old.pages.some((p) =>
                            p.comments.some((c) => c._id === confirmed._id)
                          )
                          return {
                            ...old,
                            pages: old.pages.map((p, i) => ({
                              ...p,
                              comments: exists
                                ? p.comments.map((c) =>
                                    c._id === confirmed._id ? confirmed : c
                                  )
                                : i === 0
                                  ? [confirmed, ...p.comments]
                                  : p.comments,
                            })),
                          }
                        }
                      )
                    }
                    setText('')
                    setEditing(false)
                  } catch (err) {
                    notifyMedia('actionFailed', null, 'error', user._id)
                    throw err
                  } finally {
                    setPendingReview(null)
                  }
                })
              }}
            >
              <label className="profile-field">
                {ar
                  ? `مراجعتك لـ ${title} (التعليق اختياري)`
                  : `Your take on ${title} (comment optional)`}
                <MentionInput
                  ar={ar}
                  rows="4"
                  disabled={!!pendingReview}
                  value={text}
                  onChange={setText}
                  placeholder={
                    ar
                      ? 'مشهد لا تنساه؟ نهاية أدهشتك؟ أو اختر تقييماً فقط وانشر…'
                      : 'A scene that stayed with you? An ending that surprised you? Or publish your rating alone…'
                  }
                />
              </label>
              <div className="flex flex-wrap gap-2">
                {['🍿', '🎬', '❤️', '🤯', '👏'].map((emoji) => (
                  <button
                    type="button"
                    key={emoji}
                    className="community-emoji"
                    aria-label={ar ? `إضافة ${emoji}` : `Add ${emoji}`}
                    onClick={() => setText((value) => `${value}${emoji}`)}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
              <label className="text-sm flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={spoiler}
                  onChange={(e) => setSpoiler(e.target.checked)}
                />
                {ar ? 'يحتوي على حرق للأحداث' : 'Contains spoilers'}
              </label>
              <div className="flex gap-3 flex-wrap">
                <button
                  className="profile-primary"
                  disabled={saving || busy || mine.isPending || !rating}
                >
                  {ar ? 'نشر المراجعة' : 'Publish review'} ↗
                </button>
                {editing && (
                  <button
                    type="button"
                    className="profile-button"
                    onClick={() => {
                      setEditing(false)
                      setText('')
                    }}
                  >
                    {ar ? 'إلغاء' : 'Cancel'}
                  </button>
                )}
                {draft?.comment && !text && (
                  <button
                    type="button"
                    className="profile-button"
                    onClick={() => setText(draft.comment)}
                  >
                    {ar
                      ? 'استخدام مسودتي السابقة'
                      : 'Use my previous browser draft'}
                  </button>
                )}
              </div>
              {!rating && (
                <p className="text-xs text-muted">
                  {ar
                    ? 'اختر تقييماً لإرفاقه بمراجعتك.'
                    : 'Choose a rating to go with your review.'}
                </p>
              )}
            </form>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="profile-feedback">
          {error}
        </p>
      )}
      {located.isError && (
        <p role="status">
          {ar ? 'التعليق غير متاح.' : 'This comment is unavailable.'}
        </p>
      )}
      <div className="community-discussion">
        <h3 className="font-semibold">{ar ? 'أحدث الآراء' : 'Fresh takes'}</h3>
        {threads.isPending && <LoadingSkeleton variant="rows" />}
        {pendingReview && (
          <div className="community-comment opacity-80" role="status">
            <p className="text-xs text-muted">
              {ar ? 'جارٍ نشر المراجعة…' : 'Publishing review…'}
            </p>
            <p>★ {pendingReview.rating}/10</p>
            <p className="whitespace-pre-wrap" dir="auto">
              {pendingReview.spoiler
                ? ar
                  ? 'يحتوي على حرق'
                  : 'Contains spoilers'
                : pendingReview.text}
            </p>
          </div>
        )}
        {threads.isError && (
          <button className="profile-button" onClick={() => threads.refetch()}>
            {ar ? 'إعادة تحميل النقاش' : 'Retry discussion'}
          </button>
        )}
        {threads.data?.pages
          .flatMap((page) => page.comments)
          .map((comment) => (
            <CommentCard
              key={comment._id}
              comment={comment}
              media={media}
              user={user}
              ar={ar}
              refresh={refresh}
            />
          ))}
        {threads.data?.pages[0]?.comments.length === 0 && (
          <div className="community-empty">
            ✧ {ar ? 'كن أول من يبدأ النقاش.' : 'The first take could be yours.'}
          </div>
        )}
        {threads.hasNextPage && (
          <button
            className="profile-button"
            disabled={threads.isFetchingNextPage}
            onClick={() => threads.fetchNextPage()}
          >
            {ar ? 'المزيد من الآراء' : 'More takes'}
          </button>
        )}
      </div>
    </section>
  )
}
