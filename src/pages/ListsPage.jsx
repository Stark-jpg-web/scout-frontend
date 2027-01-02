import { notifyMedia } from '../utils/notifyMedia'
import { sessionKey } from '../hooks/useSession'
import LoadingSkeleton from '../components/ui/LoadingSkeleton'
import { useState } from 'react'
import { Link, useParams, useSearchParams, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { scoutRequest } from '../services/scoutApi'
import { useSession } from '../hooks/useSession'
import { useDebounce } from '../hooks/useDebounce'
import { getImageUrl } from '../utils/constants'
import UserIdentity from '../components/account/UserIdentity'
import ProfileDialog from '../components/account/ProfileDialog'
import MediaPicker from '../components/media/MediaPicker'
import ListCommunity from '../components/library/ListCommunity'

export default function ListsPage() {
  const { id } = useParams(),
    { data: user } = useSession(),
    { i18n } = useTranslation()
  const ar = i18n.language.startsWith('ar'),
    L = (en, arabic) => (ar ? arabic : en)
  return id ? (
    <Detail
      key={id + ':' + (user?._id || 'guest')}
      id={id}
      user={user}
      L={L}
      ar={ar}
    />
  ) : (
    <Directory key={user?._id || 'guest'} user={user} L={L} />
  )
}
function useListQuery(user, path, enabled = true) {
  return useQuery({
    queryKey: ['lists', user?._id || 'guest', path],
    queryFn: ({ signal }) =>
      scoutRequest('/lists' + path, { signal }).then((r) => r.data),
    enabled,
    staleTime: 0,
  })
}
function PageButtons({ page, setPage, more, L }) {
  return (
    (page > 1 || more) && (
      <div className="scout-list-actions scout-page-actions">
        <button
          className="profile-button"
          disabled={page === 1}
          onClick={() => setPage(page - 1)}
        >
          {L('Previous', 'السابق')}
        </button>
        <span>{L(`Page ${page}`, `الصفحة ${page}`)}</span>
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
function Card({ item, L }) {
  return (
    <article className="scout-list-card">
      <Link to={'/lists/' + item._id}>
        <div className="scout-list-covers">
          {item.covers.filter(Boolean).map((p, i) => (
            <img key={i} loading="lazy" src={getImageUrl(p, 'w342')} alt="" />
          ))}
        </div>
        <h3 className="font-bold mt-2">{item.name}</h3>
        <p className="text-sm text-muted line-clamp-2" dir="auto">
          {item.description}
        </p>
      </Link>
      <span className="text-sm text-muted">
        {item.count} {L('titles', 'عمل')}
        {' · '}
        {item.ratingCount
          ? `★ ${item.ratingAverage?.toFixed(1)}/10 · ${item.ratingCount} ${L('ratings', 'تقييمات')}`
          : L('No ratings yet', 'لا توجد تقييمات بعد')}
      </span>
      <Link
        to={'/u/' + encodeURIComponent(item.owner.username || item.owner._id)}
      >
        <UserIdentity user={item.owner} />
      </Link>
    </article>
  )
}
function Shelf({ query, title, L }) {
  return (
    <section className="profile-stack">
      <h2 className="text-xl font-bold">{title}</h2>
      {query.isPending ? (
        <LoadingSkeleton variant="rows" />
      ) : query.isError ? (
        <button className="profile-button" onClick={() => query.refetch()}>
          {L('Retry', 'إعادة المحاولة')}
        </button>
      ) : query.data?.items.length ? (
        <div className="scout-list-grid">
          {query.data.items.map((item) => (
            <Card key={item._id} item={item} L={L} />
          ))}
        </div>
      ) : (
        <p className="text-muted">{L('No lists yet.', 'لا توجد قوائم بعد.')}</p>
      )}
    </section>
  )
}
function Directory({ user, L }) {
  const [params, setParams] = useSearchParams(),
    mine = params.get('tab') === 'mine'
  const [page, setPage] = useState(1),
    [followingPage, setFollowingPage] = useState(1),
    [search, setSearch] = useState(''),
    [create, setCreate] = useState(false)
  const q = useDebounce(search, 350),
    client = useQueryClient(),
    nav = useNavigate()
  const query = useListQuery(
    user,
    '?scope=' +
      (mine ? 'mine' : 'public') +
      '&page=' +
      page +
      '&q=' +
      encodeURIComponent(q),
    !mine || !!user
  )
  const spotlight = useListQuery(user, '?scope=spotlight', !mine && !q)
  const following = useListQuery(
    user,
    '?scope=following&page=' + followingPage,
    !mine && !q && !!user
  )
  return (
    <main className="profile-stack">
      <div className="profile-section-heading">
        <h1 className="text-3xl font-bold">{L('Lists', 'القوائم')}</h1>
        {user && (
          <button className="profile-primary" onClick={() => setCreate(true)}>
            {L('Create list', 'إنشاء قائمة')}
          </button>
        )}
      </div>
      <div className="scout-list-actions">
        {[true, false].map((v) => (
          <button
            key={String(v)}
            aria-pressed={mine === v}
            className={mine === v ? 'profile-primary' : 'profile-button'}
            onClick={() => {
              setParams({ tab: v ? 'mine' : 'public' })
              setPage(1)
              setSearch('')
            }}
          >
            {v ? L('My Lists', 'قوائمي') : L('Public Lists', 'القوائم العامة')}
          </button>
        ))}
      </div>
      {mine && !user ? (
        <Link to="/login" className="profile-primary">
          {L('Sign in to create lists', 'سجّل الدخول لإنشاء قوائم')}
        </Link>
      ) : (
        <>
          <input
            aria-label={L('Search lists', 'ابحث عن قوائم')}
            placeholder={L('Search lists…', 'ابحث عن قوائم…')}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
          />
          {!mine && !q && (
            <>
              {user && (
                <>
                  <Shelf
                    title={L('From people you follow', 'من تتابعهم')}
                    query={following}
                    L={L}
                  />
                  <PageButtons
                    page={followingPage}
                    setPage={setFollowingPage}
                    more={following.data?.hasMore}
                    L={L}
                  />
                </>
              )}
              <Shelf
                title={L('Scout Spotlight', 'مختارات Scout')}
                query={spotlight}
                L={L}
              />
            </>
          )}
          <Shelf
            title={
              mine
                ? L('Your lists', 'قوائمك')
                : L('Explore lists', 'استكشف القوائم')
            }
            query={query}
            L={L}
          />
          <PageButtons
            page={page}
            setPage={setPage}
            more={query.data?.hasMore}
            L={L}
          />
        </>
      )}
      {create && (
        <Metadata
          L={L}
          onClose={() => setCreate(false)}
          onSave={async (body) => {
            const r = await scoutRequest('/lists', { method: 'POST', body })
            await client.invalidateQueries({ queryKey: ['lists'] })
            nav('/lists/' + r.data.list._id)
          }}
        />
      )}
    </main>
  )
}
function Metadata({ list, L, onClose, onSave }) {
  const [form, setForm] = useState({
      name: list?.name || '',
      description: list?.description || '',
      audience: list?.audience || 'only_me',
    }),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  return (
    <ProfileDialog
      title={
        list ? L('Edit list', 'تعديل قائمة') : L('New list', 'قائمة جديدة')
      }
      onClose={onClose}
    >
      <form
        className="profile-stack"
        onSubmit={async (e) => {
          e.preventDefault()
          setBusy(true)
          setError('')
          try {
            await onSave(form)
            onClose()
          } catch {
            setError(
              L(
                'Could not save. Check the list limit and retry.',
                'تعذر الحفظ. تحقق من الحد وأعد المحاولة.'
              )
            )
          } finally {
            setBusy(false)
          }
        }}
      >
        <label className="profile-field">
          {L('Name', 'الاسم')}
          <input
            required
            maxLength={100}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </label>
        <label className="profile-field">
          {L('Description (optional)', 'الوصف (اختياري)')}
          <textarea
            maxLength={2000}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </label>
        <label className="profile-field">
          {L('Privacy', 'الخصوصية')}
          <select
            value={form.audience}
            onChange={(e) => setForm({ ...form, audience: e.target.value })}
          >
            <option value="only_me">{L('Only me', 'أنا فقط')}</option>
            <option value="followers">{L('Followers', 'المتابعون')}</option>
            <option value="public">{L('Public', 'عام')}</option>
          </select>
        </label>
        <button
          className="profile-primary"
          disabled={busy || !form.name.trim()}
        >
          {L('Save', 'حفظ')}
        </button>
        {error && <p role="alert">{error}</p>}
      </form>
    </ProfileDialog>
  )
}
function Detail({ id, user, L, ar }) {
  const [page, setPage] = useState(1),
    [dialog, setDialog] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [note, setNote] = useState(''),
    [entry, setEntry] = useState(null)
  const query = useListQuery(user, '/' + id + '?page=' + page),
    list = query.data?.list,
    client = useQueryClient(),
    nav = useNavigate()
  const own = !!user && list?.owner?._id === user._id
  const [pendingAdd, setPendingAdd] = useState(null)
  async function edit(body) {
    if (busy) return
    setBusy(true)
    setError('')
    if (body.action === 'add') setPendingAdd(body.title)
    const key = ['lists', user?._id || 'guest', '/' + id + '?page=' + page]
    const sameSession = () => client.getQueryData(sessionKey)?._id === user?._id
    await client.cancelQueries({ queryKey: key })
    const previous = client.getQueryData(key)
    const entries = [...list.entries]
    const index = entries.findIndex((e) => e._id === body.entryId)
    const nextIndex = index + (body.direction === 'up' ? -1 : 1)
    const optimistic =
      index >= 0 &&
      (body.action === 'note' ||
        body.action === 'remove' ||
        (body.action === 'move' &&
          nextIndex >= 0 &&
          nextIndex < entries.length))
    if (optimistic && previous) {
      if (body.action === 'note')
        entries[index] = { ...entries[index], note: body.note }
      else if (body.action === 'remove') entries.splice(index, 1)
      else
        [entries[index], entries[nextIndex]] = [
          entries[nextIndex],
          entries[index],
        ]
      client.setQueryData(key, {
        ...previous,
        list: {
          ...list,
          entries,
          count: list.count - Number(body.action === 'remove'),
          revision: list.revision + 1,
        },
      })
    }
    try {
      await scoutRequest('/lists/' + id, {
        method: 'PATCH',
        body: { ...body, revision: list.revision },
      })
      if (sameSession()) {
        setDialog('')
        if (optimistic)
          void client.invalidateQueries({ queryKey: ['lists', user._id] })
        else await client.invalidateQueries({ queryKey: ['lists', user._id] })
      }
    } catch (e) {
      if (!sameSession()) throw e
      if (optimistic && previous) {
        client.setQueryData(key, previous)
        notifyMedia('actionFailed', null, 'error', user._id)
        void query.refetch()
        throw e
      }
      setError(
        e.status === 409
          ? L(
              'List changed or title already exists. Reloaded.',
              'تغيرت القائمة أو العمل موجود بالفعل. تم التحديث.'
            )
          : L('Unable to save changes.', 'تعذر حفظ التغييرات.')
      )
      await query.refetch()
      throw e
    } finally {
      setBusy(false)
      setPendingAdd(null)
    }
  }
  if (query.isPending) return <LoadingSkeleton variant="rows" />
  if (!list || query.isError)
    return (
      <div className="profile-stack">
        <p>{L('List unavailable', 'القائمة غير متاحة')}</p>
        <Link to="/lists">{L('Back to lists', 'العودة للقوائم')}</Link>
        <button onClick={() => query.refetch()}>
          {L('Retry', 'إعادة المحاولة')}
        </button>
      </div>
    )
  return (
    <main className="profile-stack">
      <Link className="profile-button self-start" to="/lists">
        {L('All lists', 'كل القوائم')}
      </Link>
      <div className="scout-list-card">
        <h1 className="text-3xl font-bold" dir="auto">
          {list.name}
        </h1>
        <Link to={'/u/' + (list.owner.username || list.owner._id)}>
          <UserIdentity user={list.owner} />
        </Link>
        <p className="whitespace-pre-wrap" dir="auto">
          {list.description}
        </p>
        <p className="text-muted">
          {list.count} {L('titles', 'عمل')}
        </p>
        <div className="scout-list-actions">
          {own && (
            <>
              <button
                className="profile-primary"
                onClick={() => setDialog('add')}
              >
                {L('Add title', 'إضافة عمل')}
              </button>
              <button
                className="profile-button"
                onClick={() => setDialog('edit')}
              >
                {L('Edit list', 'تعديل القائمة')}
              </button>
              <button
                className="profile-button"
                onClick={() => setDialog('delete')}
              >
                {L('Delete list', 'حذف القائمة')}
              </button>
            </>
          )}
          <button
            className="profile-button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(location.href)
                setError(L('Link copied', 'تم نسخ الرابط'))
              } catch {
                setError(
                  L(
                    'Copy the page address to share.',
                    'انسخ عنوان الصفحة للمشاركة.'
                  )
                )
              }
            }}
          >
            {L('Share link', 'مشاركة الرابط')}
          </button>
        </div>
      </div>
      {error && <p role="status">{error}</p>}
      <a href="#list-discussion" className="profile-text-button self-start">
        {L('Discussion & reviews', 'النقاش والمراجعات')}
      </a>
      {list.entries.map((e, i) => (
        <article key={e._id} className="scout-list-entry">
          <Link to={'/' + e.mediaType + '/' + e.mediaId}>
            <img
              src={getImageUrl(e.posterPath, 'w185')}
              alt=""
              loading="lazy"
            />
          </Link>
          <div className="scout-list-entry-content">
            <Link
              to={'/' + e.mediaType + '/' + e.mediaId}
              className="font-semibold"
            >
              {e.title || '#' + e.mediaId}
            </Link>
            <p className="whitespace-pre-wrap text-muted" dir="auto">
              {e.note}
            </p>
            {own && (
              <div className="scout-list-actions">
                <button
                  className="profile-button"
                  disabled={busy || (page === 1 && i === 0)}
                  onClick={() =>
                    edit({
                      action: 'move',
                      entryId: e._id,
                      direction: 'up',
                    }).catch(() => {})
                  }
                >
                  {L('Move up', 'نقل لأعلى')}
                </button>
                <button
                  className="profile-button"
                  disabled={
                    busy || (!list.hasMore && i === list.entries.length - 1)
                  }
                  onClick={() =>
                    edit({
                      action: 'move',
                      entryId: e._id,
                      direction: 'down',
                    }).catch(() => {})
                  }
                >
                  {L('Move down', 'نقل لأسفل')}
                </button>
                <button
                  className="profile-button"
                  onClick={() => {
                    setEntry(e)
                    setNote(e.note || '')
                    setDialog('note')
                  }}
                >
                  {L('Edit note', 'تعديل الملاحظة')}
                </button>
                <button
                  className="profile-button"
                  disabled={busy}
                  onClick={() =>
                    edit({ action: 'remove', entryId: e._id }).catch(() => {})
                  }
                >
                  {L('Remove', 'إزالة')}
                </button>
              </div>
            )}
          </div>
        </article>
      ))}
      <PageButtons page={page} setPage={setPage} more={list.hasMore} L={L} />
      <ListCommunity
        id={id}
        ownerId={list.owner?._id}
        user={user}
        L={L}
        ar={ar}
      />
      {dialog === 'edit' && (
        <Metadata
          L={L}
          list={list}
          onClose={() => setDialog('')}
          onSave={(body) => edit({ action: 'metadata', ...body })}
        />
      )}
      {dialog === 'add' && (
        <ProfileDialog
          title={L('Add a movie or TV show', 'أضف فيلمًا أو مسلسلًا')}
          onClose={() => setDialog('')}
        >
          {pendingAdd && (
            <p
              role="status"
              className="rounded-lg border border-border p-3"
              dir="auto"
            >
              {L('Adding…', 'جارٍ الإضافة…')} {pendingAdd}
            </p>
          )}
          <MediaPicker
            disabled={busy}
            onSelect={(m) =>
              edit({
                action: 'add',
                mediaId: m.id,
                mediaType: m.mediaType,
                title: m.title || m.name,
                posterPath: m.poster_path,
              }).catch(() => {})
            }
          />
          {error && <p role="alert">{error}</p>}
        </ProfileDialog>
      )}
      {dialog === 'note' && (
        <ProfileDialog
          title={L('List note', 'ملاحظة القائمة')}
          onClose={() => setDialog('')}
        >
          <form
            className="profile-stack"
            onSubmit={(e) => {
              e.preventDefault()
              edit({ action: 'note', entryId: entry._id, note }).catch(() => {})
            }}
          >
            <label className="profile-field">
              {L('Note', 'الملاحظة')}
              <textarea
                value={note}
                rows={5}
                maxLength={2000}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <div className="profile-dialog-actions">
              <button
                type="button"
                className="profile-button"
                disabled={busy}
                onClick={() => setDialog('')}
              >
                {L('Cancel', 'إلغاء')}
              </button>
              <button className="profile-primary" disabled={busy}>
                {L('Save', 'حفظ')}
              </button>
            </div>
          </form>
        </ProfileDialog>
      )}
      {dialog === 'delete' && (
        <ProfileDialog
          title={L('Delete this list?', 'حذف هذه القائمة؟')}
          onClose={() => setDialog('')}
        >
          <p>{L('Your library stays unchanged.', 'لن تتغير مكتبتك.')}</p>
          <button
            className="profile-primary"
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              try {
                await scoutRequest('/lists/' + id, { method: 'DELETE' })
                await client.invalidateQueries({ queryKey: ['lists'] })
                nav('/lists?tab=mine')
              } catch {
                setError(L('Unable to delete', 'تعذر الحذف'))
                setBusy(false)
              }
            }}
          >
            {L('Delete', 'حذف')}
          </button>
          {error && <p role="alert">{error}</p>}
        </ProfileDialog>
      )}
    </main>
  )
}
