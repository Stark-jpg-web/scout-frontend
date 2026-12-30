import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

export default function PrivacyPage({ terms = false }) {
  const { t } = useTranslation()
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
      <Link
        to="/"
        className="mt-8 inline-block text-sm font-semibold text-primary underline"
      >
        {t('account.browseGuest')}
      </Link>
    </article>
  )
}
