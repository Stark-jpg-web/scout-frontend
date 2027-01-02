import LoadingSkeleton from '../components/ui/LoadingSkeleton'
import { useState } from 'react'
import ReportQueue from '../components/account/ReportQueue'
import { Link, Navigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useSession } from '../hooks/useSession'
import { useDebounce } from '../hooks/useDebounce'
import { accountRequest } from '../services/accountApi'
import { avatarUrl } from '../services/profileApi'
import AdminDeleteAccount from '../components/account/AdminDeleteAccount'
import ProfileDialog from '../components/account/ProfileDialog'
import BadgePill from '../components/account/BadgePill'
import './ProfilePage.css'

function AccountDetail({ id, session, ar, close }) {
  const client = useQueryClient()
  const [action, setAction] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const detail = useQuery({
    queryKey: ['account', 'admin', 'detail', id],
    queryFn: ({ signal }) =>
      accountRequest(`/admin/accounts/${id}`, { method: 'GET', signal }).then(
        (r) => r.data
      ),
  })
  const user = detail.data?.user
  const canManage =
    user &&
    user._id !== session._id &&
    user.role !== 'owner' &&
    (session.role === 'owner' || user.role === 'user')
  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const element = event.currentTarget
    const form = new FormData(element)
    setBusy(true)
    setError('')
    try {
      await accountRequest(`/admin/accounts/${id}/${action}`, {
        method: action === 'role' ? 'PATCH' : 'POST',
        body: Object.fromEntries(form),
      })
      setAction('')
      await client.invalidateQueries({ queryKey: ['account', 'admin'] })
    } catch (err) {
      setError(
        ar ? 'تعذر تنفيذ الطلب. تحقق من البيانات وحاول مجدداً.' : err.message
      )
    } finally {
      element.elements.namedItem('password').value = ''
      setBusy(false)
    }
  }
  return (
    <ProfileDialog
      title={ar ? 'إدارة الحساب' : 'Account management'}
      onClose={() => {
        if (!busy) close()
      }}
    >
      {detail.isPending && <LoadingSkeleton variant="rows" />}
      {detail.isError && (
        <button className="profile-button" onClick={() => detail.refetch()}>
          {ar ? 'إعادة المحاولة' : 'Retry'}
        </button>
      )}
      {user && (
        <div className="profile-stack">
          <Link to={`/u/${encodeURIComponent(user.username || user._id)}`}>
            @{user.username || user.name} ↗
          </Link>
          <p>
            {user.role} ·{' '}
            {user.active === false
              ? ar
                ? 'معطل'
                : 'Disabled'
              : ar
                ? 'نشط'
                : 'Active'}
          </p>
          <p>
            {ar
              ? 'المكتبة / المراجعات / الردود: '
              : 'Library / reviews / replies: '}
            {detail.data.summary.library} / {detail.data.summary.reviews} /{' '}
            {detail.data.summary.replies}
          </p>
          <p>
            {ar ? 'الشارات: ' : 'Badges: '}
            {user.badges?.map((b) => b.key).join(', ') || '—'}
          </p>
          {user.accountRemoval && (
            <p>
              {ar ? 'سبب التعطيل: ' : 'Disabled: '}
              {user.accountRemoval.reason}
            </p>
          )}
          {canManage && user.active !== false && (
            <AdminDeleteAccount user={user} ar={ar} />
          )}
          {canManage && user.active === false && (
            <button
              className="profile-button"
              onClick={() => setAction('restore')}
            >
              {ar ? 'استعادة الحساب خلال 30 يوماً' : 'Restore within 30 days'}
            </button>
          )}
          {canManage && session.role === 'owner' && user.active !== false && (
            <button
              className="profile-button"
              onClick={() => setAction('role')}
            >
              {ar ? 'تغيير الصلاحيات' : 'Change role'}
            </button>
          )}
          {action && (
            <form className="profile-stack" onSubmit={submit}>
              {action === 'role' && (
                <label className="profile-field">
                  {ar ? 'الصلاحية الجديدة' : 'New role'}
                  <select name="role" defaultValue={user.role}>
                    <option value="user">User</option>
                    <option value="moderator">Moderator</option>
                    <option value="admin">Admin</option>
                  </select>
                </label>
              )}
              <label className="profile-field">
                {ar
                  ? `اكتب ${user.username} للتأكيد`
                  : `Type ${user.username} to confirm`}
                <input name="username" required autoComplete="off" />
              </label>
              <label className="profile-field">
                {ar ? 'السبب' : 'Reason'}
                <textarea
                  name="reason"
                  required
                  minLength={3}
                  maxLength={500}
                />
              </label>
              <label className="profile-field">
                {ar ? 'كلمة مرورك الحالية' : 'Your current password'}
                <input
                  name="password"
                  required
                  type="password"
                  maxLength={256}
                  autoComplete="current-password"
                />
              </label>
              <button className="profile-primary" disabled={busy}>
                {ar ? 'تأكيد' : 'Confirm'}
              </button>
              <button
                type="button"
                className="profile-button"
                disabled={busy}
                onClick={() => setAction('')}
              >
                {ar ? 'إلغاء' : 'Cancel'}
              </button>
            </form>
          )}
          {error && <p role="alert">{error}</p>}
          <h3>
            {ar
              ? 'سجل الإدارة (آخر 30 إجراء)'
              : 'Administration history (latest 30)'}
          </h3>
          <ul className="space-y-3">
            {detail.data.audit.map((item) => (
              <li key={item._id} className="text-sm">
                <strong>{item.action}</strong> ·{' '}
                <time dateTime={item.createdAt}>
                  {new Date(item.createdAt).toLocaleString(
                    ar ? 'ar-EG' : 'en-US'
                  )}
                </time>
                <p>{item.reason}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </ProfileDialog>
  )
}

export default function AdminPage() {
  const { data: session, isPending } = useSession()
  const { i18n } = useTranslation()
  const ar = i18n.language.startsWith('ar')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState(null)
  const debounced = useDebounce(search, 350)
  const allowed = ['admin', 'owner'].includes(session?.role)
  const list = useQuery({
    queryKey: ['account', 'admin', 'users', debounced, page],
    queryFn: ({ signal }) =>
      accountRequest(
        `/admin/accounts?search=${encodeURIComponent(debounced)}&page=${page}`,
        { method: 'GET', signal }
      ).then((r) => r.data),
    enabled: allowed,
  })
  if (isPending)
    return <p role="status">{ar ? 'جارٍ التحقق…' : 'Checking access…'}</p>
  if (session?.role === 'moderator')
    return (
      <article className="scout-profile">
        <ReportQueue ar={ar} />
      </article>
    )
  if (!allowed) return <Navigate to="/" replace />
  return (
    <article className="scout-profile">
      <h1 className="text-3xl mb-6">
        {ar ? 'إدارة Scout' : 'Scout administration'}
      </h1>
      <ReportQueue ar={ar} />
      <label className="profile-field">
        {ar
          ? 'ابحث بالاسم أو اسم المستخدم أو البريد'
          : 'Search by name, username or email'}
        <input
          value={search}
          maxLength={80}
          onChange={(e) => {
            setSearch(e.target.value)
            setPage(1)
          }}
          type="search"
        />
      </label>
      {list.isPending && (
        <p role="status">{ar ? 'جارٍ البحث…' : 'Searching…'}</p>
      )}
      {list.isError && (
        <button className="profile-button" onClick={() => list.refetch()}>
          {ar ? 'إعادة المحاولة' : 'Retry'}
        </button>
      )}
      <ul className="profile-stack mt-6">
        {list.data?.users.map((user) => (
          <li key={user._id} className="badge-card">
            <div className="flex flex-wrap items-center gap-3">
              {avatarUrl(user.avatar?.url) && (
                <img
                  width="40"
                  height="40"
                  className="rounded-full"
                  src={avatarUrl(user.avatar.url)}
                  alt=""
                  loading="lazy"
                />
              )}
              <Link to={`/u/${encodeURIComponent(user.username || user._id)}`}>
                @{user.username || user.name}
              </Link>
              <BadgePill badge={user.badge} />
            </div>
            <p>
              {user.role} ·{' '}
              {user.active === false
                ? ar
                  ? 'معطل'
                  : 'Disabled'
                : ar
                  ? 'نشط'
                  : 'Active'}{' '}
              ·{' '}
              {new Date(user.createdAt).toLocaleDateString(
                ar ? 'ar-EG' : 'en-US'
              )}
            </p>
            <button
              className="profile-button"
              onClick={() => setSelected(user._id)}
            >
              {ar ? 'تفاصيل وإجراءات' : 'Details and actions'}
            </button>
          </li>
        ))}
      </ul>
      {list.data?.users.length === 0 && (
        <p>{ar ? 'لا توجد نتائج.' : 'No accounts found.'}</p>
      )}
      <div className="flex gap-3 my-6">
        <button
          className="profile-button"
          disabled={page <= 1}
          onClick={() => setPage(page - 1)}
        >
          {ar ? 'السابق' : 'Previous'}
        </button>
        <span>{page}</span>
        <button
          className="profile-button"
          disabled={!list.data?.hasMore}
          onClick={() => setPage(page + 1)}
        >
          {ar ? 'التالي' : 'Next'}
        </button>
      </div>
      {selected && (
        <AccountDetail
          key={selected}
          id={selected}
          session={session}
          ar={ar}
          close={() => setSelected(null)}
        />
      )}
    </article>
  )
}
