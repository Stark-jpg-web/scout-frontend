import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

export default function NotFoundPage() {
  const { t, i18n } = useTranslation()
  const ar = i18n.language.startsWith('ar')
  const links = [
    ['/', ar ? 'اكتشف' : 'Discover'],
    ['/search', ar ? 'ابحث' : 'Search'],
    ['/favorites', ar ? 'المفضلة' : 'Favorites'],
    ['/watchlist', ar ? 'قائمة المشاهدة' : 'Watchlist'],
  ]
  return (
    <section className="profile-quiet mx-auto max-w-xl my-16 text-center">
      <p className="text-6xl font-extrabold text-primary">404</p>
      <h1 className="mt-4 text-2xl sm:text-3xl font-bold text-foreground">
        {ar ? 'الصفحة غير موجودة' : 'Page not found'}
      </h1>
      <p className="text-muted mt-3">
        {ar
          ? 'الصفحة التي تبحث عنها غير موجودة أو تم نقلها.'
          : 'The page you are looking for does not exist or has been moved.'}
      </p>
      <nav
        className="mt-6 flex flex-wrap justify-center gap-3"
        aria-label={ar ? 'روابط مفيدة' : 'Helpful links'}
      >
        {links.map(([to, label]) => (
          <Link key={to} to={to} className="profile-button">
            {label}
          </Link>
        ))}
      </nav>
      <Link to="/" className="profile-text-button mt-5 inline-flex">
        {t('general.backToDiscover', ar ? 'العودة للاستكشاف' : 'Back to Discover')} ↗
      </Link>
    </section>
  )
}
