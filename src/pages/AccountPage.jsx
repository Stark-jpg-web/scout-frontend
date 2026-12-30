import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import AuthCard from '../components/account/AuthCard'
import AccountField from '../components/account/AccountField'
import { accountRequest } from '../services/accountApi'
import { useAccountActions, useSession } from '../hooks/useSession'

const primary =
  'min-h-12 w-full rounded-lg bg-primary px-4 py-3 text-sm font-bold text-primary-foreground transition hover:opacity-90 disabled:cursor-wait disabled:opacity-50'

export default function AccountPage() {
  const { t } = useTranslation()
  const location = useLocation()
  const { data: user, isError: sessionError } = useSession()
  const { acceptSession, signOut } = useAccountActions()
  const [token] = useState(() =>
    new URLSearchParams(location.hash.slice(1)).get('token')
  )
  const [stage, setStage] = useState(
    location.pathname === '/auth/continue' ? 'verify' : 'email'
  )
  const [email, setEmail] = useState('')
  const [ticket, setTicket] = useState('')
  const [step, setStep] = useState(0)
  const [profile, setProfile] = useState({
    firstName: '',
    lastName: '',
    username: '',
    dateOfBirth: '',
    password: '',
    acceptPrivacy: false,
  })
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    // Keep mailbox proof out of browser history and subsequent copied URLs.
    if (token)
      window.history.replaceState(window.history.state, '', location.pathname)
  }, [token, location.pathname])

  const update = (field) => (event) =>
    setProfile({
      ...profile,
      [field]:
        event.target.type === 'checkbox'
          ? event.target.checked
          : event.target.value,
    })
  const switchStage = (next) => {
    setError('')
    setPassword('')
    setStage(next)
  }
  const run = async (event) => {
    event.preventDefault()
    if (busy) return
    setError('')
    if (stage === 'signup' && step < 3) {
      setStep(step + 1)
      return
    }
    setBusy(true)
    try {
      if (stage === 'email') {
        await accountRequest('/access', { body: { email } })
        setStage('sent')
      } else if (stage === 'verify') {
        const result = await accountRequest('/access/verify', {
          body: { token },
        })
        setEmail(result.data.email)
        setTicket(result.data.signupTicket || '')
        setStage(result.data.next === 'signup' ? 'signup' : 'password')
      } else if (stage === 'password' || stage === 'direct') {
        const result = await accountRequest('/login', {
          body: { email, password },
        })
        await acceptSession(result)
        setPassword('')
      } else if (stage === 'signup') {
        const result = await accountRequest('/signup', {
          body: {
            ...profile,
            passwordConfirm: profile.password,
            signupTicket: ticket,
          },
        })
        await acceptSession(result)
        setProfile({
          firstName: '',
          lastName: '',
          username: '',
          dateOfBirth: '',
          password: '',
          acceptPrivacy: false,
        })
        setTicket('')
      }
    } catch (err) {
      const key =
        err.status === 429
          ? 'rateError'
          : err.status === 409
            ? 'conflictError'
            : (stage === 'password' || stage === 'direct') && err.status === 401
              ? 'loginError'
              : stage === 'verify' || (stage === 'signup' && err.status === 401)
                ? 'linkError'
                : err.status === 400
                  ? 'inputError'
                  : 'networkError'
      setError(t(`account.${key}`))
      if (stage === 'signup' && err.status === 409) setStep(1)
    } finally {
      setBusy(false)
    }
  }

  if (user)
    return (
      <AuthCard
        title={t('account.welcome', { name: user.firstName || user.name })}
        description={t('account.signedInDesc')}
      >
        <Link className={`${primary} block text-center`} to="/">
          {t('account.explore')}
        </Link>
        <p className="text-xs leading-6 text-muted">
          {t('account.storageNotice')}
        </p>
        {error && (
          <p role="alert" className="text-sm text-accent">
            {error}
          </p>
        )}
        <button
          type="button"
          disabled={busy}
          className="min-h-11 w-full text-sm text-muted underline"
          onClick={async () => {
            setBusy(true)
            try {
              await signOut()
              switchStage('email')
            } catch {
              setError(t('account.networkError'))
            } finally {
              setBusy(false)
            }
          }}
        >
          {t('account.signOut')}
        </button>
      </AuthCard>
    )

  const title =
    stage === 'signup'
      ? t(`account.step${step}Title`)
      : t(`account.${stage}Title`)
  const description =
    stage === 'signup'
      ? t(`account.step${step}Desc`)
      : t(`account.${stage}Desc`)
  return (
    <AuthCard title={title} description={description}>
      <div>
        {stage === 'signup' && (
          <div className="mb-5">
            <p className="text-xs font-semibold text-primary">
              {t('account.stepCount', { current: step + 1, total: 4 })}
            </p>
            <progress
              value={step + 1}
              max="4"
              aria-label={t('account.signupProgress')}
              className="mt-2 h-1 w-full accent-primary"
            />
          </div>
        )}
        {stage === 'sent' ? (
          <div className="space-y-5">
            <p
              role="status"
              className="rounded-lg border border-border bg-background p-4 text-sm leading-6 text-foreground"
            >
              {t('account.checkInbox', { email })}
            </p>
            <p className="text-xs leading-6 text-muted">
              {t('account.mailHint')}
            </p>
            <button
              type="button"
              className={primary}
              onClick={() => switchStage('email')}
            >
              {t('account.changeEmail')}
            </button>
            <button
              className="min-h-11 w-full text-sm text-primary underline"
              onClick={() => switchStage('direct')}
            >
              {t('account.usePassword')}
            </button>
          </div>
        ) : (
          <form onSubmit={run} className="space-y-5" aria-busy={busy}>
            {(stage === 'email' || stage === 'direct') && (
              <AccountField
                label={t('account.email')}
                type="email"
                autoComplete="email"
                dir="ltr"
                name="email"
                required
                maxLength={254}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            )}
            {stage === 'password' && (
              <p className="break-all text-sm text-muted" dir="ltr">
                {email}
              </p>
            )}
            {(stage === 'password' || stage === 'direct') && (
              <>
                <AccountField
                  label={t('account.password')}
                  type="password"
                  autoComplete="current-password"
                  name="password"
                  required
                  maxLength={128}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <Link
                  to="/forgot-password"
                  className="inline-block text-sm text-primary underline underline-offset-4"
                >
                  {t('account.forgotPassword')}
                </Link>
              </>
            )}
            {stage === 'verify' && (
              <p
                role={!token ? 'alert' : undefined}
                className="text-sm leading-6 text-muted"
              >
                {t(token ? 'account.verifyHint' : 'account.linkError')}
              </p>
            )}
            {stage === 'signup' && (
              <>
                {step === 0 && (
                  <>
                    <AccountField
                      label={t('account.firstName')}
                      name="given-name"
                      autoComplete="given-name"
                      required
                      maxLength={40}
                      value={profile.firstName}
                      onChange={update('firstName')}
                    />
                    <AccountField
                      label={t('account.lastName')}
                      name="family-name"
                      autoComplete="family-name"
                      maxLength={40}
                      value={profile.lastName}
                      onChange={update('lastName')}
                    />
                  </>
                )}
                {step === 1 && (
                  <AccountField
                    label={t('account.username')}
                    name="username"
                    autoComplete="username"
                    required
                    minLength={3}
                    maxLength={30}
                    pattern="[a-z0-9_]{3,30}"
                    hint={t('account.usernameHint')}
                    dir="ltr"
                    value={profile.username}
                    onChange={update('username')}
                  />
                )}
                {step === 2 && (
                  <AccountField
                    label={t('account.dateOfBirth')}
                    name="dateOfBirth"
                    type="date"
                    required
                    max={new Date().toISOString().slice(0, 10)}
                    hint={t('account.dateOfBirthHint')}
                    value={profile.dateOfBirth}
                    onChange={update('dateOfBirth')}
                  />
                )}
                {step === 3 && (
                  <>
                    <AccountField
                      label={t('account.password')}
                      name="new-password"
                      type="password"
                      autoComplete="new-password"
                      required
                      minLength={8}
                      maxLength={128}
                      hint={t('account.passwordHint')}
                      value={profile.password}
                      onChange={update('password')}
                    />
                    <label className="flex items-start gap-3 text-xs leading-6 text-muted">
                      <input
                        type="checkbox"
                        required
                        checked={profile.acceptPrivacy}
                        onChange={update('acceptPrivacy')}
                        className="mt-1 h-4 w-4 shrink-0 accent-primary"
                      />
                      <span>
                        {t('account.privacyAccept')}{' '}
                        <Link
                          to="/privacy"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary underline"
                        >
                          {t('footer.privacy')}
                        </Link>
                      </span>
                    </label>
                  </>
                )}
              </>
            )}
            {error && (
              <p
                role="alert"
                className="rounded-lg border border-accent/40 bg-accent/10 p-3 text-sm leading-6 text-foreground"
              >
                {error}
              </p>
            )}
            <button
              className={primary}
              disabled={busy || (stage === 'verify' && !token)}
            >
              {busy
                ? t('account.working')
                : stage === 'signup' && step === 3
                  ? t('account.createAccount')
                  : stage === 'direct' || stage === 'password'
                    ? t('account.signIn')
                    : t('account.continue')}
            </button>
            {stage === 'signup' && step > 0 && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setError('')
                  setStep(step - 1)
                }}
                className="min-h-11 w-full text-sm text-muted underline"
              >
                {t('account.back')}
              </button>
            )}
          </form>
        )}
      </div>
      {stage === 'email' && (
        <button
          type="button"
          className="min-h-11 w-full text-sm text-primary underline underline-offset-4"
          onClick={() => switchStage('direct')}
        >
          {t('account.usePassword')}
        </button>
      )}
      {stage === 'direct' && (
        <p className="text-center text-sm text-muted">
          {t('account.noAccount')}{' '}
          <Link
            to="/signup"
            className="inline-flex min-h-11 items-center text-primary underline"
          >
            {t('account.createOne')}
          </Link>
        </p>
      )}
      {(stage === 'password' || stage === 'verify' || stage === 'signup') && (
        <button
          type="button"
          className="min-h-11 w-full text-sm text-muted underline"
          onClick={() => switchStage('email')}
        >
          {t('account.startAgain')}
        </button>
      )}
      {sessionError && (
        <p className="text-xs leading-5 text-muted">
          {t('account.sessionOffline')}
        </p>
      )}
    </AuthCard>
  )
}
