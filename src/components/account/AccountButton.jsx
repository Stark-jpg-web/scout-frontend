import { avatarUrl } from '../../services/profileApi'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useSession } from '../../hooks/useSession'

export default function AccountButton() {
  const { t } = useTranslation()
  const { data: user, isPending, isError, refetch } = useSession()
  const [retrying, setRetrying] = useState(false)
  return (
    <div className="flex items-center gap-2">
      {isError && (
        <button
          type="button"
          disabled={retrying}
          onClick={async () => {
            setRetrying(true)
            await refetch()
            setRetrying(false)
          }}
          title={t('account.sessionOffline')}
          aria-label={t('account.retrySession')}
          className="min-h-11 px-1 text-xs text-muted underline"
        >
          {t('account.retry')}
        </button>
      )}
      <Link
        to={user ? '/profile' : '/login'}
        className="inline-flex min-h-10 max-w-32 items-center rounded-lg border border-primary/40 px-3 text-sm font-semibold text-primary hover:bg-primary/10"
        aria-label={user ? t('account.yourAccount') : t('account.signIn')}
      >
        {user &&
          (user.avatar?.url ? (
            <img
              src={avatarUrl(user.avatar.url)}
              alt=""
              className="w-7 h-7 rounded-full object-cover me-2"
            />
          ) : (
            <span aria-hidden="true" className="me-2">
              {(user.firstName || user.name || '?').slice(0, 1).toUpperCase()}
            </span>
          ))}
        <span className="truncate">
          {user
            ? user.firstName || user.username || user.name
            : isPending
              ? t('account.account')
              : t('account.signIn')}
        </span>
      </Link>
    </div>
  )
}
