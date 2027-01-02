import { useTranslation } from 'react-i18next'
export default function LoadingSkeleton({ variant = 'rows', count = 4 }) {
  const { t } = useTranslation()
  return (
    <div
      role="status"
      aria-label={t('general.loading', 'Loading…')}
      aria-busy="true"
      className="space-y-4 py-3"
    >
      <div aria-hidden="true" className="motion-safe:animate-pulse space-y-4">
        {variant === 'profile' && (
          <>
            <div className="h-48 sm:h-72 rounded-2xl bg-surface-elevated border border-border/40" />
            <div className="flex items-center gap-4">
              <div className="size-20 shrink-0 rounded-full bg-surface-elevated" />
              <div className="flex-1 space-y-3">
                <div className="h-7 w-2/3 bg-surface-elevated rounded" />
                <div className="h-4 w-1/2 bg-surface-elevated rounded" />
                <div className="h-4 w-3/4 bg-surface-elevated rounded" />
              </div>
            </div>
            <div className="flex gap-3">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-10 flex-1 bg-surface-elevated rounded-lg"
                />
              ))}
            </div>
          </>
        )}
        <div
          className={
            variant === 'cards'
              ? 'grid grid-cols-2 sm:grid-cols-4 gap-4'
              : 'space-y-3'
          }
        >
          {Array.from({ length: count }, (_, i) =>
            variant === 'cards' ? (
              <div
                key={i}
                className="aspect-[2/3] bg-surface-elevated rounded-xl border border-border/40"
              />
            ) : (
              <div
                key={i}
                className="flex items-center gap-3 rounded-xl border border-border/30 p-3"
              >
                <div className="size-12 rounded-lg bg-surface-elevated shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-3/5 rounded bg-surface-elevated" />
                  <div className="h-3 w-2/5 rounded bg-surface-elevated" />
                </div>
              </div>
            )
          )}
        </div>
      </div>
    </div>
  )
}
