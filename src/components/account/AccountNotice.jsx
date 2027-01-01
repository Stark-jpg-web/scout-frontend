import FoundingPromo from './FoundingPromo'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useSession } from '../../hooks/useSession'

export default function AccountNotice({ compact = false }) {
  const { t } = useTranslation()
  const { data: user } = useSession()
  if (user) return null
  return (
    <aside
      className={`rounded-xl border border-border bg-surface-elevated/50 ${compact ? 'p-3' : 'p-4'}`}
      aria-label={t('membership.title')}
    >
      <p className="text-sm font-semibold text-foreground">
        {t('membership.title')}
      </p>
      <p className="mt-1 text-xs leading-6 text-muted">
        {t('membership.library')}
      </p>
      {!compact && <FoundingPromo />}
      {!user && (
        <Link
          to="/login"
          className="mt-2 inline-block text-sm font-semibold text-primary underline underline-offset-4"
        >
          {t('account.optionalAccount')}
        </Link>
      )}
    </aside>
  )
}
