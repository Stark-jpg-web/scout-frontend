import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  FaFilm,
  FaTv,
  FaChevronDown,
  FaChevronUp,
  FaPlayCircle,
} from 'react-icons/fa'
import { apiFetch } from '../../services/tmdb/movieApi'

function ProviderCard({ provider, link }) {
  const logo =
    provider.logo_path && /^\/[\w-]+\.\w+$/.test(provider.logo_path)
      ? `https://image.tmdb.org/t/p/w154${provider.logo_path}`
      : null

  return (
    <a
      href={link || undefined}
      target={link ? '_blank' : undefined}
      rel={link ? 'noreferrer' : undefined}
      className="flex flex-col items-center justify-center p-4 rounded-2xl bg-surface border border-border/50 hover:border-primary/50 transition-all duration-300 hover:shadow-lg hover:bg-surface-elevated/80 group text-center min-h-[120px]"
    >
      {logo ? (
        <div className="w-full h-14 flex items-center justify-center p-2 rounded-xl bg-white/95 shadow-sm transition-transform duration-300 group-hover:scale-105">
          <img
            src={logo}
            alt={provider.provider_name}
            loading="lazy"
            className="max-h-10 max-w-[85%] object-contain"
          />
        </div>
      ) : (
        <div className="w-12 h-12 rounded-xl bg-surface-muted border border-border/60 flex items-center justify-center text-primary transition-transform duration-300 group-hover:scale-110">
          <FaPlayCircle className="text-xl" />
        </div>
      )}
      <h4 className="mt-3 text-xs sm:text-sm font-bold text-foreground group-hover:text-primary transition-colors line-clamp-1">
        {provider.provider_name}
      </h4>
    </a>
  )
}

export default function WatchProviders({ media }) {
  const { i18n } = useTranslation()
  const ar = i18n.language.startsWith('ar')
  const [isOpen, setIsOpen] = useState(true)
  const [region, setRegion] = useState(() => {
    const localeRegion = navigator.language?.split('-').at(-1)?.toUpperCase()
    return /^[A-Z]{2}$/.test(localeRegion || '') &&
      navigator.language.includes('-')
      ? localeRegion
      : 'US'
  })
  const type = media.media_type || (media.name && !media.title ? 'tv' : 'movie')
  const query = useQuery({
    queryKey: ['watch-providers', type, media.id],
    queryFn: ({ signal }) =>
      apiFetch(`/${type}/${media.id}/watch/providers`, {}, signal),
    staleTime: 3600000,
  })

  const territories = query.data?.results || {}
  const regions = [...new Set([region, ...Object.keys(territories)])]
    .filter((code) => /^[A-Z]{2}$/.test(code))
    .sort()
  const regionNames = Intl.DisplayNames
    ? new Intl.DisplayNames([ar ? 'ar' : 'en'], { type: 'region' })
    : null
  const data = territories[region]
  const link =
    typeof data?.link === 'string' &&
    /^https:\/\/(www\.)?themoviedb\.org\//.test(data.link)
      ? data.link
      : null
  const seen = new Set()
  const providers = ['flatrate', 'free', 'ads']
    .flatMap((key) => data?.[key] || [])
    .filter((provider) => {
      if (seen.has(provider.provider_id)) return false
      seen.add(provider.provider_id)
      return true
    })
    .sort((a, b) => (a.display_priority ?? 999) - (b.display_priority ?? 999))
  return (
    <div className="space-y-4 pt-4 border-t border-border/40">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center justify-between w-full text-start cursor-pointer group"
        aria-expanded={isOpen}
      >
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-primary/20 text-primary border border-primary/30 group-hover:scale-105 transition-transform">
            {type === 'tv' ? (
              <FaTv className="text-base" />
            ) : (
              <FaFilm className="text-base" />
            )}
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground group-hover:text-primary transition-colors flex items-center gap-2">
              <span>{ar ? 'أين تشاهد' : 'Where to watch'}</span>
              <span className="text-muted text-sm transition-transform duration-200">
                {isOpen ? (
                  <FaChevronUp className="text-xs" />
                ) : (
                  <FaChevronDown className="text-xs" />
                )}
              </span>
            </h2>
            <p className="text-xs text-muted">
              {providers.length > 0
                ? ar
                  ? `${providers.length} منصة متاحة`
                  : `${providers.length} ${providers.length === 1 ? 'platform' : 'platforms'} available`
                : ar
                  ? 'خيارات المشاهدة المتاحة'
                  : 'Available viewing options'}
            </p>
          </div>
        </div>
      </button>

      {isOpen && (
        <div className="animate-fade-in space-y-5">
          <label className="flex items-center gap-3 text-sm">
            {ar ? 'البلد أو المنطقة' : 'Country or region'}
            <select
              className="control-btn"
              value={region}
              onChange={(event) => setRegion(event.target.value)}
            >
              {regions.map((code) => (
                <option key={code} value={code}>
                  {regionNames?.of(code) || code}
                </option>
              ))}
            </select>
          </label>
          {query.isPending ? (
            <p role="status" className="text-sm text-muted">
              {ar ? 'جارٍ التحقق من التوفر…' : 'Checking availability…'}
            </p>
          ) : query.isError ? (
            <button className="profile-button" onClick={() => query.refetch()}>
              {ar ? 'إعادة المحاولة' : 'Retry availability'}
            </button>
          ) : providers.length === 0 ? (
            <p className="text-sm text-muted">
              {ar
                ? 'لا توجد معلومات توفر حالياً.'
                : 'No availability information yet.'}
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4">
              {providers.map((provider) => (
                <ProviderCard
                  key={provider.provider_id}
                  provider={provider}
                  link={link}
                />
              ))}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {link && (
              <a
                className="profile-text-button"
                href={link}
                target="_blank"
                rel="noreferrer"
              >
                {ar ? 'عرض خيارات المشاهدة' : 'View viewing options'} ↗
              </a>
            )}
            <p className="text-xs text-muted">
              {ar ? 'بيانات التوفر من ' : 'Availability data from '}
              <a
                className="underline"
                href="https://www.justwatch.com/"
                target="_blank"
                rel="noreferrer"
              >
                JustWatch
              </a>
              {ar
                ? ' عبر TMDB. قد يتغير التوفر.'
                : ' via TMDB. Availability can change.'}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
