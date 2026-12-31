import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useSession } from '../../hooks/useSession'
import ProfileDialog from './ProfileDialog'

export default function AccountPrompt() {
  const { t } = useTranslation()
  const { data: user } = useSession()
  const location = useLocation()
  const [feature, setFeature] = useState(null)
  useEffect(() => {
    const open = (event) => setFeature(event.detail || 'collection')
    window.addEventListener('scout-require-account', open)
    return () => window.removeEventListener('scout-require-account', open)
  }, [])
  if (!feature || user) return null
  const returnTo = encodeURIComponent(location.pathname + location.search)
  return (
    <ProfileDialog title={t('membership.title')} onClose={() => setFeature(null)}>
      <div className="profile-stack">
        <p>{t('membership.' + feature, { defaultValue: t('membership.collection') })}</p>
        <ul className="list-disc ps-5 space-y-3 text-sm text-muted">
          <li>{t('membership.library')}</li>
          <li>{t('membership.discuss')}</li>
          <li>{t('membership.profile')}</li>
        </ul>
        <p className="text-sm">{t('membership.free')}</p>
        <Link className="profile-primary text-center" to={'/signup?returnTo=' + returnTo} onClick={() => setFeature(null)}>{t('membership.join')}</Link>
        <Link className="profile-text-button text-center" to={'/login?returnTo=' + returnTo} onClick={() => setFeature(null)}>{t('membership.signIn')}</Link>
        <button className="profile-text-button" onClick={() => setFeature(null)}>{t('membership.later')}</button>
      </div>
    </ProfileDialog>
  )
}
