import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import AuthCard from '../components/account/AuthCard'
import AccountField from '../components/account/AccountField'
import { useAccountActions } from '../hooks/useSession'
import { accountRequest } from '../services/accountApi'

export default function ProviderPage() {
  const [params] = useSearchParams()
  const status = params.get('status')
  const { i18n } = useTranslation()
  const ar = i18n.language.startsWith('ar')
  const L = (en, a) => (ar ? a : en)
  const { acceptSession } = useAccountActions()
  const [values, setValues] = useState({
    username: '',
    dateOfBirth: '',
    acceptPrivacy: false,
  })
  const [errors, setErrors] = useState({})
  const [failure, setFailure] = useState('')
  const [busy, setBusy] = useState(false)
  const onboarding = useQuery({
    queryKey: ['provider-onboarding'],
    queryFn: () =>
      accountRequest('/providers/onboarding', { method: 'GET' }).then(
        (r) => r.data
      ),
    enabled: status === 'onboarding',
    retry: false,
    gcTime: 0,
  })
  const login = useQuery({
    queryKey: ['provider-confirm-session'],
    queryFn: () => accountRequest('/me', { method: 'GET' }),
    enabled: status === 'signed-in',
    retry: false,
    gcTime: 0,
  })
  useEffect(() => {
    if (login.data?.data?.user) {
      acceptSession(login.data).then(() => window.location.replace('/'))
    }
  }, [login.data, acceptSession])
  const value = (field) => values[field] ?? onboarding.data?.[field] ?? ''
  const change = (field) => (event) => {
    const next =
      event.target.type === 'checkbox'
        ? event.target.checked
        : event.target.value
    setValues((old) => ({ ...old, [field]: next }))
    setErrors((old) => ({ ...old, [field]: undefined }))
  }
  const errorText = (field) => {
    const code = errors[field]
    if (!code) return undefined
    if (code === 'taken')
      return L('This username is taken.', 'اسم المستخدم ده مستخدم بالفعل.')
    if (field === 'username')
      return L(
        'Use 3–30 letters, numbers or underscores.',
        'استخدم من ٣ لـ٣٠ حرف إنجليزي أو رقم أو شرطة سفلية.'
      )
    if (field === 'dateOfBirth')
      return L('Enter a valid birth date.', 'ادخل تاريخ ميلاد صحيح.')
    if (field === 'acceptPrivacy')
      return L(
        'Accept the privacy notice to continue.',
        'وافق على سياسة الخصوصية للمتابعة.'
      )
    return L(
      'Enter a valid name of up to 40 characters.',
      'اكتب اسم صحيح لا يزيد عن ٤٠ حرف.'
    )
  }
  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setFailure('')
    try {
      const result = await accountRequest('/providers/onboarding', {
        body: {
          ...values,
          firstName: value('firstName'),
          lastName: value('lastName'),
          language: ar ? 'ar' : 'en',
        },
      })
      await acceptSession(result)
      window.location.replace('/')
    } catch (error) {
      setErrors(
        Object.fromEntries(
          (error.fieldErrors || []).map((e) => [e.field, e.code])
        )
      )
      setFailure(
        L(
          'Could not complete your profile. Check your details or sign in again.',
          'تعذر استكمال ملفك. راجع بياناتك أو سجل الدخول مرة أخرى.'
        )
      )
      requestAnimationFrame(() =>
        document.querySelector('[aria-invalid="true"]')?.focus()
      )
    } finally {
      setBusy(false)
    }
  }
  if (status === 'signed-in' && !login.isError)
    return (
      <AuthCard title={L('Signing in…', 'جارٍ تسجيل الدخول…')}>
        <p role="status">{L('Connecting to Scout.', 'جارٍ الاتصال بسكاوت.')}</p>
      </AuthCard>
    )
  if (status !== 'onboarding' || onboarding.isError || login.isError)
    return (
      <AuthCard
        title={L('Sign-in could not be completed', 'تعذر استكمال تسجيل الدخول')}
        description={
          status === 'collision'
            ? L(
                'Sign in to your existing Scout account, then connect the provider in Preferences.',
                'سجل الدخول لحسابك الحالي واربط طريقة الدخول من التفضيلات.'
              )
            : L(
                'Start again to continue securely.',
                'ابدأ مرة أخرى للمتابعة بأمان.'
              )
        }
      >
        <Link to="/login" className="profile-primary">
          {L('Back to sign in', 'العودة لتسجيل الدخول')}
        </Link>
      </AuthCard>
    )
  return (
    <AuthCard
      title={L('Complete your Scout profile', 'استكمل ملفك على سكاوت')}
      description={L(
        'Choose a username and tell us a little about yourself.',
        'اختر اسم مستخدم وعرّفنا بنفسك.'
      )}
    >
      {onboarding.isPending ? (
        <p role="status">{L('Loading…', 'جارٍ التحميل…')}</p>
      ) : (
        <form onSubmit={submit} className="profile-stack">
          <p className="text-sm text-muted" dir="auto">
            {onboarding.data?.email}
          </p>
          <AccountField
            label={L('First name', 'الاسم الأول')}
            required
            maxLength={40}
            value={value('firstName')}
            onChange={change('firstName')}
            error={errorText('firstName')}
          />
          <AccountField
            label={L('Last name (optional)', 'اسم العائلة (اختياري)')}
            maxLength={40}
            value={value('lastName')}
            onChange={change('lastName')}
            error={errorText('lastName')}
          />
          <AccountField
            label={L('Username', 'اسم المستخدم')}
            required
            dir="ltr"
            value={values.username}
            onChange={change('username')}
            hint={
              '@' + values.username.trim().toLowerCase().replace(/\s+/g, '_')
            }
            error={errorText('username')}
          />
          <AccountField
            label={L('Date of birth', 'تاريخ الميلاد')}
            type="date"
            required
            max={new Date().toISOString().slice(0, 10)}
            value={values.dateOfBirth}
            onChange={change('dateOfBirth')}
            error={errorText('dateOfBirth')}
          />
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              required
              checked={values.acceptPrivacy}
              onChange={change('acceptPrivacy')}
              aria-invalid={!!errors.acceptPrivacy}
            />{' '}
            <span>
              {L('I accept the', 'أوافق على')}{' '}
              <Link
                to="/privacy"
                target="_blank"
                rel="noopener noreferrer"
                className="underline text-primary"
              >
                {L('privacy notice', 'سياسة الخصوصية')}
              </Link>
            </span>
          </label>
          {errors.acceptPrivacy && (
            <p role="alert" className="text-red-500 text-sm">
              {errorText('acceptPrivacy')}
            </p>
          )}
          <p className="text-muted text-sm">
            {L(
              'Favorites and watchlist are public by default. You can change privacy settings anytime.',
              'المفضلة وقائمة المشاهدة عامة افتراضياً. يمكنك تغيير الخصوصية في أي وقت.'
            )}
          </p>
          {failure && (
            <p role="alert" className="text-red-500 text-sm">
              {failure}
            </p>
          )}
          <button className="profile-primary" disabled={busy}>
            {busy
              ? L('Saving…', 'جارٍ الحفظ…')
              : L('Create account', 'إنشاء الحساب')}
          </button>
        </form>
      )}
    </AuthCard>
  )
}
