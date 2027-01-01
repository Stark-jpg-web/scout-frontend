import { StrictMode } from 'react'
import { it, expect, vi, beforeEach } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import CommunityDiscussion from './CommunityDiscussion'
import { scoutRequest } from '../../services/scoutApi'

vi.mock('../../hooks/useSession', () => ({
  useSession: () => ({ data: null }),
}))
vi.mock('../../hooks/useLibrary', () => ({
  default: () => ({ rating: 0, setRating: vi.fn(), removeRating: vi.fn() }),
}))
vi.mock('../../services/scoutApi', () => ({ scoutRequest: vi.fn() }))
const author = { _id: 'writer', firstName: 'Reader', username: 'reader' }
const root = {
  _id: 'root',
  content: 'Parent review',
  user: author,
  createdAt: '2027-01-01',
}
const reply = {
  _id: 'reply',
  content: 'Target reply',
  user: author,
  createdAt: '2027-01-01',
}
beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn()
  scoutRequest.mockImplementation(async (url) => {
    if (url.startsWith('/community/locate/'))
      return { data: { mediaId: 101, page: 1 } }
    return {
      data: {
        comments: url.includes('/replies?') ? [reply] : [root],
        page: 1,
        hasMore: false,
      },
    }
  })
})
function mount(query) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  render(
    <StrictMode>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/movie/101?' + query]}>
          <CommunityDiscussion
            media={{ id: 101, media_type: 'movie', title: 'Film' }}
          />
        </MemoryRouter>
      </QueryClientProvider>
    </StrictMode>
  )
  return client
}
it('focuses only the target reply and removes the highlight when the fade ends', async () => {
  mount('comment=root&reply=reply')
  const target = (await screen.findByText('Target reply')).closest('article')
  await waitFor(() => expect(target).toHaveClass('comment-target'))
  expect(screen.getByText('Parent review').closest('article')).not.toHaveClass(
    'comment-target'
  )
  expect(document.activeElement).toBe(target)
  const end = new Event('webkitAnimationEnd', { bubbles: true })
  Object.defineProperty(end, 'animationName', {
    value: 'comment-highlight-fade',
  })
  fireEvent(target, end)
  expect(target).not.toHaveClass('comment-target')
})
it('does not scroll back to a linked review on a background discussion refresh', async () => {
  const client = mount('comment=root')
  const target = (await screen.findByText('Parent review')).closest('article')
  await waitFor(() => expect(target).toHaveClass('comment-target'))
  expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(1)
  await act(async () => client.invalidateQueries({ queryKey: ['discussions'] }))
  expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(1)
})
