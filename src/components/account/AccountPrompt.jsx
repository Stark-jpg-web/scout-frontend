import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useSession } from '../../hooks/useSession'
import FoundingPromo from './FoundingPromo'
import ProfileDialog from './ProfileDialog'

export default function AccountPrompt() {
  const { t } = useTranslation()
  const { data: user } = useSession()
  const location = useLocation()
  const [feature, setFeature] = useState(null)
  const triggerRef = useRef(null)

  useEffect(() => {
    const open = (event) => {
      triggerRef.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null
      setFeature(event.detail || 'collection')
    }
    window.addEventListener('scout-require-account', open)
    return () => window.removeEventListener('scout-require-account', open)
  }, [])

  useEffect(() => {
    if (!user || !feature) return undefined
    const timer = setTimeout(() => {
      triggerRef.current = null
      setFeature(null)
    }, 0)
    return () => clearTimeout(timer)
  }, [user, feature])

  if (!feature || user) return null

  const close = (restoreFocus) => {
    const trigger = triggerRef.current
    triggerRef.current = null
    setFeature(null)
    if (restoreFocus && trigger?.isConnected) {
      setTimeout(() => trigger.focus(), 0)
    }
  }
  const returnTo = encodeURIComponent(location.pathname + location.search)
  return (
    <ProfileDialog title={t('membership.title')} onClose={() => close(true)}>
      <div className="profile-stack">
        <FoundingPromo />
        <p>
          {t('membership.' + feature, {
            defaultValue: t('membership.collection'),
          })}
        </p>
        <ul className="list-disc ps-5 space-y-3 text-sm text-muted">
          <li>{t('membership.library')}</li>
          <li>{t('membership.discuss')}</li>
          <li>{t('membership.profile')}</li>
        </ul>
        <p className="text-sm">{t('membership.free')}</p>
        <Link
          className="profile-primary text-center"
          to={'/signup?returnTo=' + returnTo}
          onClick={() => close(false)}
        >
          {t('membership.join')}
        </Link>
        <Link
          className="profile-text-button text-center"
          to={'/login?returnTo=' + returnTo}
          onClick={() => close(false)}
        >
          {t('membership.signIn')}
        </Link>
        <button className="profile-text-button" onClick={() => close(true)}>
          {t('membership.later')}
        </button>
      </div>
    </ProfileDialog>
  )
}
