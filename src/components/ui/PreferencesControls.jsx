import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FaSun, FaMoon, FaGlobe, FaCheck } from 'react-icons/fa'
import useStore from '../../store/useStore'
import { useAccountActions, useSession } from '../../hooks/useSession'
import { accountRequest } from '../../services/accountApi'

export default function PreferencesControls({
  className = '',
  compact = false,
}) {
  const { t, i18n } = useTranslation()
  const { data: user } = useSession()
  const { acceptSession } = useAccountActions()
  const theme = useStore((state) => state.theme)
  const toggleTheme = useStore((state) => state.toggleTheme)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const currentLang = i18n.resolvedLanguage || i18n.language || 'en'
  const isArabic = currentLang.startsWith('ar')
  const accountTheme = user?.preferences?.theme
  const activeTheme =
    user && ['dark', 'light'].includes(accountTheme) ? accountTheme : theme

  const savePreference = async (body, after) => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const result = await accountRequest('/me/preferences', {
        method: 'PATCH',
        body,
      })
      await acceptSession(result)
      if (after) after()
    } catch (err) {
      setError(
        err.message ||
          (isArabic
            ? 'تعذر حفظ التفضيلات.'
            : 'Could not save preferences.')
      )
    } finally {
      setBusy(false)
    }
  }

  const changeTheme = (next) => {
    if (user) {
      if (accountTheme === next) return
      savePreference({ theme: next })
    } else if (activeTheme !== next) {
      toggleTheme()
    }
  }

  const changeLanguage = (lang) => {
    if (user) {
      const saved = user.preferences?.language || 'en'
      if (saved !== lang) {
        savePreference({ language: lang }, () => i18n.changeLanguage(lang))
      }
    } else {
      i18n.changeLanguage(lang)
    }
  }

  if (compact) {
    const compactButton =
      'flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-xl border border-border/60 bg-surface-muted/60 px-2.5 text-xs font-semibold text-foreground transition-all duration-200 cursor-pointer hover:border-primary/50 hover:text-primary disabled:opacity-60'
    const nextTheme = activeTheme === 'dark' ? 'light' : 'dark'
    return (
      <div className={`flex items-center gap-1.5 ${className}`}>
        <button
          type="button"
          disabled={busy}
          title={
            nextTheme === 'dark'
              ? t('settings.themeDark', 'Dark')
              : t('settings.themeLight', 'Light')
          }
          aria-label={
            nextTheme === 'dark'
              ? t('settings.themeDark', 'Dark')
              : t('settings.themeLight', 'Light')
          }
          onClick={() => changeTheme(nextTheme)}
          className={compactButton}
        >
          {activeTheme === 'dark' ? (
            <FaMoon className="text-xs" />
          ) : (
            <FaSun className="text-xs" />
          )}
        </button>
        <button
          type="button"
          disabled={busy}
          title={
            isArabic
              ? t('settings.english', 'English')
              : t('settings.arabic', 'العربية')
          }
          aria-label={
            isArabic
              ? t('settings.english', 'English')
              : t('settings.arabic', 'العربية')
          }
          onClick={() => changeLanguage(isArabic ? 'en' : 'ar')}
          className={compactButton}
        >
          <FaGlobe className="text-xs" />
          <span>{isArabic ? 'EN' : 'ع'}</span>
        </button>
        {error && (
          <span role="alert" title={error} className="text-xs text-accent">
            !
          </span>
        )}
      </div>
    )
  }

  return (
    <div className={`space-y-4 ${className}`}>
      <div className="space-y-1.5">
        <label className="text-xs font-medium text-muted flex items-center gap-1.5">
          {activeTheme === 'dark' ? (
            <FaMoon className="text-primary text-xs" />
          ) : (
            <FaSun className="text-primary text-xs" />
          )}
          <span>{t('settings.theme', 'Appearance')}</span>
        </label>
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-surface-muted/60 border border-border/40">
          <button
            type="button"
            disabled={busy}
            aria-pressed={activeTheme === 'dark'}
            onClick={() => changeTheme('dark')}
            className={`flex items-center justify-center gap-2 py-1.5 px-2.5 rounded-lg text-xs font-medium transition-all duration-200 cursor-pointer disabled:opacity-60 ${
              activeTheme === 'dark'
                ? 'bg-primary text-primary-foreground font-semibold shadow-sm'
                : 'text-muted hover:text-foreground'
            }`}
          >
            <FaMoon className="text-xs" />
            <span>{t('settings.themeDark', 'Dark')}</span>
          </button>
          <button
            type="button"
            disabled={busy}
            aria-pressed={activeTheme === 'light'}
            onClick={() => changeTheme('light')}
            className={`flex items-center justify-center gap-2 py-1.5 px-2.5 rounded-lg text-xs font-medium transition-all duration-200 cursor-pointer disabled:opacity-60 ${
              activeTheme === 'light'
                ? 'bg-primary text-primary-foreground font-semibold shadow-sm'
                : 'text-muted hover:text-foreground'
            }`}
          >
            <FaSun className="text-xs" />
            <span>{t('settings.themeLight', 'Light')}</span>
          </button>
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-medium text-muted flex items-center gap-1.5">
          <FaGlobe className="text-primary text-xs" />
          <span>{t('settings.language', 'Language')}</span>
        </label>
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-surface-muted/60 border border-border/40">
          <button
            type="button"
            disabled={busy}
            aria-pressed={!isArabic}
            onClick={() => changeLanguage('en')}
            className={`flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg text-xs font-medium transition-all duration-200 cursor-pointer disabled:opacity-60 ${
              !isArabic
                ? 'bg-primary text-primary-foreground font-semibold shadow-sm'
                : 'text-muted hover:text-foreground'
            }`}
          >
            {!isArabic && <FaCheck className="text-[10px]" />}
            <span>{t('settings.english', 'English')}</span>
          </button>
          <button
            type="button"
            disabled={busy}
            aria-pressed={isArabic}
            onClick={() => changeLanguage('ar')}
            className={`flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg text-xs font-medium transition-all duration-200 cursor-pointer disabled:opacity-60 ${
              isArabic
                ? 'bg-primary text-primary-foreground font-semibold shadow-sm'
                : 'text-muted hover:text-foreground'
            }`}
          >
            {isArabic && <FaCheck className="text-[10px]" />}
            <span>{t('settings.arabic', 'العربية')}</span>
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-xs text-accent">
          {error}
        </p>
      )}
    </div>
  )
}
