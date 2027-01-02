import { it, expect } from 'vitest'
import { newestChat, mergeMessages, historyOptions } from '../messageQueries'
it('selects only an eligible accepted conversation', () => {
  expect(
    newestChat({
      items: [
        { status: 'pending', peer: {} },
        { status: 'accepted', peer: {}, blocked: true },
        { status: 'accepted', peer: {}, _id: 'ok' },
      ],
    })._id
  ).toBe('ok')
})
it('reconciles a lost-response retry by sender and client ID without collapsing similar texts', () => {
  const actual = {
    _id: 'server',
    sender: 'me',
    clientId: 'first',
    body: 'Hello',
    seq: 1,
  }
  const pending = [
    { clientId: 'first', body: 'Hello', failed: true },
    { clientId: 'second', body: 'Hello', sending: true },
  ]
  const result = mergeMessages([actual], pending, 'me')
  expect(result.map((m) => m.clientId)).toEqual(['first', 'second'])
  expect(result[0]).toBe(actual)
  expect(result[1].sending).toBe(true)
  expect(historyOptions('me', 'chat').queryKey).toEqual([
    'account',
    'me',
    'messages',
    'history',
    'chat',
  ])
})
