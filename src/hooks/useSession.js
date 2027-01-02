import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { accountRequest } from '../services/accountApi'

export const sessionKey = ['account', 'session']
const sessionEvent = 'scout-session-change'

function logoutDestination(pathname, user) {
  if (pathname.replace(/\/+$/, '') !== '/profile') return null
  const identifier = user?.username || user?._id
  return identifier ? `/u/${encodeURIComponent(identifier)}` : null
}

const privateQueries = {
  predicate: ({ queryKey }) =>
    (queryKey[0] === 'account' && queryKey[1] !== 'session') ||
    [
      'discussions',
      'admin-account-deletion',
      'social',
      'public-profile',
      'lists',
    ].includes(queryKey[0]),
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
    const expire = () => {
      void clearSession(client)
    }
    window.addEventListener('scout-session-expired', expire)
    return () => {
      window.removeEventListener('storage', receive)
      window.removeEventListener('scout-session-expired', expire)
    }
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
  const navigate = useNavigate()
  const location = useLocation()
  return {
    acceptSession: async (result) => {
      await queryClient.cancelQueries({ queryKey: sessionKey })
      if (queryClient.getQueryData(sessionKey)?._id !== result.data.user._id) {
        await queryClient.cancelQueries(privateQueries)
        queryClient.removeQueries(privateQueries)
      }
      queryClient.setQueryData(sessionKey, result.data.user)
      await queryClient.invalidateQueries({
        predicate: ({ queryKey }) =>
          ['public-profile', 'lists', 'social'].includes(queryKey[0]),
      })
      announceSessionChange('login')
    },
    signOut: async () => {
      const destination = logoutDestination(
        location.pathname,
        queryClient.getQueryData(sessionKey)
      )
      await accountRequest('/logout')
      await clearSession(queryClient)
      announceSessionChange('logout')
      if (destination) navigate(destination, { replace: true })
    },
  }
}
