import { useQuery } from '@tanstack/react-query'
import { useSession } from '../../hooks/useSession'
import { scoutRequest } from '../../services/scoutApi'

export default function FollowStats({ id, ar, onOpen }) {
  const { data: viewer } = useSession()
  const summary = useQuery({
    queryKey: ['social', viewer?._id, id],
    queryFn: ({ signal }) =>
      scoutRequest('/social/' + id, { signal }).then((r) => r.data),
    staleTime: 15000,
    enabled: !!id,
  })
  if (!id) return null
  return (
    <div className="profile-follow-stats">
      {['followers', 'following'].map((kind) => {
        const count = summary.data?.[kind]
        const label = ar
          ? kind === 'followers'
            ? 'المتابعون'
            : 'يتابع'
          : kind === 'followers'
            ? 'Followers'
            : 'Following'
        return (
          <button
            type="button"
            className="profile-follow-stat"
            key={kind}
            disabled={count == null}
            onClick={() => onOpen?.(kind)}
          >
            {label}
            {count != null && (
              <span className="profile-follow-count"> · {count}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}
