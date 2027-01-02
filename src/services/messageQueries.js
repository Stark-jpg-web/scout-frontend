import { scoutRequest } from './scoutApi'
export const historyOptions = (userId, threadId) => ({
  queryKey: ['account', userId, 'messages', 'history', threadId],
  queryFn: ({ pageParam, signal }) =>
    scoutRequest(
      '/messaging/' +
        threadId +
        '/messages' +
        (pageParam ? '?before=' + pageParam : ''),
      { signal }
    ).then((r) => r.data),
  initialPageParam: null,
  getNextPageParam: (last) => (last.hasMore ? last.items[0]?.seq : undefined),
  staleTime: 15000,
})
export const newestChat = (data) =>
  data?.items?.find((t) => t.status === 'accepted' && t.peer && !t.blocked)
export function mergeMessages(server, pending, actor) {
  const keys = new Set(server.map((m) => m.sender + ':' + m.clientId))
  return [
    ...server,
    ...pending
      .filter((m) => !keys.has(actor + ':' + m.clientId))
      .map((m) => ({ ...m, sender: actor, _id: m._id || m.clientId })),
  ]
}
