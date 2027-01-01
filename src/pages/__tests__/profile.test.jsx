import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import ProfilePage from '../ProfilePage'
import AccountButton from '../../components/account/AccountButton'
import i18n from '../../i18n'

let client
let profile
const reply = (status, body) => ({
  ok: status < 400,
  status,
  json: async () => body,
})
beforeEach(async () => {
  await i18n.changeLanguage('en')
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open')
  }
  profile = {
    _id: 'reader-id',
    firstName: 'Alex',
    lastName: 'Reader',
    username: 'alex_reader',
    email: 'alex@example.com',
    bio: 'Film lover',
    dateOfBirth: '2000-02-29T00:00:00.000Z',
    createdAt: '2026-01-01T00:00:00.000Z',
    favoriteMovies: [],
    favoriteShows: [],
    preferences: {},
  }
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url, options) => {
      if (String(url).endsWith('/me'))
        return profile
          ? reply(200, { data: { user: profile } })
          : reply(401, {})
      if (String(url).endsWith('/me/stats'))
        return reply(200, {
          data: { favorites: 0, watchlist: 0, rated: 0, recent: [] },
        })
      if (String(url).endsWith('/updateMe')) {
        profile = { ...profile, ...JSON.parse(options.body) }
        return reply(200, { data: { user: profile } })
      }
      if (String(url).includes('/me/username'))
        return reply(200, { data: { available: true } })
      if (String(url).endsWith('/me/status') && options.method === 'PATCH') {
        profile = { ...profile, status: JSON.parse(options.body) }
        return reply(200, { data: { user: profile } })
      }
      return reply(200, { genres: [], results: [] })
    })
  )
})
afterEach(() => {
  client?.clear()
  vi.unstubAllGlobals()
})
function mount(path = '/profile') {
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <AccountButton />
        <ProfilePage />
      </MemoryRouter>
    </QueryClientProvider>
  )
}

it('lets guests browse the profile and offers free signup for customization', async () => {
  profile = null
  const user = userEvent.setup()
  mount()
  await screen.findByRole('heading', { name: 'Guest', exact: true })
  await user.click(
    screen.getByRole('button', { name: 'Edit profile', exact: true })
  )
  const dialog = screen.getByRole('dialog')
  expect(
    within(dialog).getByRole('link', { name: 'Create free account' })
  ).toHaveAttribute('href', '/signup')
  expect(within(dialog).getByRole('link', { name: 'Log in' })).toHaveAttribute(
    'href',
    '/login'
  )
  expect(
    fetch.mock.calls.some(([, options]) => options?.method === 'PATCH')
  ).toBe(false)
})

it('saves profile edits to the API and updates the header immediately', async () => {
  const user = userEvent.setup()
  mount()
  await screen.findByRole('heading', { name: 'Alex Reader' })
  expect(screen.getByRole('link', { name: 'Your account' })).toHaveAttribute(
    'href',
    '/profile'
  )
  await user.click(
    screen.getByRole('button', { name: 'Edit profile', exact: true })
  )
  await user.clear(screen.getByLabelText('First name'))
  await user.type(screen.getByLabelText('First name'), 'Sam')
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
  await screen.findByRole('heading', { name: 'Sam Reader' })
  expect(screen.getByRole('link', { name: 'Your account' })).toHaveTextContent(
    'Sam'
  )
  const [, options] = fetch.mock.calls.find(([url]) =>
    String(url).endsWith('/updateMe')
  )
  expect(JSON.parse(options.body)).toMatchObject({
    firstName: 'Sam',
    dateOfBirth: '2000-02-29',
  })
  expect(options.credentials).toBe('include')
})

it('saves an emoji status with a duration and hides expired status without a reload', async () => {
  profile.status = {
    text: 'Short thought',
    emoji: '🧠',
    expiresAt: new Date(Date.now() + 400).toISOString(),
  }
  const user = userEvent.setup()
  mount()
  await screen.findByRole('button', { name: '🧠 Short thought' })
  await waitFor(() =>
    expect(
      screen.queryByRole('button', { name: '🧠 Short thought' })
    ).not.toBeInTheDocument()
  )
  await user.click(screen.getByRole('button', { name: '＋ Add a thought' }))
  await user.click(screen.getByRole('button', { name: '🍿 Movie night' }))
  await user.selectOptions(screen.getByLabelText('Clear after'), '1')
  await user.click(screen.getByRole('button', { name: 'Save status' }))
  await screen.findByRole('button', { name: '🍿 Movie night' })
  const [, options] = fetch.mock.calls.find(
    ([url, request]) =>
      String(url).endsWith('/me/status') && request.method === 'PATCH'
  )
  const body = JSON.parse(options.body)
  expect(body).toMatchObject({ emoji: '🍿', text: 'Movie night' })
  expect(new Date(body.expiresAt).getTime()).toBeGreaterThan(
    Date.now() + 3500000
  )
})

it('renders private information in preferences and localizes the guest view in Arabic', async () => {
  mount('/profile?tab=preferences')
  await screen.findByRole('heading', { name: 'Make yourself at home' })
  expect(screen.getByText('alex@example.com')).toBeInTheDocument()
  expect(
    screen.getByRole('link', { name: 'Reset password securely by email' })
  ).toHaveAttribute('href', '/forgot-password')
  await i18n.changeLanguage('ar')
  await screen.findByRole('heading', { name: 'اضبطها على ذوقك' })
  expect(document.documentElement.dir).toBe('rtl')
})
