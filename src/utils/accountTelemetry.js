// Account links can contain credentials. Do not send these routes to telemetry.
export function filterPerformanceEvent(event) {
  const url = new URL(event.url)
  if (
    /^\/(reset-password|auth|login|signup|forgot-password)(\/|$)/.test(
      url.pathname
    )
  )
    return null
  return { ...event, url: `${url.origin}${url.pathname}` }
}
