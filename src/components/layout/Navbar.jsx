import { useCallback, useRef, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { FaSignOutAlt } from 'react-icons/fa'
import BrandLogo from '../ui/BrandLogo'
import PreferencesControls from '../ui/PreferencesControls'
import SettingsDropdown from '../ui/SettingsDropdown'
import AccountButton from '../account/AccountButton'
import MessagesButton from '../messaging/MessagesButton'
import NotificationBell from '../account/NotificationBell'
import { useAccountActions, useSession } from '../../hooks/useSession'
import { useDismissMenu } from '../../hooks/useDismissMenu'

export default function Navbar() {
  const { t, i18n } = useTranslation()
  const ar = i18n.language.startsWith('ar')
  const { data: user } = useSession()
  const { signOut } = useAccountActions()
  const [open, setOpen] = useState(false)
  const headerRef = useRef(null)
  const closeMenu = useCallback(() => setOpen(false), [])
  useDismissMenu(open, headerRef, closeMenu)
  const [signingOut, setSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState('')
  const links = [
    ['/', 'discover'],
    ['/search', 'search'],
    ['/favorites', 'favorites'],
    ['/watchlist', 'watchlist'],
    ['/lists', 'lists'],
  ]
  const navigation = links.map(([to, key]) => (
    <NavLink
      key={to}
      to={to}
      end={to === '/'}
      onClick={() => setOpen(false)}
      className={({ isActive }) =>
        `rounded-xl px-3 py-3 text-sm font-medium ${isActive ? 'text-primary bg-surface-elevated' : 'text-muted hover:text-foreground'}`
      }
    >
      {t(`navigation.${key}`)}
    </NavLink>
  ))
  const profileShortcuts = user
    ? [
        ['/profile', ar ? 'نظرة عامة' : 'Overview'],
        ['/profile?tab=favorites', ar ? 'المفضلة' : 'Favorites'],
        ['/profile?tab=activity', ar ? 'النشاط' : 'Activity'],
        ['/profile?tab=badges', ar ? 'الشارات' : 'Badges'],
        ...(['moderator', 'admin', 'owner'].includes(user.role)
          ? [['/admin', ar ? 'الإدارة' : 'Administration']]
          : []),
        ['/profile?tab=preferences', ar ? 'التفضيلات' : 'Preferences'],
        ...(user.username
          ? [
              [
                `/u/${encodeURIComponent(user.username)}`,
                ar ? 'الملف العام' : 'Public profile',
              ],
            ]
          : []),
      ]
    : []
  const handleSignOut = async () => {
    if (signingOut) return
    setSigningOut(true)
    setSignOutError('')
    try {
      await signOut()
      setOpen(false)
    } catch (err) {
      setSignOutError(err.message)
    } finally {
      setSigningOut(false)
    }
  }
  return (
    <header
      ref={headerRef}
      className="relative z-50 border-b border-border bg-surface text-foreground"
    >
      <div className="scout-navbar-row flex min-h-[72px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <Link to="/" aria-label="Scout" className="flex items-center gap-2">
          <BrandLogo size="default" />
          <span className="scout-navbar-wordmark flex flex-col">
            <span className="text-xl sm:text-3xl font-extrabold">
              {t('app.name')}
            </span>
            <span className="hidden sm:block text-[10px] text-muted">
              {t('app.tagline')}
            </span>
          </span>
        </Link>
        <nav
          className="hidden xl:flex gap-1"
          aria-label={t('navigation.mainLabel')}
        >
          {navigation}
        </nav>
        <div className="flex items-center gap-2">
          <div className="hidden xl:flex items-center gap-2">
            <SettingsDropdown />
            {user && (
              <button
                type="button"
                disabled={signingOut}
                onClick={handleSignOut}
                className="scout-signout-button"
              >
                <FaSignOutAlt aria-hidden="true" />
                <span>{signingOut ? (ar ? 'جارٍ تسجيل الخروج…' : 'Signing out…') : t('account.signOut')}</span>
              </button>
            )}
          </div>
          <MessagesButton />
          <NotificationBell key={user?._id || 'guest'} />
          <AccountButton />
          <button
            className="profile-icon profile-mobile-toggle"
            aria-label={open ? 'Close menu / إغلاق' : 'Open menu / القائمة'}
            aria-expanded={open}
            aria-controls="mobile-nav-menu"
            onClick={() => setOpen(!open)}
          >
            {open ? '✕' : '☰'}
          </button>
        </div>
      </div>
      {open && (
        <nav
          id="mobile-nav-menu"
          className="flex flex-col p-4 border-t border-border xl:hidden"
        >
          {navigation}
          <div className="mt-3 border-t border-border pt-3">
            <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wider text-muted">
              {t('settings.title', ar ? 'التفضيلات' : 'Preferences')}
            </p>
            <PreferencesControls className="px-3" />
          </div>
          {user && (
            <div className="mt-3 border-t border-border pt-3">
              <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-muted">
                {ar ? 'اختصارات الملف' : 'Profile shortcuts'}
              </p>
              <div className="flex flex-col">
                {profileShortcuts.map(([to, label]) => (
                  <Link
                    key={to}
                    to={to}
                    onClick={() => setOpen(false)}
                    className="rounded-xl px-3 py-3 text-sm font-medium text-muted hover:text-foreground"
                  >
                    {label}
                  </Link>
                ))}
              </div>
              {signOutError && (
                <p role="alert" className="px-3 py-2 text-xs text-accent">
                  {signOutError}
                </p>
              )}
              <button
                type="button"
                disabled={signingOut}
                onClick={handleSignOut}
                className="scout-signout-button mt-2 w-full"
              >
                <FaSignOutAlt />
                <span>
                  {signingOut
                    ? ar
                      ? 'جارٍ تسجيل الخروج…'
                      : 'Signing out…'
                    : t('account.signOut')}
                </span>
              </button>
            </div>
          )}
        </nav>
      )}
    </header>
  )
}
