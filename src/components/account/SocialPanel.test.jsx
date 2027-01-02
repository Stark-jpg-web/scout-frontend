import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { expect, test, vi, afterEach } from 'vitest'
import SocialPanel from './SocialPanel'
import FollowStats from './FollowStats'
import { sessionKey } from '../../hooks/useSession'

afterEach(() => vi.unstubAllGlobals())

test.each(['everyone', 'approval'])(
  'follow is optimistic for %s and rolls back on failure',
  async (followMode) => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    })
    const viewer = { _id: 'viewer' }
    client.setQueryData(sessionKey, viewer)
    const key = ['social', 'viewer', 'target']
    const original = {
      followers: 5,
      following: 1,
      status: 'none',
      blocked: false,
      followMode,
    }
    client.setQueryData(key, original)
    client.setQueryData(['social', 'viewer', 'viewer'], {
      followers: 0,
      following: 2,
    })
    let fail
    const fetchMock = vi.fn((url, options) => {
      if (options.method === 'POST')
        return new Promise((resolve) => {
          fail = () =>
            resolve({
              ok: false,
              status: 500,
              json: async () => ({ message: 'failed' }),
            })
        })
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({ data: original }),
      })
    })
    vi.stubGlobal('fetch', fetchMock)
    const { unmount } = render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <FollowStats id="target" ar={false} />
          <SocialPanel id="target" ar={false} showStats={false} />
        </MemoryRouter>
      </QueryClientProvider>
    )
    fireEvent.click(screen.getByRole('button', { name: 'Follow', exact: true }))
    await waitFor(() =>
      expect(client.getQueryData(key).status).toBe(
        followMode === 'approval' ? 'pending' : 'accepted'
      )
    )
    expect(client.getQueryData(key).followers).toBe(
      followMode === 'approval' ? 5 : 6
    )
    expect(client.getQueryData(['social', 'viewer', 'viewer']).following).toBe(
      followMode === 'approval' ? 2 : 3
    )
    await waitFor(() => expect(fail).toBeTypeOf('function'))
    await act(async () => fail())
    await waitFor(() => expect(client.getQueryData(key).status).toBe('none'))
    expect(client.getQueryData(key).followers).toBe(5)
    unmount()
    client.clear()
  }
)
