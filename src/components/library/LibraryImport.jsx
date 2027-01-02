import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import useStore from '../../store/useStore'
import { useCollections } from '../../hooks/useCollections'
import { scoutRequest } from '../../services/scoutApi'

const importedKey = (userId) => `scout-library-imported:${userId}`

function hasImported(userId) {
  try {
    return localStorage.getItem(importedKey(userId)) === '1'
  } catch {
    return false
  }
}

function rememberImport(userId) {
  try {
    localStorage.setItem(importedKey(userId), '1')
  } catch {
    // Storage can be unavailable in private browsing; the current render still hides the banner.
  }
  window.dispatchEvent(
    new CustomEvent('scout-library-imported', { detail: { userId } })
  )
}

export default function LibraryImport({ variant = 'banner' }) {
  const { i18n } = useTranslation()
  const ar = i18n.language.startsWith('ar')
  const { user, ratings, isPending } = useCollections()
  const queryClient = useQueryClient()
  const favorites = useStore((s) => s.favorites)
  const watchlist = useStore((s) => s.watchlist)
  const guestRatings = useStore((s) => s.ratings)
  const [importedIds, setImportedIds] = useState(() => new Set())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const count =
    Object.keys(favorites).length +
    Object.keys(watchlist).length +
    Object.keys(guestRatings).length
  const userId = user ? String(user._id) : ''
  const alreadyImported = Boolean(
    userId && (importedIds.has(userId) || hasImported(userId))
  )
  useEffect(() => {
    const onImported = (event) => {
      if (event.detail?.userId === userId)
        setImportedIds((current) => new Set(current).add(userId))
    }
    const onStorage = (event) => {
      if (event.key === importedKey(userId) && event.newValue === '1')
        setImportedIds((current) => new Set(current).add(userId))
    }
    window.addEventListener('scout-library-imported', onImported)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener('scout-library-imported', onImported)
      window.removeEventListener('storage', onStorage)
    }
  }, [userId])

  if (alreadyImported) return null
  if (variant === 'banner' && (!user || !count)) return null

  const importItems = async () => {
    if (!user || !count) return
    setBusy(true)
    setError('')
    try {
      for (const [category, entries] of Object.entries({
        favorites,
        watchlist,
        ratings: Object.fromEntries(
          Object.entries(guestRatings).filter(([key]) => !ratings[key])
        ),
      })) {
        const items = Object.entries(entries)
        for (let offset = 0; offset < items.length; offset += 100) {
          await scoutRequest('/library/sync', {
            method: 'POST',
            body: { [category]: Object.fromEntries(items.slice(offset, offset + 100)) },
          })
        }
      }
      await queryClient.invalidateQueries({ queryKey: ['account', user._id] })
      rememberImport(userId)
      setImportedIds((current) => new Set(current).add(userId))
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const title = ar
    ? 'استيراد البيانات من المتصفح إلى حسابك'
    : 'Import data from browser to your account'
  const description = ar
    ? 'استورد المفضلة وقائمة المشاهدة والتقييمات المحفوظة في هذا المتصفح إلى حسابك. سنحتفظ بالتقييمات الموجودة في حسابك، وتبقى المراجعات القديمة مسودات خاصة.'
    : 'Import favorites, watchlist and ratings saved in this browser into your account. Existing account ratings stay unchanged, and old reviews remain private drafts.'

  if (variant === 'section') {
    return (
      <section className="profile-section community-panel">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2>{title}</h2>
            <p className="text-sm text-muted mt-2">{description}</p>
            {error && (
              <p role="alert" className="profile-feedback">
                {error}
              </p>
            )}
          </div>
          {!user ? (
            <div className="flex flex-wrap gap-2">
              <Link className="profile-primary" to="/signup">
                {ar ? 'إنشاء حساب مجاني' : 'Create a free account'}
              </Link>
              <Link className="profile-button" to="/login">
                {ar ? 'تسجيل الدخول' : 'Log in'}
              </Link>
            </div>
          ) : count > 0 ? (
            <button
              className="profile-primary"
              disabled={busy || isPending}
              onClick={importItems}
            >
              {busy
                ? ar
                  ? 'جارٍ الاستيراد…'
                  : 'Importing…'
                : alreadyImported
                  ? ar
                    ? 'استيراد مجدداً'
                    : 'Import again'
                  : ar
                    ? 'استيراد إلى حسابي'
                    : 'Import into my account'}
            </button>
          ) : (
            <p className="text-sm text-muted">
              {ar
                ? 'لا توجد محفوظات في هذا المتصفح حالياً.'
                : 'No browser saves found right now.'}
            </p>
          )}
        </div>
        {user && count > 0 && alreadyImported && (
          <p className="text-sm text-muted">
            {ar
              ? `تم استيراد ${count} عنصراً من هذا المتصفح إلى حسابك.`
              : `${count} browser ${count === 1 ? 'save has' : 'saves have'} been imported to your account.`}
          </p>
        )}
      </section>
    )
  }

  return (
    <aside className="community-panel flex flex-wrap items-center justify-between gap-4">
      <div>
        <h3>
          {ar
            ? 'لديك محفوظات سابقة في هذا المتصفح'
            : 'Bring your previous browser saves with you'}
        </h3>
        <p className="text-sm text-muted mt-2">{description}</p>
        {error && (
          <p role="alert" className="profile-feedback">
            {error}
          </p>
        )}
      </div>
      <button
        className="profile-primary"
        disabled={busy || isPending}
        onClick={importItems}
      >
        {busy
          ? ar
            ? 'جارٍ الاستيراد…'
            : 'Importing…'
          : ar
            ? 'استيراد إلى حسابي'
            : 'Import into my account'}
      </button>
    </aside>
  )
}
