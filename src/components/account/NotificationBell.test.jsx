import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import i18n from 'i18next'
import NotificationBell from './NotificationBell'
import { scoutRequest } from '../../services/scoutApi'

vi.mock('../../hooks/useSession', () => ({
  useSession: () => ({ data: { _id: 'user-1', username: 'stark' } }),
}))

vi.mock('../../services/scoutApi', () => ({
  scoutRequest: vi.fn(),
}))

function renderBell() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <NotificationBell />
      </MemoryRouter>
    </QueryClientProvider>
  )
}

describe('NotificationBell', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    localStorage.clear()
    await i18n.changeLanguage('en')
    HTMLDialogElement.prototype.showModal = function () {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function () {
      this.removeAttribute('open')
    }
  })

  it('renders black hole icon, actor username, and keeps items New until closed', async () => {
    let seenMarked = false
    scoutRequest.mockImplementation((url, options) => {
      if (options?.method === 'PATCH' && options.body?.state === 'seen') {
        seenMarked = true
        return Promise.resolve({ status: 'success' })
      }
      return Promise.resolve({
        data: {
          items: [
            {
              _id: '64a000000000000000000011',
              type: 'reply',
              url: '/movie/1?comment=abc',
              createdAt: new Date().toISOString(),
              seenAt: seenMarked ? new Date().toISOString() : undefined,
              actor: {
                _id: 'user-2',
                firstName: 'Ali',
                username: 'xerinw1',
                avatar: { url: '' },
              },
            },
          ],
          hasMore: false,
          page: 1,
          unread: 1,
          unseen: seenMarked ? 0 : 1,
        },
      })
    })

    renderBell()
    const trigger = await screen.findByRole('button', {
      name: /Notifications, 1 unread/i,
    })
    expect(trigger.querySelector('svg')).toBeTruthy()
    expect(trigger.textContent).toContain('1')

    fireEvent.click(trigger)
    expect(await screen.findByText('@xerinw1')).toBeInTheDocument()
    expect(screen.getByText(/has replied to your comment/i)).toBeInTheDocument()
    expect(screen.getByText('New')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Mark as read' })
    ).toBeInTheDocument()

    // While open, items must NOT be marked seen yet
    expect(seenMarked).toBe(false)

    // Dialog heading should include the black hole SVG icon
    const dialog = screen.getByRole('dialog')
    expect(dialog.querySelector('h2 svg')).toBeTruthy()

    // Close dialog -> flushes unseen items as seen
    fireEvent.click(screen.getByRole('button', { name: /Close/i }))
    await waitFor(() => {
      expect(scoutRequest).toHaveBeenCalledWith('/community/notifications', {
        method: 'PATCH',
        body: { ids: ['64a000000000000000000011'], state: 'seen' },
      })
    })
    expect(seenMarked).toBe(true)

    // Next time modal opens, it shows Seen
    fireEvent.click(trigger)
    expect(await screen.findByText('Seen')).toBeInTheDocument()
  })
})
