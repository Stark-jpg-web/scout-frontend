import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { scoutRequest } from '../../services/scoutApi'
import ReportDialog from '../account/ReportDialog'
import UserIdentity from '../account/UserIdentity'

export default function ListCommunity({ id, ownerId, user, L, ar }) {
  const client = useQueryClient()
  const [page, setPage] = useState(1)
  const [rating, setRating] = useState('')
  const [content, setContent] = useState('')
  const [editing, setEditing] = useState(null)
  const [editContent, setEditContent] = useState('')
  const [reportId, setReportId] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const query = useQuery({
    queryKey: ['lists', id, 'community', page, user?._id || 'guest'],
    queryFn: ({ signal }) =>
      scoutRequest(`/lists/${id}/community?page=${page}`, { signal }).then(
        (r) => r.data
      ),
  })
  const invalidate = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: ['lists', id] }),
      client.invalidateQueries({ queryKey: ['lists', id, 'community'] }),
      client.invalidateQueries({ queryKey: ['lists'] }),
    ])
  }
  const saveRating = async (event) => {
    event.preventDefault()
    if (!rating || busy) return
    setBusy(true)
    setMessage('')
    try {
      await scoutRequest(`/lists/${id}/rating`, {
        method: 'PUT',
        body: { rating: Number(rating) },
      })
      setMessage(L('Rating saved.', 'تم حفظ التقييم.'))
      await invalidate()
    } catch (error) {
      setMessage(error.message || L('Could not save your rating.', 'تعذر حفظ تقييمك.'))
    } finally {
      setBusy(false)
    }
  }
  const addComment = async (event) => {
    event.preventDefault()
    if (!content.trim() || busy) return
    setBusy(true)
    setMessage('')
    try {
      await scoutRequest(`/lists/${id}/comments`, {
        method: 'POST',
        body: { content: content.trim() },
      })
      setContent('')
      setPage(1)
      setMessage(L('Comment posted.', 'تم نشر التعليق.'))
      await invalidate()
    } catch (error) {
      setMessage(error.message || L('Could not post your comment.', 'تعذر نشر تعليقك.'))
    } finally {
      setBusy(false)
    }
  }
  const updateComment = async (commentId) => {
    if (!editContent.trim() || busy) return
    setBusy(true)
    setMessage('')
    try {
      await scoutRequest(`/lists/${id}/comments/${commentId}`, {
        method: 'PATCH',
        body: { content: editContent.trim() },
      })
      setEditing(null)
      setMessage(L('Comment updated.', 'تم تحديث التعليق.'))
      await invalidate()
    } catch (error) {
      setMessage(error.message || L('Could not update your comment.', 'تعذر تحديث تعليقك.'))
    } finally {
      setBusy(false)
    }
  }
  const deleteComment = async (commentId) => {
    if (busy) return
    setBusy(true)
    setMessage('')
    try {
      await scoutRequest(`/lists/${id}/comments/${commentId}`, {
        method: 'DELETE',
      })
      setMessage(L('Comment deleted.', 'تم حذف التعليق.'))
      await invalidate()
    } catch (error) {
      setMessage(error.message || L('Could not delete your comment.', 'تعذر حذف تعليقك.'))
    } finally {
      setBusy(false)
    }
  }

  const canInteract = !!query.data?.canInteract
  const isOwner = !!user && String(ownerId) === String(user._id)
  const currentRating = rating || (query.data?.myRating ? String(query.data.myRating) : '')
  return (
    <section className="community-panel list-community" aria-labelledby="list-community-title">
      <div className="profile-section-heading">
        <h2 id="list-community-title" className="text-xl font-bold">
          {L('Community', 'المجتمع')}
        </h2>
        <p className="text-sm text-muted" aria-live="polite">
          {L('Rating', 'التقييم')} · {query.data?.ratingAverage?.toFixed(1) || '0.0'}/10
          {' · '}
          {query.data?.ratingCount || 0} {L('ratings', 'تقييمات')}
        </p>
      </div>
      {query.isPending && <p role="status">{L('Loading…', 'جارٍ التحميل…')}</p>}
      {query.isError && (
        <button className="profile-button" onClick={() => query.refetch()}>
          {L('Could not load community. Retry', 'تعذر تحميل التفاعل. أعد المحاولة')}
        </button>
      )}
      {canInteract && user && (
        <div className="list-community-compose">
          <form className="list-rating-form" onSubmit={saveRating}>
            <label className="profile-field">
              {L('Your rating', 'تقييمك')}
              <select
                value={currentRating}
                required
                onChange={(event) => setRating(event.target.value)}
                aria-label={L('Rate this list from 1 to 10', 'قيّم هذه القائمة من ١ إلى ١٠')}
              >
                <option value="">{L('Choose 1–10', 'اختر من ١ إلى ١٠')}</option>
                {Array.from({ length: 10 }, (_, index) => index + 1).map((value) => (
                  <option value={value} key={value}>
                    {value}/10
                  </option>
                ))}
              </select>
            </label>
            <button className="profile-primary" disabled={busy || !rating}>
              {L('Save rating', 'حفظ التقييم')}
            </button>
          </form>
          <form className="profile-stack" onSubmit={addComment}>
            <label className="profile-field">
              {L('Leave a comment', 'اترك تعليقاً')}
              <textarea
                value={content}
                rows={3}
                maxLength={2000}
                onChange={(event) => setContent(event.target.value)}
                placeholder={L('What do you think of this list?', 'ما رأيك في هذه القائمة؟')}
              />
            </label>
            <div className="flex justify-end">
              <button className="profile-primary" disabled={busy || !content.trim()}>
                {L('Post comment', 'نشر التعليق')}
              </button>
            </div>
          </form>
        </div>
      )}
      {!user && (
        <p className="text-sm text-muted">
          <Link className="text-primary underline" to="/login">
            {L('Sign in', 'سجّل الدخول')}
          </Link>{' '}
          {L('to rate or comment on this list.', 'للتقييم أو التعليق على هذه القائمة.')}
        </p>
      )}
      {isOwner && (
        <p className="text-sm text-muted">
          {L('You created this list. Other members can rate and comment on it.', 'أنشأت هذه القائمة. يمكن للأعضاء الآخرين تقييمها والتعليق عليها.')}
        </p>
      )}
      {message && <p role="status">{message}</p>}
      <div className="list-community-comments">
        {query.data?.comments?.map((comment) => {
          const ownComment = String(comment.user?._id) === String(user?._id)
          return (
            <article className="list-community-comment" key={comment._id}>
              <UserIdentity user={comment.user} />
              <time className="text-xs text-muted" dateTime={comment.createdAt}>
                {new Date(comment.createdAt).toLocaleDateString(ar ? 'ar-EG' : 'en-US', {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                })}
              </time>
              {editing === comment._id ? (
                <div className="profile-stack">
                  <textarea
                    value={editContent}
                    rows={3}
                    maxLength={2000}
                    onChange={(event) => setEditContent(event.target.value)}
                    aria-label={L('Edit comment', 'تعديل التعليق')}
                  />
                  <div className="scout-list-actions">
                    <button className="profile-button" disabled={busy} onClick={() => setEditing(null)}>
                      {L('Cancel', 'إلغاء')}
                    </button>
                    <button className="profile-primary" disabled={busy || !editContent.trim()} onClick={() => updateComment(comment._id)}>
                      {L('Save', 'حفظ')}
                    </button>
                  </div>
                </div>
              ) : (
                <p className="whitespace-pre-wrap" dir="auto">{comment.content}</p>
              )}
              <div className="scout-list-actions">
                {ownComment ? (
                  <>
                    <button
                      className="profile-button"
                      disabled={busy}
                      onClick={() => {
                        setEditing(comment._id)
                        setEditContent(comment.content)
                      }}
                    >
                      {L('Edit', 'تعديل')}
                    </button>
                    <button className="profile-button" disabled={busy} onClick={() => deleteComment(comment._id)}>
                      {L('Delete', 'حذف')}
                    </button>
                  </>
                ) : user ? (
                  <button className="profile-button" onClick={() => setReportId(comment._id)}>
                    {L('Report', 'إبلاغ')}
                  </button>
                ) : null}
              </div>
            </article>
          )
        })}
        {query.data?.comments?.length === 0 && (
          <p className="text-muted">{L('No comments yet.', 'لا توجد تعليقات بعد.')}</p>
        )}
      </div>
      {query.data?.comments?.length > 0 && (page > 1 || query.data.hasMore) && (
        <div className="scout-list-actions scout-page-actions">
          <button className="profile-button" disabled={page === 1} onClick={() => setPage(page - 1)}>
            {L('Previous', 'السابق')}
          </button>
          <span>{L(`Page ${page}`, `الصفحة ${page}`)}</span>
          <button className="profile-button" disabled={!query.data.hasMore} onClick={() => setPage(page + 1)}>
            {L('Next', 'التالي')}
          </button>
        </div>
      )}
      {reportId && (
        <ReportDialog
          kind="list_comments"
          targetId={reportId}
          targetLabel={commentNameForReport(query.data?.comments, reportId)}
          ar={ar}
          onClose={() => setReportId('')}
        />
      )}
    </section>
  )
}

function commentNameForReport(comments, id) {
  const comment = comments?.find((item) => item._id === id)
  return comment?.user?.username || comment?.user?.firstName || ''
}
