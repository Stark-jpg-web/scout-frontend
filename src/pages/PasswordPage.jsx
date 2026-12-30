import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import AuthCard from '../components/account/AuthCard'
import AccountField from '../components/account/AccountField'
import { accountRequest } from '../services/accountApi'
import { useAccountActions } from '../hooks/useSession'

export default function PasswordPage({ mode }) {
  const { token } = useParams()
  const { t } = useTranslation()
  const { acceptSession } = useAccountActions()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const reset = mode === 'reset'
  const validToken = /^[a-f0-9]{64}$/.test(token || '')
  const primary =
    'block min-h-12 w-full rounded-lg bg-primary px-4 py-3 text-center text-sm font-bold text-primary-foreground disabled:opacity-50'
  const submit = async (event) => {
    event.preventDefault()
    setError('')
    if (reset && password !== confirm) {
      setError(t('account.passwordMismatch'))
      return
    }
    if (busy) return
    setBusy(true)
    try {
      if (reset) {
        const result = await accountRequest(`/resetPassword/${token}`, {
          method: 'PATCH',
          body: { password, passwordConfirm: confirm },
        })
        await acceptSession(result)
        setPassword('')
        setConfirm('')
      } else await accountRequest('/forgotPassword', { body: { email } })
      setDone(true)
    } catch (err) {
      setError(
        t(
          `account.${err.status === 429 ? 'rateError' : reset && (err.status === 400 || err.status === 401) ? 'resetError' : 'networkError'}`
        )
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <AuthCard
      title={t(
        `account.${done ? (reset ? 'resetDoneTitle' : 'forgotDoneTitle') : reset ? 'resetTitle' : 'forgotTitle'}`
      )}
      description={t(
        `account.${done ? (reset ? 'resetDoneDesc' : 'forgotDoneDesc') : reset ? 'resetDesc' : 'forgotDesc'}`
      )}
    >
      {done ? (
        <>
          <p
            role="status"
            className="rounded-lg border border-primary/30 bg-primary/10 p-4 text-sm leading-6 text-foreground"
          >
            {t(reset ? 'account.resetSuccess' : 'account.forgotSuccess')}
          </p>
          <Link to={reset ? '/' : '/login'} className={primary}>
            {t(reset ? 'account.explore' : 'account.backToLogin')}
          </Link>
        </>
      ) : reset && !validToken ? (
        <>
          <p role="alert" className="text-sm leading-6 text-muted">
            {t('account.linkError')}
          </p>
          <Link className={primary} to="/forgot-password">
            {t('account.requestNew')}
          </Link>
        </>
      ) : (
        <form className="space-y-5" onSubmit={submit} aria-busy={busy}>
          {reset ? (
            <>
              <AccountField
                label={t('account.newPassword')}
                type="password"
                name="new-password"
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                required
                value={password}
                hint={t('account.passwordHint')}
                onChange={(e) => setPassword(e.target.value)}
              />
              <AccountField
                label={t('account.confirmPassword')}
                name="confirm-password"
                autoComplete="new-password"
                type="password"
                required
                minLength={8}
                maxLength={128}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </>
          ) : (
            <AccountField
              label={t('account.email')}
              name="email"
              autoComplete="email"
              type="email"
              dir="ltr"
              required
              maxLength={254}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          )}
          {error && (
            <p
              role="alert"
              className="rounded-lg border border-accent/40 bg-accent/10 p-3 text-sm leading-6 text-foreground"
            >
              {error}
            </p>
          )}
          <button className={primary} disabled={busy}>
            {t(
              busy
                ? 'account.working'
                : reset
                  ? 'account.savePassword'
                  : 'account.sendReset'
            )}
          </button>
          {reset && (
            <Link
              to="/forgot-password"
              className="inline-block text-sm text-primary underline underline-offset-4"
            >
              {t('account.requestNew')}
            </Link>
          )}
        </form>
      )}
      <Link
        to="/login"
        className="block min-h-11 text-center text-sm leading-[44px] text-muted underline"
      >
        {t('account.backToLogin')}
      </Link>
    </AuthCard>
  )
}
