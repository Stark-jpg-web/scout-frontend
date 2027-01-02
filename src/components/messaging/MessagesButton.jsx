import { Link } from 'react-router-dom'
import { FaRegCommentDots } from 'react-icons/fa'
import { useTranslation } from 'react-i18next'
import { useSession } from '../../hooks/useSession'
import { useMessaging } from '../../hooks/useMessaging'
export default function MessagesButton() {
  const { data: user } = useSession()
  const { unread } = useMessaging()
  const { i18n } = useTranslation()
  if (!user) return null
  return (
    <Link
      to="/messages"
      className="profile-button notification-bell"
      aria-label={
        i18n.language.startsWith('ar')
          ? `الرسائل، ${unread} غير مقروءة`
          : `Messages, ${unread} unread`
      }
    >
      <FaRegCommentDots aria-hidden="true" />
      {unread > 0 && (
        <span className="notification-badge" aria-hidden="true">
          {unread > 99 ? '99+' : unread}
        </span>
      )}
    </Link>
  )
}
