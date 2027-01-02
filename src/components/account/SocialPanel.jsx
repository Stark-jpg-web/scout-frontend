import UserIdentity from './UserIdentity'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useSession } from '../../hooks/useSession'
import { scoutRequest } from '../../services/scoutApi'
import ProfileDialog from './ProfileDialog'
export default function SocialPanel({
  id,
  ar,
  row2Actions = null,
  adminActions = null,
  showBlock = true,
  showStats = true,
  list: controlledList,
  setList: controlledSetList,
}) {
  const { data: viewer } = useSession(),
    client = useQueryClient(),
    [internalList, setInternalList] = useState(''),
    list = controlledList !== undefined ? controlledList : internalList,
    setList = controlledSetList || setInternalList,
    [page, setPage] = useState(1),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  const summary = useQuery({
    queryKey: ['social', viewer?._id, id],
    queryFn: () => scoutRequest('/social/' + id).then((r) => r.data),
    enabled: !!id,
  })
  const users = useQuery({
    queryKey: ['social', viewer?._id, id, list, page],
    queryFn: () =>
      scoutRequest('/social/' + id + '/' + list + '?page=' + page).then(
        (r) => r.data
      ),
    enabled: !!id && !!list,
  })
  const closeList = () => {
    setList('')
    setPage(1)
  }
  const own = viewer?._id === id
  async function action(name) {
    setBusy(true)
    setError('')
    try {
      await scoutRequest('/social/' + id + '/' + name, { method: 'POST' })
      await client.invalidateQueries({
        predicate: (q) =>
          ['social', 'public-profile', 'discussions', 'account', 'lists'].includes(
            q.queryKey[0]
          ),
      })
    } catch (e) {
      setError(ar ? 'تعذر تنفيذ الإجراء. حاول مجدداً.' : e.message)
    } finally {
      setBusy(false)
    }
  }
  const blockButton = showBlock && viewer && !own && summary.data && (
    <button
      className="profile-button"
      disabled={busy}
      onClick={() => action(summary.data.blockedByMe ? 'unblock' : 'block')}
    >
      {summary.data.blockedByMe
        ? ar
          ? 'إلغاء الحظر'
          : 'Unblock'
        : ar
          ? 'حظر الحساب'
          : 'Block account'}
    </button>
  )
  const showPrimaryRow =
    showStats || !viewer || (!!viewer && !own && !!summary.data && !summary.data.blocked)
  return (
    <section className="social-panel space-y-3">
      {/* Row 1: Followers/Following (when inline), Message, Follow */}
      {showPrimaryRow && (
        <div className="flex flex-wrap items-center gap-3">
          {viewer && !own && summary.data && !summary.data.blocked && (
            <Link className="profile-button" to={'/messages?to=' + id}>
              {ar ? 'رسالة' : 'Message'}
            </Link>
          )}
          {showStats &&
            ['followers', 'following'].map((kind) => (
              <button
                className="profile-button"
                key={kind}
                disabled={summary.data?.[kind] == null}
                onClick={() => {
                  setPage(1)
                  setList(kind)
                }}
              >
                {ar
                  ? kind === 'followers'
                    ? 'المتابعون'
                    : 'يتابع'
                  : kind === 'followers'
                    ? 'Followers'
                    : 'Following'}{' '}
                · {summary.data?.[kind] ?? '—'}
              </button>
            ))}
          {viewer && !own && summary.data && !summary.data.blocked && (
            <button
              className="profile-primary"
              disabled={busy}
              onClick={() =>
                action(
                  summary.data.status === 'accepted'
                    ? 'unfollow'
                    : summary.data.status === 'pending'
                      ? 'cancel'
                      : 'follow'
                )
              }
            >
              {summary.data.status === 'accepted'
                ? ar
                  ? 'إلغاء المتابعة'
                  : 'Unfollow'
                : summary.data.status === 'pending'
                  ? ar
                    ? 'إلغاء الطلب'
                    : 'Cancel request'
                  : ar
                    ? 'متابعة'
                    : 'Follow'}
            </button>
          )}
          {!viewer && (
            <Link to="/login" className="profile-button">
              {ar ? 'سجل الدخول للمتابعة' : 'Sign in to follow'}
            </Link>
          )}
        </div>
      )}
      {/* Row 2: Share, Block, Report */}
      {(row2Actions || blockButton) && (
        <div className="flex flex-wrap items-center gap-3">
          {row2Actions}
          {blockButton}
        </div>
      )}
      {/* Row 3: Admin controls */}
      {adminActions && (
        <div className="flex flex-wrap items-center gap-3 pt-1">
          {adminActions}
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {summary.isError && (
        <button onClick={() => summary.refetch()}>
          {ar ? 'إعادة تحميل المتابعات' : 'Retry follows'}
        </button>
      )}
      {list && (
        <ProfileDialog
          title={
            ar
              ? list === 'followers'
                ? 'المتابعون'
                : 'يتابع'
              : list === 'followers'
                ? 'Followers'
                : 'Following'
          }
          onClose={closeList}
        >
          {users.isPending && (
            <p role="status">{ar ? 'جارٍ التحميل' : 'Loading'}</p>
          )}
          {users.isError && (
            <p role="alert">{ar ? 'القائمة غير متاحة' : 'List unavailable'}</p>
          )}
          {users.data?.users.map((u) => (
            <div className="notification-row" key={u._id}>
              <Link
                to={'/u/' + encodeURIComponent(u.username || u._id)}
                onClick={closeList}
              >
                <UserIdentity user={u} />
              </Link>
              {own && list === 'followers' && (
                <button
                  className="profile-button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true)
                    try {
                      await scoutRequest('/social/' + u._id + '/remove', {
                        method: 'POST',
                      })
                      await client.invalidateQueries({ queryKey: ['social'] })
                    } catch {
                      setError(
                        ar ? 'تعذرت إزالة المتابع' : 'Could not remove follower'
                      )
                    } finally {
                      setBusy(false)
                    }
                  }}
                >
                  {ar ? 'إزالة المتابع' : 'Remove follower'}
                </button>
              )}
            </div>
          ))}
          {users.data?.users.length === 0 && (
            <p>{ar ? 'القائمة فارغة' : 'No accounts yet'}</p>
          )}
          <div className="flex gap-3" hidden={page===1&&!users.data?.hasMore}>
            <button disabled={page === 1} onClick={() => setPage(page - 1)}>
              {ar ? 'السابق' : 'Previous'}
            </button>
            <button
              disabled={!users.data?.hasMore}
              onClick={() => setPage(page + 1)}
            >
              {ar ? 'التالي' : 'Next'}
            </button>
          </div>
        </ProfileDialog>
      )}
    </section>
  )
}
