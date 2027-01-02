import useFormFeedback from '../../hooks/useFormFeedback'
import MessagingProvider from '../messaging/MessagingProvider'
import '../../styles/messaging.css'
import { Outlet } from 'react-router-dom'
import { useSession, useSessionSync } from '../../hooks/useSession'
import { useTranslation } from 'react-i18next'
import '../../pages/ProfilePage.css'
import '../../styles/community.css'
import Navbar from './Navbar'
import useStore from '../../store/useStore'
import { useEffect } from 'react'
import Footer from './Footer'
import AccountPrompt from '../account/AccountPrompt'
import GuestWelcome from '../account/GuestWelcome'
import ScrollViewport from '../ui/ScrollViewport'
import MediaNotifications from '../ui/MediaNotifications'

function AppLayout() {
  useSessionSync()
  useFormFeedback()
  const { data: user, isPending } = useSession()
  const { i18n } = useTranslation()
  const theme = useStore((state) => state.theme)

  useEffect(() => {
    if (isPending) return
    const root = document.documentElement
    root.dataset.authenticated = user ? 'true' : 'false'
    useStore.setState({ accountPreferencesActive: !!user })
    const preferences = user?.preferences || {}
    const chosen = preferences.theme || (user ? 'system' : theme)
    const media = window.matchMedia('(prefers-color-scheme: light)')
    const apply = () =>
      root.classList.toggle(
        'light',
        chosen === 'light' || (chosen === 'system' && media.matches)
      )
    apply()
    media.addEventListener('change', apply)
    const language =
      preferences.language ||
      localStorage.getItem('framefinder-language') ||
      'en'
    if (i18n.language !== language) i18n.changeLanguage(language)
    return () => media.removeEventListener('change', apply)
  }, [theme, user, isPending, i18n])

  return (
    <div className="h-screen w-full bg-background text-foreground flex flex-col overflow-hidden">
      <MessagingProvider>
        <Navbar />
        <AccountPrompt />
        <GuestWelcome />
        <MediaNotifications />
        <ScrollViewport className="flex-1">
          <div className="min-h-full flex flex-col justify-between">
            <main className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex-1">
              <Outlet />
            </main>
            <Footer />
          </div>
        </ScrollViewport>
      </MessagingProvider>
    </div>
  )
}

export default AppLayout
