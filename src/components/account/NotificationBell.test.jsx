import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import i18n from 'i18next'
import NotificationBell from './NotificationBell'
import { scoutRequest } from '../../services/scoutApi'

const auth = vi.hoisted(() => ({ user: { _id: 'user-1', username: 'stark' } }))
vi.mock('../../hooks/useSession', () => ({
  useSession: () => ({ data: auth.user }),
}))

vi.mock('../../services/scoutApi', () => ({
  scoutRequest: vi.fn(),
}))

let autoView = true
let observers = []

function renderBell() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const ui = () => (
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <NotificationBell />
      </MemoryRouter>
    </QueryClientProvider>
  )
  const view = render(ui())
  return { ...view, client, redraw: () => view.rerender(ui()) }
}

describe('NotificationBell', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    auth.user = { _id: 'user-1', username: 'stark' }
    autoView = true
    observers = []
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback) {
          this.callback = callback
          this.targets = []
          observers.push(this)
        }
        observe(target) {
          this.targets.push(target)
          if (autoView) this.callback([{ target, isIntersecting: true }])
        }
        disconnect() {
          this.targets = []
        }
      }
    )
    localStorage.clear()
    await i18n.changeLanguage('en')
    HTMLDialogElement.prototype.showModal = function () {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function () {
      this.removeAttribute('open')
    }
  })

  afterEach(() => vi.unstubAllGlobals())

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

  function mockInbox(items, { failSeen = false, failRead = false } = {}) {
    let seenFailure = failSeen
    let readFailure = failRead
    scoutRequest.mockImplementation(async (url, options) => {
      if (options?.method === 'PATCH') {
        const { state, ids } = options.body
        if (state === 'seen' && seenFailure) {
          seenFailure = false
          throw new Error('Offline')
        }
        if (state === 'read' && readFailure) {
          readFailure = false
          throw new Error('Offline')
        }
        items.forEach((item) => {
          if (ids.includes(item._id)) {
            item.seenAt = new Date().toISOString()
            if (state === 'read') item.readAt = item.seenAt
          }
        })
        return { status: 'success' }
      }
      return {
        data: {
          items: structuredClone(items),
          unread: items.filter((n) => !n.readAt).length,
          hasMore: false,
        },
      }
    })
  }
  const notice = (id) => ({
    _id: id,
    type: 'reply',
    url: '/movie/1',
    actor: { username: 'reader' },
  })

  it('marks only rows that entered the viewport as seen on close', async () => {
    autoView = false
    mockInbox([notice('visible'), notice('below-fold')])
    renderBell()
    fireEvent.click(
      await screen.findByRole('button', { name: /Notifications, 2 unread/ })
    )
    await screen.findAllByText('New')
    const row = document.querySelector('[data-notification-id="visible"]')
    await act(async () =>
      observers.at(-1).callback([{ target: row, isIntersecting: true }])
    )
    expect(
      scoutRequest.mock.calls.filter(
        ([, options]) => options?.method === 'PATCH'
      )
    ).toHaveLength(0)
    fireEvent.click(screen.getByRole('button', { name: /Close/ }))
    await waitFor(() =>
      expect(scoutRequest).toHaveBeenCalledWith('/community/notifications', {
        method: 'PATCH',
        body: { ids: ['visible'], state: 'seen' },
      })
    )
    expect(
      scoutRequest.mock.calls.some(([, options]) =>
        options?.body?.ids.includes('below-fold')
      )
    ).toBe(false)
  })

  it('rolls back a rejected Mark as read and allows a successful retry', async () => {
    mockInbox([notice('retry-read')], { failRead: true })
    renderBell()
    fireEvent.click(
      await screen.findByRole('button', { name: /Notifications, 1 unread/ })
    )
    fireEvent.click(await screen.findByRole('button', { name: 'Mark as read' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not update notifications'
    )
    expect(screen.getByText('New')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Mark as read' }))
    expect(await screen.findByText('Read')).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    )
    fireEvent.click(screen.getByRole('button', { name: /Close/ }))
    expect(
      scoutRequest.mock.calls.some(
        ([, options]) => options?.body?.state === 'seen'
      )
    ).toBe(false)
  })

  it('retains failed seen receipts and retries at the next close', async () => {
    mockInbox([notice('retry-seen')], { failSeen: true })
    renderBell()
    const trigger = await screen.findByRole('button', {
      name: /Notifications, 1 unread/,
    })
    fireEvent.click(trigger)
    await screen.findByText('New')
    fireEvent.click(screen.getByRole('button', { name: /Close/ }))
    await waitFor(() =>
      expect(
        scoutRequest.mock.calls.filter(([, o]) => o?.body?.state === 'seen')
      ).toHaveLength(1)
    )
    fireEvent.click(trigger)
    await screen.findByText('New')
    fireEvent.click(screen.getByRole('button', { name: /Close/ }))
    await waitFor(() =>
      expect(
        scoutRequest.mock.calls.filter(([, o]) => o?.body?.state === 'seen')
      ).toHaveLength(2)
    )
  })

  it('continues receiving new notifications while browsing an older page', async () => {
    scoutRequest.mockImplementation(async (url) => ({
      data: {
        items: [notice(url.includes('page=2') ? 'older' : 'latest')],
        unread: 1,
        hasMore: true,
      },
    }))
    const { client } = renderBell()
    fireEvent.click(
      await screen.findByRole('button', { name: /Notifications, 1 unread/ })
    )
    await screen.findByText('New')
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    await screen.findByText('Page 2')
    await act(async () =>
      client.setQueryData(['account', 'notifications', 'user-1', 1], {
        items: [{ ...notice('incoming'), actor: { username: 'newarrival' } }],
        unread: 2,
      })
    )
    expect(await screen.findByRole('status')).toHaveTextContent('@newarrival')
    expect(
      screen.getByRole('button', { name: /Notifications, 2 unread/ })
    ).toBeInTheDocument()
  })
  it('clears the previous account panel and toast when the session changes', async () => {
    mockInbox([notice('previous-account')])
    const view = renderBell()
    fireEvent.click(
      await screen.findByRole('button', { name: /Notifications, 1 unread/ })
    )
    await screen.findByText('New')
    await act(async () =>
      view.client.setQueryData(['account', 'notifications', 'user-1', 1], {
        items: [
          {
            ...notice('private-arrival'),
            actor: { username: 'privatearrival' },
          },
        ],
        unread: 2,
      })
    )
    expect(await screen.findByRole('status')).toHaveTextContent(
      '@privatearrival'
    )
    auth.user = { _id: 'user-2', username: 'other' }
    mockInbox([])
    view.redraw()
    await screen.findByRole('button', { name: /Notifications, 0 unread/ })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.queryByText('@privatearrival')).not.toBeInTheDocument()
  })

  it('renders follow requests as icon action buttons that approve or reject', async () => {
    const items = [
      {
        _id: 'follow-req-approve',
        type: 'follow_request',
        url: '/profile?tab=privacy',
        createdAt: new Date().toISOString(),
        actor: {
          _id: 'user-2',
          firstName: 'Lina',
          username: 'lina_private',
          avatar: { url: '' },
        },
      },
      {
        _id: 'follow-req-reject',
        type: 'follow_request',
        url: '/profile?tab=privacy',
        createdAt: new Date().toISOString(),
        actor: {
          _id: 'user-3',
          firstName: 'Nora',
          username: 'nora_private',
          avatar: { url: '' },
        },
      },
    ]
    scoutRequest.mockImplementation(async (url, options = {}) => {
      if (url.startsWith('/messaging/inbox')) return { data: { items: [] } }
      if (options.method === 'PATCH') return { status: 'success' }
      if (options.method === 'POST') return { status: 'success' }
      return {
        data: { items: structuredClone(items), unread: 2, hasMore: false },
      }
    })
    renderBell()
    fireEvent.click(
      await screen.findByRole('button', { name: /Notifications, 2 unread/ })
    )
    expect(await screen.findByText('@lina_private')).toBeInTheDocument()
    expect(screen.getByText('@nora_private')).toBeInTheDocument()
    const approveButtons = screen.getAllByRole('button', { name: 'Approve' })
    const rejectButtons = screen.getAllByRole('button', { name: 'Reject' })
    expect(approveButtons).toHaveLength(2)
    expect(rejectButtons).toHaveLength(2)
    expect(approveButtons[0].querySelector('svg')).toBeTruthy()
    expect(rejectButtons[0].querySelector('svg')).toBeTruthy()
    expect(
      screen.getAllByRole('group', { name: 'Follow request actions' })
    ).toHaveLength(2)

    fireEvent.click(approveButtons[0])
    await waitFor(() =>
      expect(scoutRequest).toHaveBeenCalledWith('/social/user-2/approve', {
        method: 'POST',
      })
    )
    await waitFor(() =>
      expect(scoutRequest).toHaveBeenCalledWith('/community/notifications', {
        method: 'PATCH',
        body: { ids: ['follow-req-approve'], state: 'read' },
      })
    )

    fireEvent.click(
      screen.getAllByRole('button', { name: 'Reject' })[1]
    )
    await waitFor(() =>
      expect(scoutRequest).toHaveBeenCalledWith('/social/user-3/reject', {
        method: 'POST',
      })
    )
    await waitFor(() =>
      expect(scoutRequest).toHaveBeenCalledWith('/community/notifications', {
        method: 'PATCH',
        body: { ids: ['follow-req-reject'], state: 'read' },
      })
    )
  })

  it('renders message requests with accept and decline buttons that fit the list', async () => {
    const decided = new Map()
    const requests = [
      {
        _id: 'thread-req-1',
        status: 'pending',
        peer: {
          _id: 'user-3',
          firstName: 'Omar',
          username: 'omar_pending',
          avatar: { url: '' },
        },
        preview: 'Hello there',
        updatedAt: new Date().toISOString(),
      },
      {
        _id: 'thread-req-2',
        status: 'pending',
        peer: {
          _id: 'user-4',
          username: 'sara_pending',
          avatar: { url: '' },
        },
        preview: 'Can we talk?',
        updatedAt: new Date().toISOString(),
      },
    ]
    scoutRequest.mockImplementation(async (url, options = {}) => {
      if (url === '/messaging/inbox?requests=true&page=1') {
        return {
          data: {
            items: requests.filter((request) => !decided.has(request._id)),
          },
        }
      }
      if (url.startsWith('/messaging/') && options.method === 'POST') {
        const [, id] = url.match(/^\/messaging\/([^/]+)\/decision$/) || []
        if (id) decided.set(id, options.body?.decision)
        return { data: {} }
      }
      return {
        data: { items: [], unread: 0, hasMore: false },
      }
    })
    renderBell()
    fireEvent.click(
      await screen.findByRole('button', { name: /Notifications, 0 unread/ })
    )
    expect(await screen.findByText('Message requests')).toBeInTheDocument()
    expect(screen.getByText('@omar_pending')).toBeInTheDocument()
    expect(screen.getByText('Hello there')).toBeInTheDocument()
    expect(screen.getByText('@sara_pending')).toBeInTheDocument()
    expect(
      screen.getAllByRole('group', { name: 'Message request actions' })
    ).toHaveLength(2)
    const acceptButtons = screen.getAllByRole('button', { name: 'Accept' })
    const declineButtons = screen.getAllByRole('button', { name: 'Decline' })
    expect(acceptButtons[0].querySelector('svg')).toBeTruthy()
    expect(declineButtons[0].querySelector('svg')).toBeTruthy()

    fireEvent.click(acceptButtons[0])
    await waitFor(() =>
      expect(scoutRequest).toHaveBeenCalledWith(
        '/messaging/thread-req-1/decision',
        { method: 'POST', body: { decision: 'accept' } }
      )
    )
    await waitFor(() =>
      expect(screen.queryByText('@omar_pending')).not.toBeInTheDocument()
    )

    fireEvent.click(
      screen.getAllByRole('button', { name: 'Decline' })[0]
    )
    await waitFor(() =>
      expect(scoutRequest).toHaveBeenCalledWith(
        '/messaging/thread-req-2/decision',
        { method: 'POST', body: { decision: 'decline' } }
      )
    )
    await waitFor(() =>
      expect(screen.queryByText('@sara_pending')).not.toBeInTheDocument()
    )
  })

  it('shows a badge award with the giver username and the badge icon', async () => {
    mockInbox([
      {
        _id: 'badge-award',
        type: 'badge',
        url: '/profile?tab=badges',
        createdAt: new Date().toISOString(),
        actor: {
          _id: 'admin-1',
          firstName: 'Mona',
          username: 'mona_admin',
          avatar: { url: '' },
        },
        badge: {
          key: 'critic',
          name: { en: 'Critic', ar: 'ناقد' },
          description: { en: 'Published 25 reviews' },
          icon: '✍️',
          rarity: 'rare',
        },
      },
    ])
    renderBell()
    fireEvent.click(
      await screen.findByRole('button', { name: /Notifications, 1 unread/ })
    )
    expect(await screen.findByText('@mona_admin')).toBeInTheDocument()
    expect(screen.getByText(/awarded you the/i)).toBeInTheDocument()
    const award = document.querySelector('.notification-badge-award')
    expect(award).toBeTruthy()
    expect(award.textContent).toContain('Critic')
    expect(award.textContent).toContain('✍️')
    expect(award.closest('a')).toHaveAttribute('href', '/profile?tab=badges')
  })
})
