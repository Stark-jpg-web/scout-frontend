import { useState } from 'react'
import { avatarUrl } from '../../services/profileApi'
import { useTranslation } from 'react-i18next'

export default function UserIdentity({ user, children }) {
  const { i18n } = useTranslation()
  const handle = user?.username || user?.name
  const name =
    user?.firstName ||
    handle ||
    (i18n.language.startsWith('ar') ? 'حساب غير متاح' : 'Unavailable account')
  const src = avatarUrl(user?.avatar?.url)
  const [failed, setFailed] = useState('')
  return (
    <span className="scout-identity">
      <span className="scout-avatar" aria-hidden="true">
        {src && failed !== src ? (
          <img src={src} alt="" loading="lazy" onError={() => setFailed(src)} />
        ) : (
          name.slice(0, 1).toUpperCase()
        )}
      </span>
      <span className="scout-identity-text">
        <strong title={name}>{name}</strong>
        {handle && (
          <bdi dir="ltr" title={'@' + handle}>
            @{handle}
          </bdi>
        )}
        {children}
      </span>
    </span>
  )
}
