import { afterEach, expect, it, vi } from 'vitest'
import handler from '../../../api/proxy.js'
import { avatarUrl } from '../profileApi'
import process from 'node:process'

const previous = process.env.SCOUT_BACKEND_URL
const previousBypass = process.env.SCOUT_VERCEL_BYPASS_SECRET
afterEach(() => {
  vi.unstubAllGlobals()
  if (previous === undefined) delete process.env.SCOUT_BACKEND_URL
  else process.env.SCOUT_BACKEND_URL = previous
  if (previousBypass === undefined)
    delete process.env.SCOUT_VERCEL_BYPASS_SECRET
  else process.env.SCOUT_VERCEL_BYPASS_SECRET = previousBypass
})
function response() {
  return {
    headers: {},
    setHeader(key, value) {
      this.headers[key] = value
    },
    end(body) {
      this.body = body
    },
  }
}
it('proxies API queries and session cookies through the frontend origin', async () => {
  process.env.SCOUT_BACKEND_URL = 'https://scout-api.example.com'
  const headers = new Headers({ 'content-type': 'application/json' })
  headers.append(
    'set-cookie',
    'jwt=test; Path=/; HttpOnly; Secure; SameSite=Lax'
  )
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({
      status: 200,
      headers,
      arrayBuffer: async () =>
        new TextEncoder().encode('{"status":"success"}').buffer,
    }))
  )
  const res = response()
  await handler(
    {
      url: '/api/proxy?path=v1/users/me&language=ar',
      method: 'PATCH',
      headers: { cookie: 'jwt=previous', 'content-type': 'application/json' },
      body: { firstName: 'Alex' },
    },
    res
  )
  const [url, request] = fetch.mock.calls[0]
  expect(String(url)).toBe(
    'https://scout-api.example.com/api/v1/users/me?language=ar'
  )
  expect(request.headers.get('cookie')).toBe('jwt=previous')
  expect(JSON.parse(request.body.toString())).toEqual({ firstName: 'Alex' })
  expect(res.headers['Set-Cookie']).toEqual([
    'jwt=test; Path=/; HttpOnly; Secure; SameSite=Lax',
  ])
  expect(res.headers['Cache-Control']).toBe('no-store')
})
it('rejects missing upstream configuration, traversal and redirects', async () => {
  delete process.env.SCOUT_BACKEND_URL
  let res = response()
  await handler(
    { headers: {}, method: 'GET', url: '/api/proxy?path=v1/users/me' },
    res
  )
  expect(res.statusCode).toBe(503)
  process.env.SCOUT_BACKEND_URL = 'https://scout-api.example.com'
  res = response()
  await handler(
    { headers: {}, method: 'GET', url: '/api/proxy?path=v1/%2e%2e/secrets' },
    res
  )
  expect(res.statusCode).toBe(404)
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ status: 307 }))
  )
  res = response()
  await handler(
    { headers: {}, method: 'GET', url: '/api/proxy?path=v1/users/me' },
    res
  )
  expect(res.statusCode).toBe(502)
})
it('allows Cloudinary avatar delivery and rejects arbitrary image hosts', () => {
  expect(
    avatarUrl(
      'https://res.cloudinary.com/scout/image/upload/v123/scout/avatars/123.webp'
    )
  ).toContain('res.cloudinary.com')
  expect(avatarUrl('https://evil.example/avatar.webp')).toBe('')
})

it('keeps the backend automation credential server-side and explains protected deployments', async () => {
  process.env.SCOUT_BACKEND_URL = 'https://scout-api.example.com'
  process.env.SCOUT_VERCEL_BYPASS_SECRET = 'test-server-secret'
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({
      status: 302,
      headers: new Headers({
        location: 'https://vercel.com/sso-api?url=protected',
      }),
    }))
  )
  const res = response()
  await handler(
    {
      headers: { 'x-vercel-protection-bypass': 'untrusted-client-value' },
      method: 'GET',
      url: '/api/proxy?path=v1/users/me',
    },
    res
  )
  const [url, request] = fetch.mock.calls[0]
  expect(request.headers.get('x-vercel-protection-bypass')).toBe(
    'test-server-secret'
  )
  expect(String(url)).not.toContain('test-server-secret')
  expect(res.statusCode).toBe(503)
  expect(res.body).toContain('requires Vercel authentication')
  expect(res.body).not.toContain('test-server-secret')
})

it('distinguishes a missing Vercel backend from an application 404', async () => {
  process.env.SCOUT_BACKEND_URL = 'https://scout-api.example.com'
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({
      status: 404,
      headers: new Headers({ 'x-vercel-error': 'NOT_FOUND' }),
    }))
  )
  const res = response()
  await handler(
    { headers: {}, method: 'GET', url: '/api/proxy?path=v1/health' },
    res
  )
  expect(res.statusCode).toBe(502)
  expect(res.body).toContain('Check SCOUT_BACKEND_URL')
})
