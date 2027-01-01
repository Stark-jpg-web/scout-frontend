import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useSession } from '../../hooks/useSession'

let dismissed = false
export default function GuestWelcome() {
  const { data: user, isPending } = useSession()
  const { pathname } = useLocation()
  const { i18n } = useTranslation()
  const ar = i18n.language.startsWith('ar')
  const [visible, setVisible] = useState(false)
  const discover = pathname === '/' || pathname === '/discover'
  useEffect(() => {
    if (isPending || user || !discover || dismissed) return
    const timer = setTimeout(() => setVisible(true), 4000)
    return () => clearTimeout(timer)
  }, [isPending, user, discover])
  if (!visible || user || !discover || dismissed) return null
  return (
    <aside
      className="guest-welcome"
      aria-label={ar ? 'حساب Scout المجاني' : 'Your free Scout account'}
    >
      <button
        className="profile-icon"
        aria-label={ar ? 'إغلاق' : 'Dismiss'}
        onClick={() => {
          dismissed = true
          setVisible(false)
        }}
      >
        ×
      </button>
      <strong>
        {ar ? 'ذوقك يستحق مكاناً خاصاً.' : 'Give your taste a home.'}
      </strong>
      <p>
        {ar
          ? 'احفظ مكتبتك عبر الأجهزة، وشارك تقييماتك واجمع الشارات. حساب مجاني بالكامل.'
          : 'Keep your library across devices, share reviews and collect badges. Completely free.'}
      </p>
      <Link className="profile-text-button" to="/signup">
        {ar ? 'أنشئ حساباً مجانياً' : 'Create your free account'} ↗
      </Link>
    </aside>
  )
}
