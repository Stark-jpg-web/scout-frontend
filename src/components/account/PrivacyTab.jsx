import LoadingSkeleton from '../ui/LoadingSkeleton'
import UserIdentity from './UserIdentity'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { scoutRequest } from '../../services/scoutApi'
import { accountRequest } from '../../services/accountApi'
export default function PrivacyTab({ user, ar }) {
  const client = useQueryClient(),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(''),
    [section, setSection] = useState('requests'),
    [page, setPage] = useState(1)
  const records = useQuery({
    queryKey: ['social', user._id, section, page],
    queryFn: () =>
      scoutRequest('/social/' + section + '?page=' + page).then((r) => r.data),
  })
  async function run(task) {
    setBusy(true)
    setMessage('')
    try {
      await task()
      await client.invalidateQueries({
        predicate: (q) =>
          [
            'account',
            'social',
            'public-profile',
            'discussions',
            'lists',
          ].includes(q.queryKey[0]),
      })
      setMessage(ar ? 'تم الحفظ' : 'Saved')
    } catch (e) {
      setMessage(ar ? 'تعذر حفظ التغيير. حاول مجدداً.' : e.message)
    } finally {
      setBusy(false)
    }
  }
  const prefs = user.preferences || {}
  const change = (key, value) =>
    run(() =>
      accountRequest('/me/preferences', {
        method: 'PATCH',
        body: { [key]: value },
      })
    )
  return (
    <section className="community-panel">
      <h2>{ar ? 'الخصوصية والمتابعات' : 'Privacy and follows'}</h2>
      <p role="status">{message}</p>
      <label className="profile-field">
        {ar ? 'من يمكنه متابعتك؟' : 'Who can follow you?'}
        <select
          disabled={busy}
          value={prefs.followMode || 'everyone'}
          onChange={(e) => change('followMode', e.target.value)}
        >
          <option value="everyone">
            {ar ? 'أي شخص تلقائياً' : 'Anyone, automatically'}
          </option>
          <option value="approval">
            {ar ? 'بعد موافقتي' : 'With my approval'}
          </option>
        </select>
      </label>
      <p className="text-muted">
        {ar
          ? 'تغيير هذا الخيار لا يغيّر المتابعين الحاليين أو يوافق تلقائياً على الطلبات المعلقة.'
          : 'Changing this keeps existing followers and leaves pending requests for you to review.'}
      </p>
      {[
        ['activityPrivacy', 'Activity and ratings', 'النشاط والتقييمات'],
        ['favoritesPrivacy', 'Favorites', 'المفضلة'],
        ['watchlistPrivacy', 'Watchlist', 'قائمة المشاهدة'],
        [
          'followersPrivacy',
          'Followers list and count',
          'قائمة وعدد المتابعين',
        ],
        [
          'followingPrivacy',
          'Following list and count',
          'قائمة وعدد من تتابعهم',
        ],
      ].map(([key, en, arabic]) => (
        <label className="profile-field" key={key}>
          {ar ? arabic : en}
          <select
            disabled={busy}
            value={
              prefs[key] ||
              (['favoritesPrivacy', 'watchlistPrivacy'].includes(key)
                ? 'only_me'
                : 'public')
            }
            onChange={(e) => change(key, e.target.value)}
          >
            {[
              'activityPrivacy',
              'favoritesPrivacy',
              'watchlistPrivacy',
            ].includes(key) && (
              <option value="friends">
                {ar ? 'الأصدقاء (متابعة متبادلة)' : 'Friends (mutual follows)'}
              </option>
            )}
            <option value="public">{ar ? 'الجميع' : 'Everyone'}</option>
            <option value="followers">
              {ar ? 'المتابعون المقبولون' : 'Accepted followers'}
            </option>
            <option value="only_me">{ar ? 'أنا فقط' : 'Only me'}</option>
          </select>
        </label>
      ))}
      <p className="text-muted text-sm">
        {ar
          ? 'الأصدقاء هم من تتابعهم ويتابعونك أيضاً بعد قبول المتابعتين. المفضلة وقائمة المشاهدة خاصتان للحسابات الجديدة حتى تختار مشاركتهما.'
          : 'Friends are people you follow who also follow you, with both follows accepted. Favorites and watchlist start private for new accounts until you share them.'}
      </p>
      <label className="profile-field">
        {ar ? 'من يمكنه مراسلتي؟' : 'Who can message me?'}
        <select
          disabled={busy}
          value={prefs.messagesFrom || 'everyone'}
          onChange={(event) => change('messagesFrom', event.target.value)}
        >
          <option value="everyone">
            {ar
              ? 'الجميع — الآخرون يرسلون طلب رسالة'
              : 'Everyone — others send message requests'}
          </option>
          <option value="mutual">
            {ar ? 'المتابعات المتبادلة فقط' : 'Mutual follows only'}
          </option>
          <option value="nobody">{ar ? 'لا أحد' : 'Nobody'}</option>
        </select>
      </label>
      <label className="flex gap-2">
        <input
          type="checkbox"
          disabled={busy}
          checked={prefs.followNotifications !== false}
          onChange={(e) => change('followNotifications', e.target.checked)}
        />
        {ar ? 'إشعارات المتابعات' : 'Follow notifications'}
      </label>
      <div className="flex gap-3">
        {['requests', 'blocks'].map((kind) => (
          <button
            className="profile-button"
            aria-pressed={section === kind}
            key={kind}
            onClick={() => {
              setSection(kind)
              setPage(1)
            }}
          >
            {kind === 'requests'
              ? ar
                ? 'طلبات المتابعة'
                : 'Follow requests'
              : ar
                ? 'الحسابات المحظورة'
                : 'Blocked accounts'}
          </button>
        ))}
      </div>
      {records.isPending && <LoadingSkeleton count={3} />}
      {records.isError && (
        <button onClick={() => records.refetch()}>
          {ar ? 'إعادة المحاولة' : 'Retry'}
        </button>
      )}
      {records.data?.users.map((u) => (
        <div key={u._id} className="notification-row">
          <Link to={'/u/' + encodeURIComponent(u.username || u._id)}>
            <UserIdentity user={u} />
          </Link>
          <div className="flex gap-3">
            {(section === 'blocks' ? ['unblock'] : ['approve', 'reject']).map(
              (action) => (
                <button
                  key={action}
                  className="profile-button"
                  disabled={busy}
                  onClick={() =>
                    run(() =>
                      scoutRequest('/social/' + u._id + '/' + action, {
                        method: 'POST',
                      })
                    )
                  }
                >
                  {
                    {
                      approve: ar ? 'قبول' : 'Approve',
                      reject: ar ? 'رفض' : 'Reject',
                      unblock: ar ? 'إلغاء الحظر' : 'Unblock',
                    }[action]
                  }
                </button>
              )
            )}
          </div>
        </div>
      ))}
      {records.data?.users.length === 0 && (
        <p>
          {ar ? 'لا توجد حسابات في هذه القائمة' : 'No accounts in this list'}
        </p>
      )}
      <div className="flex gap-3">
        <button disabled={page === 1} onClick={() => setPage(page - 1)}>
          {ar ? 'السابق' : 'Previous'}
        </button>
        <button
          disabled={!records.data?.hasMore}
          onClick={() => setPage(page + 1)}
        >
          {ar ? 'التالي' : 'Next'}
        </button>
      </div>
    </section>
  )
}
