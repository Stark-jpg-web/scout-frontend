import { useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { accountRequest } from '../services/accountApi'

export const sessionKey = ['account', 'session']
const sessionEvent = 'scout-session-change'

const privateQueries = {
  predicate: ({ queryKey }) =>
    (queryKey[0] === 'account' && queryKey[1] !== 'session') ||
    ['discussions', 'admin-account-deletion'].includes(queryKey[0]),
}

async function clearSession(client) {
  await Promise.all([
    client.cancelQueries({ queryKey: sessionKey }),
    client.cancelQueries(privateQueries),
  ])
  client.setQueryData(sessionKey, null)
  client.removeQueries(privateQueries)
  client.getMutationCache().clear()
}

export function useSessionSync() {
  const client = useQueryClient()
  useEffect(() => {
    const receive = async (event) => {
      if (event.key !== sessionEvent || !event.newValue) return
      await clearSession(client)
      if (event.newValue.startsWith('login:')) {
        await client.invalidateQueries({ queryKey: sessionKey })
      }
    }
    window.addEventListener('storage', receive)
    return () => window.removeEventListener('storage', receive)
  }, [client])
}

function announceSessionChange(action) {
  try {
    localStorage.setItem(sessionEvent, `${action}:${Date.now()}`)
  } catch {
    // Session changes still apply when storage is unavailable.
  }
}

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
      announceSessionChange('login')
    },
    signOut: async () => {
      await accountRequest('/logout')
      await clearSession(queryClient)
      announceSessionChange('logout')
    },
  }
}
