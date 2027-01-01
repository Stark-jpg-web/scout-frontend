import { it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import userEvent from '@testing-library/user-event'
import PrivacyTab from './PrivacyTab'
vi.mock('../../services/scoutApi', () => ({
  scoutRequest: vi.fn(async () => ({
    data: {
      users: [{ _id: 'user2', firstName: 'Reader', username: 'reader' }],
      hasMore: false,
    },
  })),
}))
vi.mock('../../services/accountApi', () => ({
  accountRequest: vi.fn(async () => ({})),
}))
it('exposes legacy privacy safely, request approval and unblock management', async () => {
  const user = userEvent.setup()
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter>
        <PrivacyTab
          user={{ _id: 'user1', preferences: { activityPrivacy: 'friends' } }}
          ar={false}
        />
      </MemoryRouter>
    </QueryClientProvider>
  )
  expect(
    screen.getByRole('option', {
      name: 'Legacy Friends — private until you choose',
    })
  ).toBeVisible()
  expect(await screen.findByRole('button', { name: 'Approve' })).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Blocked accounts' }))
  expect(await screen.findByRole('button', { name: 'Unblock' })).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Unblock' }))
  const { scoutRequest } = await import('../../services/scoutApi')
  expect(scoutRequest).toHaveBeenCalledWith('/social/user2/unblock', {
    method: 'POST',
  })
})
