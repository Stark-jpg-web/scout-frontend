import { createContext, useContext } from 'react'
export const MessagingContext = createContext({
  status: 'connecting',
  unread: 0,
})
export function useMessaging() {
  return useContext(MessagingContext)
}
