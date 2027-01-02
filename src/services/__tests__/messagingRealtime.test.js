import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { subscribeInbox } from '../messagingRealtime'
import { scoutRequest } from '../scoutApi'
vi.mock('../scoutApi', () => ({ scoutRequest: vi.fn() }))
const sources = []
class Source {
  constructor(url) {
    this.url = url
    this.close = vi.fn()
    sources.push(this)
  }
}
let stop
beforeEach(() => {
  vi.useFakeTimers()
  vi.clearAllMocks()
  sources.length = 0
  scoutRequest.mockResolvedValue({
    data: {
      token: 'scoped-jwt',
      channel: 'scout:inbox:user-1',
      expiresAt: Date.now() + 300000,
    },
  })
})
afterEach(() => {
  stop?.()
  vi.useRealTimers()
})
describe('SSE inbox transport', () => {
  it('uses the private channel, processes events and refreshes tokens before expiry', async () => {
    const onChange = vi.fn(),
      onStatus = vi.fn()
    stop = subscribeInbox({ onChange, onStatus, EventSourceClass: Source })
    await vi.advanceTimersByTimeAsync(0)
    const url = new URL(sources[0].url)
    expect(url.searchParams.get('channels')).toBe('scout:inbox:user-1')
    expect(url.searchParams.get('key')).toBe(null)
    sources[0].onopen()
    sources[0].onmessage({
      data: JSON.stringify({ name: 'inbox.changed', data: '{}' }),
      lastEventId: 'cursor-1',
    })
    expect(onChange).toHaveBeenCalledTimes(2)
    expect(onStatus).toHaveBeenCalledWith('live')
    await vi.advanceTimersByTimeAsync(270000)
    expect(sources[0].close).toHaveBeenCalled()
    expect(new URL(sources[1].url).searchParams.get('lastEvent')).toBe(
      'cursor-1'
    )
  })
  it('reconnects with backoff and disposes all work on logout', async () => {
    stop = subscribeInbox({
      onChange: vi.fn(),
      onStatus: vi.fn(),
      EventSourceClass: Source,
    })
    await vi.advanceTimersByTimeAsync(0)
    sources[0].onerror()
    expect(sources[0].close).toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1000)
    expect(sources).toHaveLength(2)
    stop()
    await vi.advanceTimersByTimeAsync(600000)
    expect(sources).toHaveLength(2)
  })
  it('reports missing configuration without hammering the token endpoint', async () => {
    scoutRequest.mockRejectedValue(
      Object.assign(new Error('Unconfigured'), { status: 503 })
    )
    const onStatus = vi.fn()
    stop = subscribeInbox({
      onChange: vi.fn(),
      onStatus,
      EventSourceClass: Source,
    })
    await vi.advanceTimersByTimeAsync(0)
    expect(onStatus).toHaveBeenCalledWith('unconfigured')
    await vi.advanceTimersByTimeAsync(290000)
    expect(scoutRequest).toHaveBeenCalledTimes(1)
  })
})

it('shares one connection between tabs and hands leadership over when the first closes', async () => {
  const { subscribeSharedInbox } = await import('../messagingRealtime')
  const buses = new Set()
  class Bus {
    constructor() {
      buses.add(this)
    }
    postMessage(data) {
      buses.forEach((bus) => {
        if (bus !== this) bus.onmessage?.({ data })
      })
    }
    close() {
      buses.delete(this)
    }
  }
  let tail = Promise.resolve()
  const request = (_name, _options, task) => {
    const result = tail.then(task)
    tail = result.catch(() => {})
    return result
  }
  vi.stubGlobal('BroadcastChannel', Bus)
  vi.stubGlobal('navigator', { locks: { request } })
  vi.stubGlobal('EventSource', Source)
  const first = { onChange: vi.fn(), onStatus: vi.fn() }
  const second = { onChange: vi.fn(), onStatus: vi.fn() }
  const stopFirst = subscribeSharedInbox('user-1', first)
  const stopSecond = subscribeSharedInbox('user-1', second)
  try {
    await vi.advanceTimersByTimeAsync(0)
    expect(sources).toHaveLength(1)
    sources[0].onopen()
    expect(second.onStatus).toHaveBeenCalledWith('live')
    sources[0].onmessage({ data: JSON.stringify({ name: 'inbox.changed' }) })
    expect(second.onChange).toHaveBeenCalled()
    stopFirst()
    await vi.advanceTimersByTimeAsync(0)
    expect(sources).toHaveLength(2)
    expect(sources[0].close).toHaveBeenCalled()
  } finally {
    stopFirst()
    stopSecond()
    vi.unstubAllGlobals()
  }
})
