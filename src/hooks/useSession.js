import { useQuery, useQueryClient } from '@tanstack/react-query'
import { accountRequest } from '../services/accountApi'

export const sessionKey = ['account', 'session']

export function useSession() {
  return useQuery({
    queryKey: sessionKey,
    queryFn: async ({ signal }) => {
      try {
        const result = await accountRequest('/me', { method: 'GET', signal })
        return result?.data?.user ?? null
      } catch (error) {
        if (error.status === 401) return null
        throw error
      }
    },
    retry: false,
    staleTime: 60_000,
    refetchOnWindowFocus: true,
  })
}

export function useAccountActions() {
  const queryClient = useQueryClient()
  return {
    acceptSession: async (result) => {
      await queryClient.cancelQueries({ queryKey: sessionKey })
      queryClient.setQueryData(sessionKey, result.data.user)
    },
    signOut: async () => {
      await accountRequest('/logout')
      await queryClient.cancelQueries()
      queryClient.clear()
      queryClient.setQueryData(sessionKey, null)
    },
  }
}
