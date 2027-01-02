import { beforeEach, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import LibraryImport from './LibraryImport'
import { scoutRequest } from '../../services/scoutApi'

vi.mock('../../hooks/useCollections', () => ({
  useCollections: () => ({
    user: { _id: 'member-1' },
    ratings: {},
    isPending: false,
  }),
}))
vi.mock('../../store/useStore', () => ({
  default: (selector) =>
    selector({
      favorites: { 'movie:10': { id: 10, mediaType: 'movie' } },
      watchlist: {},
      ratings: {},
    }),
}))
vi.mock('../../services/scoutApi', () => ({
  scoutRequest: vi.fn(async () => ({ data: {} })),
}))

beforeEach(() => {
  localStorage.clear()
  vi.clearAllMocks()
})

it('hides the import panel for this account after import succeeds', async () => {
  const user = userEvent.setup()
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const view = render(
    <QueryClientProvider client={client}>
      <LibraryImport />
      <LibraryImport variant="section" />
    </QueryClientProvider>
  )
  await user.click(screen.getAllByRole('button', { name: 'Import into my account' })[0])
  await waitFor(() => expect(view.container).toBeEmptyDOMElement())
  expect(scoutRequest).toHaveBeenCalledWith(
    '/library/sync',
    expect.objectContaining({ method: 'POST' })
  )
  expect(localStorage.getItem('scout-library-imported:member-1')).toBe('1')
})

it('does not show the import panel after this device remembers completion', () => {
  localStorage.setItem('scout-library-imported:member-1', '1')
  const client = new QueryClient()
  const view = render(
    <QueryClientProvider client={client}>
      <LibraryImport variant="section" />
    </QueryClientProvider>
  )
  expect(view.container).toBeEmptyDOMElement()
})
