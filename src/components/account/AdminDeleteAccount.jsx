import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useSession } from '../../hooks/useSession'
import { accountRequest } from '../../services/accountApi'
import ProfileDialog from './ProfileDialog'

export default function AdminDeleteAccount({ user, ar }) {
  const { data: session } = useSession()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const path = `/${user._id}`
  const eligibleViewer =
    ['admin', 'owner'].includes(session?.role) && session._id !== user._id
  const eligibility = useQuery({
    queryKey: ['admin-account-deletion', session?._id, user._id],
    queryFn: ({ signal }) =>
      accountRequest(`${path}/deletion-eligibility`, { method: 'GET', signal }),
    enabled: eligibleViewer,
    retry: false,
  })

  if (!eligibleViewer || !eligibility.data?.data.canDelete) return null
  const label = ar ? 'حذف الحساب' : 'Delete account'

  async function remove(event) {
    event.preventDefault()
    if (busy) return
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    setBusy(true)
    setError('')
    try {
      await accountRequest(path, {
        method: 'DELETE',
        body: {
          username: form.get('username'),
          reason: form.get('reason'),
          password: form.get('password'),
        },
      })
      setOpen(false)
      navigate('/admin', { replace: true })
      void queryClient.invalidateQueries({ queryKey: ['account', 'admin'] })
      void queryClient.invalidateQueries({ queryKey: ['public-profile'] })
      void queryClient.invalidateQueries({
        queryKey: ['admin-account-deletion'],
      })
    } catch (err) {
      formElement.elements.namedItem('password').value = ''
      setError(
        ar ? 'تعذر حذف الحساب. تحقق من البيانات وحاول مجدداً.' : err.message
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button
        type="button"
        className="profile-button text-red-500"
        onClick={() => {
          setError('')
          setOpen(true)
        }}
      >
        {label}
      </button>
      {open && (
        <ProfileDialog
          title={label}
          onClose={() => {
            if (!busy) setOpen(false)
          }}
        >
          <form className="profile-stack" onSubmit={remove}>
            <p>
              {ar
                ? `سيتم تعطيل حساب @${user.username} وإخفاء ملفه العام وإيقاف وصوله إلى Scout.`
                : `Deleting @${user.username} disables sign-in and hides their public profile. The account can be restored for 30 days before personal data is purged.`}
            </p>
            <label className="profile-field">
              {ar ? 'سبب الحذف' : 'Deletion reason'}
              <textarea name="reason" required maxLength={500} rows={3} />
            </label>
            <label className="profile-field">
              {ar
                ? `اكتب ${user.username} للتأكيد`
                : `Type ${user.username} to confirm`}
              <input name="username" required autoComplete="off" />
            </label>
            <label className="profile-field">
              {ar ? 'كلمة مرورك الحالية' : 'Your current password'}
              <input
                type="password"
                name="password"
                required
                maxLength={256}
                autoComplete="current-password"
              />
            </label>
            {error && (
              <p role="alert" className="profile-feedback">
                {error}
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              <button className="profile-button text-red-500" disabled={busy}>
                {label}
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
