import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

export default function PrivacyPage({ terms = false }) {
  const { t, i18n } = useTranslation()
  const sections = terms
    ? ['termsUse', 'termsContent', 'termsAccount']
    : [
        'privacyGuest',
        'privacyProfile',
        'privacyPurpose',
        'privacyEmail',
        'privacyProviders',
        'privacyRetention',
        'privacyControl',
      ]
  return (
    <article className="mx-auto max-w-2xl rounded-2xl border border-border bg-surface p-6 sm:my-8 sm:p-10">
      <p className="text-xs font-bold tracking-widest text-primary">SCOUT.</p>
      <h1 className="mt-5 text-3xl font-semibold text-foreground">
        {t(terms ? 'footer.terms' : 'footer.privacy')}
      </h1>
      <p className="mt-3 text-sm leading-6 text-muted">
        {t('account.noticeDate')}
      </p>
      {sections.map((section) => (
        <section key={section} className="mt-7">
          <h2 className="text-lg font-semibold text-foreground">
            {t(`account.${section}Title`)}
          </h2>
          <p className="mt-2 text-sm leading-7 text-muted">
            {t(`account.${section}`)}
          </p>
        </section>
      ))}
      {!terms && (
        <section className="mt-7">
          <h2 className="text-lg font-semibold text-foreground">
            {i18n.language.startsWith('ar')
              ? 'مشاركة مكتبتك'
              : 'Sharing your library'}
          </h2>
          <p className="mt-2 text-sm leading-7 text-muted">
            {i18n.language.startsWith('ar')
              ? 'يمكنك اختيار من يرى المفضلة وقائمة المشاهدة والنشاط والتقييمات من إعدادات خصوصية ملفك: الجميع، المتابعون المقبولون، الأصدقاء (متابعة متبادلة مقبولة)، أو أنت فقط. تبدأ المفضلة وقائمة المشاهدة خاصتين للحسابات الجديدة؛ تبقى اختياراتك الحالية كما هي. لا تُشارك الملاحظات الشخصية في ملفك العام. التعليقات المنشورة على صفحات الأعمال عامة.'
              : 'Choose who can see your favorites, watchlist, activity and ratings in your profile privacy settings: everyone, accepted followers, friends (mutual accepted follows), or only you. Favorites and watchlist start private for new accounts; existing choices are kept. Personal notes are never included in public profile collections. Comments posted on media pages are public.'}
          </p>
        </section>
      )}
      <Link
        to="/"
        className="mt-8 inline-block text-sm font-semibold text-primary underline"
      >
        {t('account.browseGuest')}
      </Link>
    </article>
  )
}
