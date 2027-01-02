import LoadingSkeleton from '../ui/LoadingSkeleton'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { accountRequest } from '../../services/accountApi'
import BadgePill from './BadgePill'
import { notifyMedia } from '../../utils/notifyMedia'

export default function BadgeCollection({ user }) {
  const { i18n } = useTranslation()
  const ar = i18n.language.startsWith('ar')
  const client = useQueryClient()
  const query = useQuery({
    queryKey: ['account', user._id, 'badges'],
    queryFn: ({ signal }) =>
      accountRequest('/me/badges', { method: 'GET', signal }).then((r) => {
        const data = r.data
        for (const award of data.newlyEarned || []) {
          const badge = data.catalog.find((item) => item.key === award.key)
          const name = badge?.name?.[ar ? 'ar' : 'en'] || award.key
          notifyMedia('badgeUnlocked', { title: name }, 'success', user._id)
        }
        return data
      }),
    staleTime: 30000,
  })
  const equip = useMutation({
    mutationFn: (badge) =>
      accountRequest('/me/badge', { method: 'PATCH', body: { badge } }),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['account'] }),
        client.invalidateQueries({ queryKey: ['public-profile'] }),
        client.invalidateQueries({ queryKey: ['discussions'] }),
      ])
    },
  })
  if (query.isPending) return <LoadingSkeleton count={3} />
  if (query.isError)
    return (
      <button className="profile-button" onClick={() => query.refetch()}>
        {ar ? 'إعادة تحميل الشارات' : 'Retry badges'}
      </button>
    )
  const { catalog, earned, equipped } = query.data
  return (
    <section className="profile-section">
      <h2>{ar ? 'مجموعة شاراتك' : 'Your badge collection'}</h2>
      <p className="text-muted mt-3">
        {ar
          ? 'اختر شارة واحدة لتظهر بجانب اسمك في ملفك ومراجعاتك وردودك.'
          : 'Choose one badge to appear beside your name on your profile, reviews and replies.'}
      </p>
      <p className="mt-4">
        {user.firstName}
        <BadgePill badge={equipped} />
      </p>
      {equipped && (
        <button
          className="profile-text-button mt-3"
          disabled={equip.isPending}
          onClick={() => equip.mutate(null)}
        >
          {ar ? 'إزالة الشارة المعروضة' : 'Unequip badge'}
        </button>
      )}
      {equip.isError && (
        <p role="alert">
          {ar
            ? 'تعذر حفظ الشارة. حاول مجدداً.'
            : 'Could not save your badge. Please try again.'}
        </p>
      )}
      <div className="badge-collection">
        {catalog.map((badge) => {
          const award = earned.find((item) => item.key === badge.key)
          return (
            <article
              key={badge.key}
              className="badge-card"
              data-locked={!award}
            >
              <BadgePill badge={{ ...badge, ...award }} />
              <p>{badge.description[ar ? 'ar' : 'en']}</p>
              <small className="text-muted">
                {award
                  ? award.awardedAt
                    ? `${ar ? 'حصلت عليها في ' : 'Earned '}${new Date(award.awardedAt).toLocaleDateString(ar ? 'ar-EG' : 'en-US')}`
                    : ar
                      ? 'مكتسبة'
                      : 'Earned'
                  : ar
                    ? 'لم تُفتح بعد'
                    : 'Not unlocked yet'}
              </small>
              {award && (
                <button
                  className="profile-button"
                  disabled={equip.isPending || equipped?.key === badge.key}
                  onClick={() => equip.mutate(badge.key)}
                >
                  {equipped?.key === badge.key
                    ? ar
                      ? 'معروضة حالياً'
                      : 'Equipped'
                    : ar
                      ? 'عرض الشارة'
                      : 'Equip badge'}
                </button>
              )}
            </article>
          )
        })}
      </div>
    </section>
  )
}
