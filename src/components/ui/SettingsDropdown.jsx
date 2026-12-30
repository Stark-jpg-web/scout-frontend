import { useState, useRef, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { FaCog } from 'react-icons/fa'
import useStore from '../../store/useStore'
import { useSession } from '../../hooks/useSession'
import PreferencesControls from './PreferencesControls'

function SettingsDropdown() {
  const { t, i18n } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef(null)
  const { data: user } = useSession()

  const storedTheme = useStore((state) => state.theme)
  const theme =
    user && ['dark', 'light'].includes(user.preferences?.theme)
      ? user.preferences.theme
      : storedTheme

  const currentLang = i18n.resolvedLanguage || i18n.language || 'en'
  const isArabic = currentLang.startsWith('ar')

  // Close when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false)
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
      document.addEventListener('touchstart', handleClickOutside)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('touchstart', handleClickOutside)
    }
  }, [isOpen])

  // Close on Escape key
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen])

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Settings Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="true"
        aria-label={t('settings.title', 'Settings & Preferences')}
        className={`flex items-center justify-center w-10 h-10 rounded-xl border transition-all duration-200 cursor-pointer ${
          isOpen
            ? 'bg-surface-elevated border-primary text-primary shadow-sm shadow-primary/20'
            : 'bg-surface border-border text-muted hover:text-foreground hover:bg-surface-elevated hover:border-border/80'
        }`}
      >
        <FaCog
          className={`text-lg transition-transform duration-300 ${
            isOpen ? 'rotate-90 text-primary' : ''
          }`}
        />
      </button>

      {/* Popover Menu */}
      {isOpen && (
        <div
          role="dialog"
          aria-label={t('settings.title', 'Preferences')}
          className={`absolute end-0 mt-2.5 w-72 rounded-2xl bg-surface/95 border border-border/80 backdrop-blur-xl p-4 shadow-2xl z-50 transition-all duration-200 ${
            isArabic ? 'text-right' : 'text-left'
          }`}
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-border/60">
            <span className="text-xs font-bold uppercase tracking-wider text-muted">
              {t('settings.title', 'Preferences')}
            </span>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-surface-muted text-foreground/80 border border-border/40">
              {isArabic ? 'العربية' : 'EN'} • {theme === 'dark' ? '🌙' : '☀️'}
            </span>
          </div>

          <PreferencesControls />
        </div>
      )}
    </div>
  )
}

export default SettingsDropdown
