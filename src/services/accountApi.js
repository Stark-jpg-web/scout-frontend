const baseURL = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(
  /\/$/,
  ''
)

export async function accountRequest(
  path,
  { method = 'POST', body, signal } = {}
) {
  const response = await fetch(`${baseURL}/users${path}`, {
    method,
    credentials: 'include',
    signal,
    headers: { 'Content-Type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const data =
    response.status === 204 ? null : await response.json().catch(() => null)
  if (!response.ok) {
    if (
      response.status === 401 &&
      path !== '/me' &&
      /^\/(me(?:\/|$)|updateMe|updateMyPassword|deleteMe|admin\/)/.test(path)
    )
      window.dispatchEvent(new Event('scout-session-expired'))
    const error = new Error(
      data?.message || 'The account service could not complete this request.'
    )
    error.status = response.status
    error.fieldErrors = Array.isArray(data?.fieldErrors) ? data.fieldErrors : []
    throw error
  }
  if (response.status !== 204 && data === null) {
    const error = new Error(
      'The account service returned an unexpected response. Check that the API proxy is configured.'
    )
    error.status = 502
    throw error
  }
  return data
}
