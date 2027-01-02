import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { scoutRequest } from '../../services/scoutApi'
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
  async function resolve(id, decision) {
    setBusy(true)
    setMessage('')
    try {
      const r = await scoutRequest('/community/reports/' + id, {
        method: 'PATCH',
        body: { decision },
      })
      setMessage(
        decision === 'delete'
          ? (ar
              ? 'عدد تعليقات المستخدم المحذوفة بسبب بلاغات: '
              : 'Author’s comments deleted after reports: ') +
              r.data.reportedDeletionCount
          : decision === 'dismiss'
            ? ar
              ? 'تم إغلاق البلاغ'
              : 'Report dismissed'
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
        return (
          <article className="badge-card" key={r._id}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong>
                {isUserReport
                  ? ar
                    ? 'بلاغ عن حساب'
                    : 'Account report'
                  : ar
                    ? 'بلاغ عن تعليق'
                    : 'Comment report'}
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
            {!isUserReport && (
              <>
                <p>
                  {ar
                    ? 'التعليقات المحذوفة بعد بلاغات'
                    : 'Comments deleted after reports'}{' '}
                  · {r.author?.reportedDeletionCount || 0}
                </p>
                <blockquote className="community-content" dir="auto">
                  {r.content || (ar ? 'التعليق غير متاح' : 'Comment unavailable')}
                </blockquote>
              </>
            )}
            <p className="whitespace-pre-wrap text-sm" dir="auto">
              {r.details || r.reason}
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                className="profile-button"
                disabled={busy}
                onClick={() => resolve(r._id, isUserReport ? 'dismiss' : 'keep')}
              >
                {isUserReport
                  ? ar
                    ? 'إغلاق البلاغ'
                    : 'Dismiss'
                  : ar
                    ? 'احتفاظ'
                    : 'Keep'}
              </button>
              {!isUserReport && (
                <button
                  className="community-remove"
                  disabled={busy || r.unavailable}
                  onClick={() => resolve(r._id, 'delete')}
                >
                  {ar ? 'حذف' : 'Delete'}
                </button>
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
