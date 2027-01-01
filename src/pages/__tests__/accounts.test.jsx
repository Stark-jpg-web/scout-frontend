import { accountRequest } from '../../services/accountApi'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import AccountPage from '../AccountPage'
import { useAccountActions, useSession, useSessionSync } from '../../hooks/useSession'
import PasswordPage from '../PasswordPage'
import AccountNotice from '../../components/account/AccountNotice'
import i18n from '../../i18n'
import { filterPerformanceEvent } from '../../utils/accountTelemetry'

const response = (status, data) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => data,
})
let handleRequest
let client
function mount(element, path = '/login', route = '*') {
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/" element={<h1>Discover</h1>} />
          <Route path={route} element={element} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  )
}
function SignOutProbe() {
  const { signOut } = useAccountActions()
  const location = useLocation()
  return (
    <>
      <output data-testid="location">
        {location.pathname}
        {location.search}
      </output>
      <button onClick={() => signOut().catch(() => {})}>Sign out</button>
    </>
  )
}
function mountSignOut(path, user) {
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  })
  if (user) client.setQueryData(['account', 'session'], user)
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <SignOutProbe />
      </MemoryRouter>
    </QueryClientProvider>
  )
}
beforeEach(async () => {
  await i18n.changeLanguage('en')
  handleRequest = () => response(401, {})
  vi.stubGlobal(
    'fetch',
    vi.fn((url, options) => Promise.resolve(handleRequest(url, options)))
  )
})
afterEach(() => {
  client?.clear()
  vi.unstubAllGlobals()
})

