import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useSession } from '../../hooks/useSession'
import { accountRequest } from '../../services/accountApi'
import { notifyMedia } from '../../utils/notifyMedia'
import ProfileDialog from './ProfileDialog'

const GRANTABLE_BADGES = [
  ['scout', 'Scout', 'Scout'],
  ['scouts-family', 'Scout’s Family', 'عائلة Scout'],
  ['early-bird', 'Early Bird', 'من الروّاد'],
  ['first-take', 'First Take', 'أول رأي'],
  ['movie-buff', 'Movie Buff', 'عاشق الأفلام'],
  ['binge-watcher', 'Binge Watcher', 'متابع مسلسلات'],
  ['critic', 'Critic', 'ناقد'],
  ['collector', 'Collector', 'جامع الأعمال'],
  ['explorer', 'Explorer', 'مستكشف'],
  ['cinephile', 'Cinephile', 'شغوف بالسينما'],
  ['veteran', 'Scout Veteran', 'عضو مخضرم'],
]

export default function AdminBadgeControl({ user, ar }) {
  const { data: session } = useSession()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [badge, setBadge] = useState('scouts-family')
  const [action, setAction] = useState('grant')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const eligibleViewer = ['admin', 'owner'].includes(session?.role)
  if (!eligibleViewer || !user?._id) return null
  if (session._id === user._id) return null
  if (user.role && user.role !== 'user' && session.role !== 'owner') return null

  const label = ar ? 'إدارة الشارات' : 'Manage badges'

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await accountRequest(`/admin/accounts/${user._id}/badges`, {
        method: 'PATCH',
        body: {
          badge,
          action,
          reason: reason.trim() || 'Admin badge update',
        },
      })
      setOpen(false)
      setReason('')
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['public-profile'] }),
        queryClient.invalidateQueries({ queryKey: ['account', 'admin'] }),
      ])
      notifyMedia(
        action === 'grant' ? 'badgeGranted' : 'badgeRevoked',
        { title: `@${user.username || user.firstName || ''}` },
        'success',
        session._id
      )
    } catch (err) {
      setError(
        ar ? 'تعذر تحديث الشارة. حاول مجدداً.' : err.message
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button
        type="button"
        className="profile-button"
        onClick={() => {
          setError('')
          setOpen(true)
        }}
      >
        {label}
      </button>
      {open && (
        <ProfileDialog
          title={`${label} · @${user.username || user.firstName || ''}`}
          onClose={() => {
            if (!busy) setOpen(false)
          }}
        >
          <form className="profile-stack" onSubmit={submit}>
            <label className="profile-field">
              {ar ? 'الإجراء' : 'Action'}
              <select
                value={action}
                onChange={(e) => setAction(e.target.value)}
              >
                <option value="grant">{ar ? 'منح شارة' : 'Grant badge'}</option>
                <option value="revoke">{ar ? 'إزالة شارة' : 'Revoke badge'}</option>
              </select>
            </label>
            <label className="profile-field">
              {ar ? 'الشارة' : 'Badge'}
              <select value={badge} onChange={(e) => setBadge(e.target.value)}>
                {GRANTABLE_BADGES.map(([key, en, arabic]) => (
                  <option key={key} value={key}>
                    {ar ? arabic : en}
                  </option>
                ))}
              </select>
            </label>
            <label className="profile-field">
              {ar ? 'السبب (اختياري)' : 'Reason (optional)'}
              <input
                type="text"
                maxLength={500}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={
                  ar ? 'مثال: تقديراً لمساهمته' : 'e.g. Community contribution'
                }
              />
            </label>
            {error && (
              <p role="alert" className="profile-feedback">
                {error}
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              <button className="profile-primary" disabled={busy}>
                {busy
                  ? ar
                    ? 'جارٍ الحفظ…'
                    : 'Saving…'
                  : action === 'grant'
                    ? ar
                      ? 'منح'
                      : 'Grant'
                    : ar
                      ? 'إزالة'
                      : 'Revoke'}
              </button>
              <button
                type="button"
                className="profile-button"
                disabled={busy}
                onClick={() => setOpen(false)}
              >
                {ar ? 'إلغاء' : 'Cancel'}
              </button>
            </div>
          </form>
        </ProfileDialog>
      )}
    </>
  )
}
