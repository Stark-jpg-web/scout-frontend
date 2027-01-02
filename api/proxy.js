import process from 'node:process'
import { Buffer } from 'node:buffer'

// The API origin is server-only. Browser requests and cookies stay same-origin.
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  const fail = (code, message) => {
    res.statusCode = code
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ status: 'error', message }))
  }
  let origin
  try {
    origin = new URL(process.env.SCOUT_BACKEND_URL)
    if (
      origin.protocol !== 'https:' ||
      origin.username ||
      origin.password ||
      origin.pathname !== '/' ||
      origin.search ||
      origin.hash
    )
      throw new Error()
  } catch {
    return fail(503, 'Scout API is not configured.')
  }
  const requestURL = new URL(req.url, 'https://scout.invalid')
  const path = requestURL.searchParams.get('path') || ''
  if (
    !/^v1(?:\/[a-zA-Z0-9_%-]+)*\/?$/.test(path) ||
    path.includes('..') ||
    /%2e|%2f|%5c/i.test(path)
  )
    return fail(404, 'API route unavailable.')
  requestURL.searchParams.delete('path')
  const target = new URL(`/api/${path}`, origin)
  target.search = requestURL.searchParams.toString()
  const headers = new Headers()
  for (const key of [
    'content-type',
    'cookie',
    'authorization',
    'origin',
    'referer',
    'accept',
    'sec-fetch-site',
  ])
    if (req.headers[key]) headers.set(key, req.headers[key])
  if (process.env.SCOUT_VERCEL_BYPASS_SECRET) {
    headers.set(
      'x-vercel-protection-bypass',
      process.env.SCOUT_VERCEL_BYPASS_SECRET
    )
  }
  // Never trust a caller-supplied forwarded IP. The upstream uses its Vercel edge.
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 55000)
  try {
    let body
    if (!['GET', 'HEAD'].includes(req.method)) {
      if (req.body !== undefined)
        body = Buffer.isBuffer(req.body)
          ? req.body
          : Buffer.from(
              typeof req.body === 'string'
                ? req.body
                : headers
                      .get('content-type')
                      ?.startsWith('application/x-www-form-urlencoded')
                  ? new URLSearchParams(req.body).toString()
                  : JSON.stringify(req.body)
            )
      else {
        const chunks = []
        let size = 0
        for await (const chunk of req) {
          size += chunk.length
          if (size > 4 * 1024 * 1024) return fail(413, 'Request exceeds 4 MB.')
          chunks.push(chunk)
        }
        body = Buffer.concat(chunks)
      }
      if (body.length > 4 * 1024 * 1024)
        return fail(413, 'Request exceeds 4 MB.')
    }
    const upstream = await fetch(target, {
      method: req.method,
      headers,
      body,
      redirect: 'manual',
      signal: controller.signal,
    })
    const location = upstream.headers?.get('location') || ''
    if (
      (upstream.status >= 300 &&
        upstream.status < 400 &&
        /^https:\/\/vercel\.com\/sso-api(?:\?|$)/.test(location)) ||
      (upstream.status === 401 &&
        upstream.headers?.get('x-vercel-mitigated') === 'challenge')
    ) {
      return fail(
        503,
        'The backend deployment requires Vercel authentication. Configure SCOUT_VERCEL_BYPASS_SECRET in the frontend project, or select an accessible production backend URL.'
      )
    }
    if (
      upstream.status === 404 &&
      upstream.headers?.get('x-vercel-error') === 'NOT_FOUND'
    ) {
      return fail(
        502,
        'The backend deployment or function was not found. Check SCOUT_BACKEND_URL and the backend deployment routing.'
      )
    }
    if (
      upstream.status === 303 &&
      /^v1\/users\/providers\/(google|apple)\/callback$/.test(path) &&
      /^\/(auth\/provider\?status=(failed|cancelled|collision|email|signed-in|onboarding)|profile\?provider=linked)$/.test(
        location
      )
    ) {
      res.statusCode = 303
      res.setHeader('Location', location)
      const cookies = upstream.headers.getSetCookie()
      if (cookies.length) res.setHeader('Set-Cookie', cookies)
      return res.end()
    }
    if (upstream.status >= 300 && upstream.status < 400)
      return fail(502, 'Scout API returned an unexpected redirect.')
    res.statusCode = upstream.status
    for (const name of [
      'content-type',
      'retry-after',
      'ratelimit',
      'ratelimit-policy',
    ]) {
      const value = upstream.headers.get(name)
      if (value) res.setHeader(name, value)
    }
    const cookies = upstream.headers.getSetCookie()
    if (cookies.length) res.setHeader('Set-Cookie', cookies)
    if (req.method === 'HEAD' || upstream.status === 204) return res.end()
    res.end(Buffer.from(await upstream.arrayBuffer()))
  } catch (error) {
    return fail(
      error.name === 'AbortError' ? 504 : 502,
      'Scout API is temporarily unavailable.'
    )
  } finally {
    clearTimeout(timer)
  }
}