describe('Scout accounts', () => {
  it('clears private state immediately when a protected API request reports an expired session', async () => {
    function Probe() {
      useSessionSync()
      const { data } = useSession()
      return <p>{data?.firstName || 'Guest session'}</p>
    }
    handleRequest = () => response(200, { data: { user: { _id: 'member', firstName: 'Alex' } } })
    mount(<Probe />, '/profile')
    await screen.findByText('Alex')
    client.setQueryData(['account', 'member', 'badges'], { private: true })
    handleRequest = () => response(401, {})
    await act(async () => {
      await expect(accountRequest('/me/badge', { method: 'PATCH', body: { badge: null } })).rejects.toThrow()
    })
    await waitFor(() => expect(client.getQueryData(['account', 'session'])).toBe(null))
    expect(client.getQueryData(['account', 'member', 'badges'])).toBeUndefined()
    expect(screen.getByText('Guest session')).toBeInTheDocument()
  })

  it('takes an existing session straight to Discover even with a return target', async () => {
    handleRequest = () => response(200, { data: { user: { firstName: 'Alex' } } })
    mount(<AccountPage />, '/login?returnTo=/profile')
    await screen.findByRole('heading', { name: 'Discover' })
    expect(screen.queryByText('You’re in, Alex.')).toBeNull()
  })
  it('lets returning users sign in directly and links new users to signup', async () => {
    const user = userEvent.setup()
    handleRequest = (url) =>
      url.endsWith('/login')
        ? response(200, { data: { user: { firstName: 'Alex' } } })
        : response(401, {})
    mount(<AccountPage />)
    await user.click(
      screen.getByRole('button', {
        name: 'Already have an account? Use your password',
      })
    )
    expect(screen.getByRole('link', { name: 'Create one' })).toHaveAttribute(
      'href',
      '/signup'
    )
    await user.type(
      screen.getByLabelText('Email address'),
      'reader@example.com'
    )
    await user.type(screen.getByLabelText('Password'), 'Password123!')
    await user.click(
      screen.getByRole('button', { name: 'Sign in', exact: true })
    )
    await screen.findByRole('heading', { name: 'Discover' })
    const request = fetch.mock.calls.find(([url]) => url.endsWith('/login'))
    expect(request[1].credentials).toBe('include')
    expect(JSON.parse(request[1].body)).toEqual({
      email: 'reader@example.com',
      password: 'Password123!',
    })
  })
  it('localizes the account form and document direction for Arabic', async () => {
    await i18n.changeLanguage('ar')
    mount(<AccountPage />)
    expect(document.documentElement.dir).toBe('rtl')
    expect(screen.getByLabelText(i18n.t('account.email'))).toHaveAttribute(
      'type',
      'email'
    )
    expect(
      screen.getByRole('button', {
        name: i18n.t('account.continue'),
        exact: true,
      })
    ).toBeEnabled()
  })

  it('signs out without clearing the local collection', async () => {
    const user = userEvent.setup()
    const collection = JSON.stringify({
      state: { favorites: { 'movie:42': { id: 42, media_type: 'movie' } } },
      version: 1,
    })
    localStorage.setItem('frame-finder-storage', collection)
    handleRequest = (url) =>
      url.endsWith('/logout')
        ? response(200, {})
        : response(200, { data: { user: { firstName: 'Alex' } } })
    function SignOutTest() {
      const { signOut } = useAccountActions()
      return <button onClick={signOut}>Sign out</button>
    }
    mount(<SignOutTest />)
    await user.click(await screen.findByRole('button', { name: 'Sign out' }))
    await waitFor(() => expect(client.getQueryData(['account', 'session'])).toBe(null))
    expect(localStorage.getItem('frame-finder-storage')).toBe(collection)
  })

  it('stays on the same page when a user signs out of discovery', async () => {
    const user = userEvent.setup()
    handleRequest = (url) =>
      url.endsWith('/logout') ? response(200, {}) : response(401, {})
    mountSignOut('/discover/popular?page=2', {
      _id: 'reader-id',
      username: 'alex_reader',
    })
    await user.click(screen.getByRole('button', { name: 'Sign out' }))
    await waitFor(() =>
      expect(client.getQueryData(['account', 'session'])).toBe(null)
    )
    expect(screen.getByTestId('location')).toHaveTextContent(
      '/discover/popular?page=2'
    )
  })

  it('opens the public profile after signing out of the personal profile', async () => {
    const user = userEvent.setup()
    handleRequest = (url) =>
      url.endsWith('/logout') ? response(200, {}) : response(401, {})
    mountSignOut('/profile?tab=preferences', {
      _id: 'reader-id',
      username: 'alex_reader',
    })
    await user.click(screen.getByRole('button', { name: 'Sign out' }))
    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent('/u/alex_reader')
    )
    expect(client.getQueryData(['account', 'session'])).toBe(null)
  })

  it('keeps another member public profile open after signing out', async () => {
    const user = userEvent.setup()
    handleRequest = (url) =>
      url.endsWith('/logout') ? response(200, {}) : response(401, {})
    mountSignOut('/u/other_member', {
      _id: 'reader-id',
      username: 'alex_reader',
    })
    await user.click(screen.getByRole('button', { name: 'Sign out' }))
    await waitFor(() =>
      expect(client.getQueryData(['account', 'session'])).toBe(null)
    )
    expect(screen.getByTestId('location')).toHaveTextContent('/u/other_member')
  })

  it('excludes account links and removes queries from performance events', () => {
    expect(
      filterPerformanceEvent({
        url: 'https://scout.example/reset-password/secret',
      })
    ).toBe(null)
    expect(
      filterPerformanceEvent({
        url: 'https://scout.example/auth/continue#token=secret',
      })
    ).toBe(null)
    expect(
      filterPerformanceEvent({ url: 'https://scout.example/search?q=private' })
        .url
    ).toBe('https://scout.example/search')
  })
  it('submits the new password to the backend and accepts the cookie session', async () => {
    const user = userEvent.setup()
    handleRequest = (url) =>
      url.includes('/resetPassword/')
        ? response(200, { data: { user: { firstName: 'Alex' } } })
        : response(401, {})
    const token = 'a'.repeat(64)
    mount(
      <PasswordPage mode="reset" />,
      '/reset-password/' + token,
      '/reset-password/:token'
    )
    await user.type(screen.getByLabelText('New password'), 'Password123!')
    await user.type(
      screen.getByLabelText('Confirm new password'),
      'Different123!'
    )
    await user.click(screen.getByRole('button', { name: 'Save new password' }))
    expect(screen.getByRole('alert')).toHaveTextContent('do not match')
    expect(fetch).not.toHaveBeenCalled()
    await user.clear(screen.getByLabelText('Confirm new password'))
    await user.type(
      screen.getByLabelText('Confirm new password'),
      'Password123!'
    )
    await user.click(screen.getByRole('button', { name: 'Save new password' }))
    await screen.findByRole('heading', { name: 'You’re back in.' })
    expect(fetch).toHaveBeenCalledWith(
      '/api/v1/users/resetPassword/' + token,
      expect.objectContaining({
        method: 'PATCH',
        credentials: 'include',
        body: JSON.stringify({
          password: 'Password123!',
          passwordConfirm: 'Password123!',
        }),
      })
    )
    expect(client.getQueryData(['account', 'session']).firstName).toBe('Alex')
  })

  it('offers a fresh link after an expired password reset', async () => {
    const user = userEvent.setup()
    handleRequest = () => response(400, { message: 'Expired token' })
    mount(
      <PasswordPage mode="reset" />,
      '/reset-password/' + 'a'.repeat(64),
      '/reset-password/:token'
    )
    await user.type(screen.getByLabelText('New password'), 'Password123!')
    await user.type(
      screen.getByLabelText('Confirm new password'),
      'Password123!'
    )
    await user.click(screen.getByRole('button', { name: 'Save new password' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('expired')
    expect(
      screen.getByRole('link', { name: 'Request a new reset link' })
    ).toHaveAttribute('href', '/forgot-password')
  })

  it('requests email proof before showing whether the account exists', async () => {
    const user = userEvent.setup()
    handleRequest = (url) =>
      url.endsWith('/access')
        ? response(202, { status: 'success' })
        : response(401, {})
    mount(<AccountPage />)
    await user.type(
      screen.getByLabelText('Email address'),
      'reader@example.com'
    )
    await user.click(
      screen.getByRole('button', { name: 'Continue', exact: true })
    )
    await screen.findByRole('heading', { name: 'Check your inbox.' })
    expect(screen.queryByLabelText('Password')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('First name')).not.toBeInTheDocument()
    expect(fetch.mock.calls.some(([url]) => url.includes('exists'))).toBe(false)
  })

  it('guides a verified new email through four signup steps and sends the profile', async () => {
    const user = userEvent.setup()
    handleRequest = (url) => {
      if (url.endsWith('/access/verify'))
        return response(200, {
          data: {
            email: 'reader@example.com',
            next: 'signup',
            signupTicket: 'mailbox-proof',
          },
        })
      if (url.endsWith('/signup'))
        return response(201, { data: { user: { firstName: 'Alex' } } })
      return response(401, {})
    }
    mount(<AccountPage />, '/auth/continue#token=' + 'a'.repeat(64))
    await user.click(
      screen.getByRole('button', { name: 'Continue', exact: true })
    )
    await user.type(await screen.findByLabelText('First name'), 'Alex')
    await user.type(screen.getByLabelText('Last name (optional)'), 'Reader')
    await user.click(
      screen.getByRole('button', { name: 'Continue', exact: true })
    )
    await user.type(screen.getByLabelText('Username'), 'alex_reader')
    await user.click(
      screen.getByRole('button', { name: 'Continue', exact: true })
    )
    await user.type(screen.getByLabelText('Date of birth'), '2002-01-15')
    await user.click(
      screen.getByRole('button', { name: 'Continue', exact: true })
    )
    await user.type(screen.getByLabelText('Password'), 'Password123!')
    await user.click(screen.getByRole('checkbox'))
    await user.click(screen.getByRole('button', { name: 'Create my account' }))
    await screen.findByRole('heading', { name: 'Discover' })
    const signup = fetch.mock.calls.find(([url]) => url.endsWith('/signup'))
    expect(JSON.parse(signup[1].body)).toMatchObject({
      firstName: 'Alex',
      lastName: 'Reader',
      username: 'alex_reader',
      dateOfBirth: '2002-01-15',
      signupTicket: 'mailbox-proof',
      acceptPrivacy: true,
    })
  })

  it('sends verified existing users to password sign-in and supports recovery', async () => {
    const user = userEvent.setup()
    handleRequest = (url) =>
      url.endsWith('/access/verify')
        ? response(200, {
            data: { email: 'reader@example.com', next: 'password' },
          })
        : response(401, {})
    mount(<AccountPage />, '/auth/continue#token=' + 'a'.repeat(64))
    await user.click(
      screen.getByRole('button', { name: 'Continue', exact: true })
    )
    await screen.findByLabelText('Password')
    expect(screen.queryByLabelText('First name')).not.toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Forgot your password?' })
    ).toHaveAttribute('href', '/forgot-password')
  })

  it('keeps guest storage available when the account API is offline', async () => {
    handleRequest = () => response(503, {})
    mount(<AccountNotice />)
    expect(await screen.findByText('Make Scout yours')).toBeInTheDocument()
    expect(screen.getByText(/Save your collection across devices/)).toBeInTheDocument()
    expect(screen.getByRole('link')).toHaveAttribute('href', '/login')
    await waitFor(() => expect(fetch).toHaveBeenCalled())
  })
})
