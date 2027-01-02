import LoadingSkeleton from '../ui/LoadingSkeleton'
import UserIdentity from './UserIdentity'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useSession, sessionKey } from '../../hooks/useSession'
import { notifyMedia } from '../../utils/notifyMedia'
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
    queryFn: ({ signal }) =>
      scoutRequest('/social/' + id, { signal }).then((r) => r.data),
    staleTime: 15000,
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
    const viewerId = viewer?._id
    const key = ['social', viewerId, id]
    const ownKey = ['social', viewerId, viewerId]
    const currentSession = () =>
      client.getQueryData(sessionKey)?._id === viewerId
    const optimistic =
      ['follow', 'unfollow', 'cancel'].includes(name) &&
      (name !== 'follow' ||
        ['everyone', 'approval'].includes(summary.data?.followMode))
    let previous,
      beforeOwn,
      delta = 0
    if (optimistic) {
      await Promise.all([
        client.cancelQueries({ queryKey: key }),
        client.cancelQueries({ queryKey: ownKey }),
      ])
      previous = client.getQueryData(key)
      beforeOwn = client.getQueryData(ownKey)
      if (previous && currentSession()) {
        const status =
          name === 'follow'
            ? previous.followMode === 'approval'
              ? 'pending'
              : 'accepted'
            : 'none'
        delta =
          Number(status === 'accepted') - Number(previous.status === 'accepted')
        client.setQueryData(key, {
          ...previous,
          status,
          followers:
            previous.followers == null
              ? previous.followers
              : Math.max(0, previous.followers + delta),
        })
        if (beforeOwn?.following != null)
          client.setQueryData(ownKey, (old) => ({
            ...old,
            following: Math.max(0, old.following + delta),
          }))
      }
    }
    try {
      const response = await scoutRequest('/social/' + id + '/' + name, {
        method: 'POST',
      })
      if (!currentSession()) return
      if (optimistic && response?.data?.status) {
        const displayed = client.getQueryData(key)
        if (displayed && beforeOwn?.following != null) {
          const correction =
            Number(response.data.status === 'accepted') -
            Number(displayed.status === 'accepted')
          if (correction)
            client.setQueryData(
              ownKey,
              (old) =>
                old && {
                  ...old,
                  following: Math.max(0, old.following + correction),
                }
            )
        }
        client.setQueryData(
          key,
          (current) =>
            current && {
              ...current,
              status: response.data.status,
              followers:
                current.followers == null
                  ? current.followers
                  : Math.max(
                      0,
                      current.followers +
                        Number(response.data.status === 'accepted') -
                        Number(current.status === 'accepted')
                    ),
            }
        )
      }
      if (optimistic) {
        void client.invalidateQueries({ queryKey: key })
        void client.invalidateQueries({ queryKey: ownKey })
        void client.invalidateQueries({
          predicate: (q) => ['public-profile', 'lists'].includes(q.queryKey[0]),
        })
      } else {
        await client.invalidateQueries({
          predicate: (q) =>
            [
              'social',
              'public-profile',
              'discussions',
              'account',
              'lists',
            ].includes(q.queryKey[0]),
        })
      }
    } catch (e) {
      if (!currentSession()) return
      if (optimistic) {
        if (previous) client.setQueryData(key, previous)
        if (beforeOwn?.following != null)
          client.setQueryData(
            ownKey,
            (old) =>
              old && { ...old, following: Math.max(0, old.following - delta) }
          )
        notifyMedia('actionFailed', null, 'error', viewerId)
        void client.invalidateQueries({ queryKey: key })
        void client.invalidateQueries({ queryKey: ownKey })
      } else setError(ar ? 'تعذر تنفيذ الإجراء. حاول مجدداً.' : e.message)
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
    showStats ||
    !viewer ||
    (!!viewer && !own && !!summary.data && !summary.data.blocked)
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
          {users.isPending && <LoadingSkeleton variant="rows" />}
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
          <div
            className="flex gap-3"
            hidden={page === 1 && !users.data?.hasMore}
          >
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
