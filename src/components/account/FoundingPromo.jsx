import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { accountRequest } from '../../services/accountApi'
import './Badges.css'

export default function FoundingPromo() {
  const { i18n } = useTranslation()
  const ar = i18n.language.startsWith('ar')
  const { data } = useQuery({
    queryKey: ['early-bird-availability'],
    queryFn: ({ signal }) =>
      accountRequest('/badges/early-bird', { method: 'GET', signal }).then(
        (r) => r.data
      ),
    staleTime: 30000,
    refetchInterval: 60000,
    retry: false,
  })
  if (!data?.active || !data.remaining) return null
  return (
    <aside className="founding-promo">
      <strong>
        🌅{' '}
        {ar ? 'كن من روّاد Scout الخمسين' : 'Become one of Scout’s Founding 50'}
      </strong>
      <span>
        {ar
          ? 'انضم الآن واحصل على شارة دائمة محدودة الإصدار.'
          : 'Join early for a permanent, limited-edition profile badge.'}
      </span>
      <small>
        {ar
          ? `متبقي ${data.remaining} من 50 شارة`
          : `${data.remaining} of 50 badges remaining`}
      </small>
    </aside>
  )
}
