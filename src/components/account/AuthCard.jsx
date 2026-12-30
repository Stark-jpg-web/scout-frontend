import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useEffect, useRef } from 'react'

export default function AuthCard({ title, description, children }) {
  const { t } = useTranslation()
  const headingRef = useRef(null)
  useEffect(() => {
    headingRef.current?.focus()
  }, [title])
  return (
    <section
      className="mx-auto my-4 w-full max-w-lg sm:my-10"
      aria-labelledby="account-title"
    >
      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-xl">
        <div className="border-b border-border bg-background px-6 py-7 sm:px-8">
          <p className="mb-5 text-lg sm:text-xl font-extrabold tracking-tight text-foreground">
            {t('app.name')}
          </p>
          <h1
            id="account-title"
            ref={headingRef}
            tabIndex={-1}
            className="text-3xl font-semibold leading-tight text-foreground outline-none"
          >
            {title}
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted">{description}</p>
        </div>
        <div className="space-y-5 p-6 sm:p-8">{children}</div>
      </div>
      <div className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-muted">
        <Link
          className="underline underline-offset-4 hover:text-primary"
          to="/"
        >
          {t('account.browseGuest')}
        </Link>
        <Link
          className="underline underline-offset-4 hover:text-primary"
          to="/privacy"
        >
          {t('footer.privacy')}
        </Link>
      </div>
    </section>
  )
}
