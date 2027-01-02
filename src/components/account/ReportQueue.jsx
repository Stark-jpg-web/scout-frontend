import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { scoutRequest } from '../../services/scoutApi'

const KIND_LABELS = {
  messages: ['Private message report', 'بلاغ عن رسالة خاصة'],
  reviews: ['Review report', 'بلاغ عن مراجعة'],
  replies: ['Reply report', 'بلاغ عن رد'],
  list_comments: ['List comment report', 'بلاغ عن تعليق قائمة'],
  users: ['Account report', 'بلاغ عن حساب'],
}

export default function ReportQueue({ ar }) {
  const client = useQueryClient(),
    [page, setPage] = useState(1),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState('')
  const query = useQuery({
    queryKey: ['account', 'reports', page],
    queryFn: () =>
      scoutRequest('/community/reports?page=' + page).then((r) => r.data),
  })
  async function resolve(id, decision, kind) {
    const isUserReport = kind === 'users'
    setBusy(true)
    setMessage('')
    try {
      const r = await scoutRequest('/community/reports/' + id, {
        method: 'PATCH',
        body: { decision },
      })
      setMessage(
        kind === 'messages'
          ? ar
            ? 'تم تحديث بلاغ الرسالة'
            : 'Message report updated'
          : decision === 'delete'
            ? (ar
                ? 'عدد تعليقات المستخدم المحذوفة بسبب بلاغات: '
                : 'Author’s comments deleted after reports: ') +
              r.data.reportedDeletionCount
            : decision === 'dismiss'
              ? ar
                ? 'تم إغلاق البلاغ'
                : 'Report dismissed'
              : isUserReport
                ? ar
                  ? 'تم الاحتفاظ بالحساب'
                  : 'Account kept'
                : ar
                  ? 'تم الاحتفاظ بالمحتوى'
                  : 'Content kept'
      )
      await client.invalidateQueries({ queryKey: ['account', 'reports'] })
    } catch (e) {
      setMessage(ar ? 'تعذر تنفيذ الإجراء. حاول مجدداً.' : e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="community-panel">
      <h2>{ar ? 'البلاغات المعلقة' : 'Pending reports'}</h2>
      <p role="status">{message}</p>
      {query.isPending && <p>{ar ? 'جارٍ التحميل…' : 'Loading…'}</p>}
      {query.isError && (
        <button onClick={() => query.refetch()}>
          {ar ? 'إعادة المحاولة' : 'Retry'}
        </button>
      )}
      {query.data?.reports.map((r) => {
        const isUserReport = r.kind === 'users'
        const handle = r.author?.username || r.author?.firstName || '—'
        const kindLabel = KIND_LABELS[r.kind] || [
          'Comment report',
          'بلاغ عن تعليق',
        ]
        const profilePath = r.author?.username
          ? `/u/${encodeURIComponent(r.author.username)}`
          : r.author?._id
            ? `/u/${encodeURIComponent(r.author._id)}`
            : null
        return (
          <article className="badge-card" key={r._id}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong>
                {ar ? kindLabel[1] : kindLabel[0]}
                {' · '}
                {r.author?.username ? (
                  <Link
                    to={`/u/${encodeURIComponent(r.author.username)}`}
                    className="text-primary underline"
                  >
                    @{handle}
                  </Link>
                ) : (
                  `@${handle}`
                )}
              </strong>
              {r.category && (
                <span className="rounded-full border border-border px-2.5 py-0.5 text-xs text-muted">
                  {r.category.replace(/_/g, ' ')}
                </span>
              )}
            </div>
            {!isUserReport ? (
              <>
                {r.kind !== 'messages' && (
                  <p>
                    {ar
                      ? 'التعليقات المحذوفة بعد بلاغات'
                      : 'Comments deleted after reports'}{' '}
                    · {r.author?.reportedDeletionCount || 0}
                  </p>
                )}
                <blockquote className="community-content" dir="auto">
                  {r.content ||
                    (ar ? 'التعليق غير متاح' : 'Comment unavailable')}
                </blockquote>
              </>
            ) : (
              r.unavailable && (
                <p className="text-sm text-muted">
                  {ar
                    ? 'هذا الحساب لم يعد متاحاً.'
                    : 'This account is no longer available.'}
                </p>
              )
            )}
            {(r.details || (!r.category && r.reason)) && (
              <p className="whitespace-pre-wrap text-sm" dir="auto">
                {r.details || r.reason}
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              <button
                className="profile-button"
                disabled={busy || r.unavailable}
                onClick={() => resolve(r._id, 'keep', r.kind)}
              >
                {ar ? 'احتفاظ' : 'Keep'}
              </button>
              <button
                className="profile-button"
                disabled={busy}
                onClick={() => resolve(r._id, 'dismiss', r.kind)}
              >
                {ar ? 'إغلاق البلاغ' : 'Dismiss'}
              </button>
              {!isUserReport && (
                <button
                  className="community-remove"
                  disabled={busy || r.unavailable}
                  onClick={() => resolve(r._id, 'delete', r.kind)}
                >
                  {ar ? 'حذف' : 'Delete'}
                </button>
              )}
              {isUserReport && profilePath && (
                <Link
                  to={profilePath}
                  className="profile-button"
                  aria-disabled={r.unavailable || undefined}
                >
                  {ar ? 'مراجعة الملف' : 'Review profile'}
                </Link>
              )}
            </div>
          </article>
        )
      })}
      {query.data?.reports.length === 0 && (
        <p>{ar ? 'لا توجد بلاغات معلقة' : 'No pending reports'}</p>
      )}
      <div className="flex gap-3">
        <button disabled={page === 1} onClick={() => setPage(page - 1)}>
          {ar ? 'السابق' : 'Previous'}
        </button>
        <button
          disabled={!query.data?.hasMore}
          onClick={() => setPage(page + 1)}
        >
          {ar ? 'التالي' : 'Next'}
        </button>
      </div>
    </section>
  )
}
