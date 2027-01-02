const base = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/$/, '')
export async function scoutRequest(
  path,
  { method = 'GET', body, signal } = {}
) {
  const response = await fetch(`${base}${path}`, {
    method,
    credentials: 'include',
    signal,
    headers: { 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  const data =
    response.status === 204 ? null : await response.json().catch(() => null)
  if (!response.ok) {
    if (response.status === 401)
      window.dispatchEvent(new Event('scout-session-expired'))
    const error = new Error(
      data?.message || 'Scout could not complete this request.'
    )
    error.status = response.status
    error.fieldErrors = Array.isArray(data?.fieldErrors) ? data.fieldErrors : []
    throw error
  }
  return data
}
