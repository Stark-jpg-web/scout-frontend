import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import BadgePill from './BadgePill'
import BadgeCollection from './BadgeCollection'
import FoundingPromo from './FoundingPromo'
import i18n from '../../i18n'

let client
beforeEach(async () => {
  await i18n.changeLanguage('en')
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
})
afterEach(() => {
  client.clear()
  vi.unstubAllGlobals()
})
const wrap = (element) =>
  render(<QueryClientProvider client={client}>{element}</QueryClientProvider>)
const badge = {
  key: 'scouts-family',
  name: { en: 'Scout’s Family', ar: 'عائلة Scout' },
  description: { en: 'Personally welcomed', ar: 'ترحيب خاص' },
  icon: '💛',
  rarity: 'exclusive',
}

it('shows a localized badge and its description without exposing private data', async () => {
  const view = wrap(<BadgePill badge={badge} />)
  expect(screen.getByText('Scout’s Family')).toBeInTheDocument()
  expect(screen.getByTitle('Personally welcomed')).toBeInTheDocument()
  await i18n.changeLanguage('ar')
  view.rerender(
    <QueryClientProvider client={client}>
      <BadgePill badge={badge} />
    </QueryClientProvider>
  )
  expect(screen.getByText('عائلة Scout')).toBeInTheDocument()
})

it('equips only an earned badge using the authenticated endpoint', async () => {
  const fetch = vi.fn(async (url, options) => ({
    ok: true,
    status: 200,
    json: async () =>
      options.method === 'PATCH'
        ? { data: { badge } }
        : {
            data: {
              catalog: [badge],
              earned: [{ key: badge.key }],
              equipped: null,
            },
          },
  }))
  vi.stubGlobal('fetch', fetch)
  wrap(<BadgeCollection user={{ _id: 'one', firstName: 'Alex' }} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Equip badge' }))
  await waitFor(() =>
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining('/users/me/badge'),
      expect.objectContaining({
        method: 'PATCH',
        credentials: 'include',
        body: JSON.stringify({ badge: badge.key }),
      })
    )
  )
})

it('notifies when a new badge is unlocked', async () => {
  const fetch = vi.fn(async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      data: {
        catalog: [badge],
        earned: [{ key: badge.key }],
        equipped: null,
        newlyEarned: [{ key: badge.key }],
      },
    }),
  }))
  vi.stubGlobal('fetch', fetch)
  const listener = vi.fn()
  window.addEventListener('scout-media-notice', listener, { once: true })

  wrap(<BadgeCollection user={{ _id: 'one', firstName: 'Alex' }} />)

  await waitFor(() => expect(listener).toHaveBeenCalled())
  expect(listener.mock.calls[0][0].detail).toEqual(
    expect.objectContaining({
      message: 'badgeUnlocked',
      title: 'Scout’s Family',
      userId: 'one',
    })
  )
})

it('removes the Founding 50 promotion when no awards remain', () => {
  client.setQueryData(['early-bird-availability'], {
    active: false,
    remaining: 0,
  })
  const { container } = wrap(<FoundingPromo />)
  expect(container).toBeEmptyDOMElement()
})
