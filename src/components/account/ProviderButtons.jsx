import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { accountRequest } from '../../services/accountApi'
import AccountField from './AccountField'
import { FaApple } from 'react-icons/fa'
import { FcGoogle } from 'react-icons/fc'

export default function ProviderButtons({
  link = false,
  providerOnly = false,
}) {
  const { i18n } = useTranslation()
  const ar = i18n.language.startsWith('ar')
  const L = (en, a) => (ar ? a : en)
  const [busy, setBusy] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const availability = useQuery({
    queryKey: ['provider-availability'],
    queryFn: () =>
      accountRequest('/providers', { method: 'GET' }).then((r) => r.data),
    staleTime: 300000,
    retry: false,
  })
  const providers = [
    ['google', 'Google', FcGoogle],
    ['apple', 'Apple', FaApple],
  ].filter(([id]) => availability.data?.[id])
  if (!providers.length) return null
  const start = async (id) => {
    setBusy(id)
    setError('')
    try {
      const result = await accountRequest(
        `/providers/${id}/${link ? 'link' : 'start'}`,
        { body: link ? { password } : {} }
      )
      const url = new URL(result.data.url)
      if (
        url.origin !==
        (id === 'google'
          ? 'https://accounts.google.com'
          : 'https://appleid.apple.com')
      )
        throw new Error('Invalid provider')
      window.location.assign(url.href)
    } catch {
      setError(
        L(
          'Could not start sign-in. Check your password if linking, or try again.',
          'تعذر بدء تسجيل الدخول. تأكد من كلمة المرور عند الربط أو حاول مرة أخرى.'
        )
      )
      setBusy('')
    }
  }
  return (
    <div className="profile-stack">
      {link && (
        <>
          <h3 className="font-semibold">
            {L('Connect a sign-in provider', 'اربط طريقة تسجيل دخول')}
          </h3>
          <p className="text-muted text-sm">
            {L(
              'Link Google or Apple to this account. Existing accounts are never merged automatically.',
              'اربط جوجل أو آبل بالحساب الحالي. لا يتم دمج الحسابات تلقائياً.'
            )}
          </p>
          {!providerOnly && (
            <AccountField
              label={L('Current password', 'كلمة المرور الحالية')}
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          )}
        </>
      )}
      {providers.map(([id, name, Icon]) => (
        <button
          key={id}
          type="button"
          disabled={!!busy || (link && !providerOnly && !password)}
          className={`scout-provider-button scout-provider-${id}`}
          onClick={() => start(id)}
        >
          <Icon aria-hidden="true" size={20} />
          <span>
            {busy === id
              ? L('Connecting…', 'جارٍ الاتصال…')
              : link
                ? L(`Link ${name}`, `ربط ${name}`)
                : L(`Continue with ${name}`, `المتابعة باستخدام ${name}`)}
          </span>
        </button>
      ))}
      {error && (
        <p role="alert" className="text-red-500 text-sm">
          {error}
        </p>
      )}
    </div>
  )
}
