import { scoutRequest } from './scoutApi'

// Tokens stay in memory. The browser receives subscribe access to its own inbox only.
export function subscribeInbox({
  onChange,
  onStatus,
  EventSourceClass = window.EventSource,
}) {
  let source,
    timer,
    stopped = false,
    lastEventId = '',
    failures = 0
  const controller = new AbortController()
  const renew = async () => {
    if (stopped) return
    clearTimeout(timer)
    source?.close()
    try {
      const { data } = await scoutRequest('/messaging/token', {
        signal: controller.signal,
      })
      if (stopped) return
      const url = new URL('https://main.realtime.ably.net/event-stream')
      url.search = new URLSearchParams({
        v: '1.2',
        channels: data.channel,
        accessToken: data.token,
        ...(lastEventId ? { lastEvent: lastEventId } : {}),
      })
      source = new EventSourceClass(url.href)
      source.onopen = () => {
        if (stopped) return
        failures = 0
        onStatus('live')
        onChange()
      }
      source.onmessage = (event) => {
        if (stopped) return
        lastEventId = event.lastEventId || lastEventId
        try {
          if (JSON.parse(event.data).name === 'inbox.changed') onChange()
        } catch {
          /* Ignore malformed transport events. */
        }
      }
      source.onerror = () => {
        if (stopped) return
        onStatus('reconnecting')
        source.close()
        clearTimeout(timer)
        timer = setTimeout(
          renew,
          Math.min(30000, 1000 * 2 ** Math.min(failures++, 5))
        )
      }
      timer = setTimeout(
        renew,
        Math.max(1000, data.expiresAt - Date.now() - 30000)
      )
    } catch (error) {
      if (stopped) return
      onStatus(error.status === 503 ? 'unconfigured' : 'reconnecting')
      timer = setTimeout(
        renew,
        error.status === 503
          ? 300000
          : Math.min(30000, 1000 * 2 ** Math.min(failures++, 5))
      )
    }
  }
  void renew()
  return () => {
    stopped = true
    clearTimeout(timer)
    source?.close()
    controller.abort()
  }
}

// Tabs on the same browser share a leader connection when Web Locks are available.
export function subscribeSharedInbox(userId, callbacks) {
  if (!navigator.locks || !window.BroadcastChannel)
    return subscribeInbox(callbacks)
  const channel = new BroadcastChannel('scout-inbox-' + userId)
  const controller = new AbortController()
  let release,
    stop,
    backup,
    leader = false,
    stopped = false,
    lastStatus = 'connecting',
    heartbeat = Date.now()
  const changed = () => {
    callbacks.onChange()
    channel.postMessage({ kind: 'changed' })
  }
  channel.onmessage = ({ data }) => {
    if (data.kind === 'changed') callbacks.onChange()
    if (data.kind === 'hello' && leader)
      channel.postMessage({ kind: 'status', status: lastStatus })
    if (data.kind === 'status' && !leader) {
      heartbeat = Date.now()
      backup?.()
      backup = undefined
      callbacks.onStatus(data.status)
    }
  }
  channel.postMessage({ kind: 'hello' })
  void navigator.locks
    .request(
      'scout-inbox-' + userId,
      { signal: controller.signal },
      async () => {
        if (stopped) return
        leader = true
        backup?.()
        backup = undefined
        stop = subscribeInbox({
          onChange: changed,
          onStatus: (status) => {
            lastStatus = status
            callbacks.onStatus(status)
            channel.postMessage({ kind: 'status', status })
          },
        })
        await new Promise((resolve) => {
          release = resolve
        })
        stop()
      }
    )
    .catch(() => {
      if (!stopped && !backup) backup = subscribeInbox(callbacks)
    })
  const timer = setInterval(() => {
    if (leader) channel.postMessage({ kind: 'status', status: lastStatus })
    // A suspended leader tab must not prevent an active tab from receiving messages.
    else if (Date.now() - heartbeat > 5000 && !backup)
      backup = subscribeInbox(callbacks)
  }, 2000)
  return () => {
    stopped = true
    clearInterval(timer)
    stop?.()
    backup?.()
    release?.()
    controller.abort()
    channel.close()
  }
}
