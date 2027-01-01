import { useCallback, useEffect, useState } from 'react'

// Native dialogs live above ordinary z-index layers. Keep notices in the active layer.
export default function useNotificationHost(active) {
  const [host, setHost] = useState(() => document.body)
  const sync = useCallback(
    () =>
      setHost(
        [...document.querySelectorAll('dialog[open]')].at(-1) || document.body
      ),
    []
  )
  useEffect(() => {
    if (!active) return
    queueMicrotask(sync)
    const observer = new MutationObserver(sync)
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['open'],
    })
    return () => observer.disconnect()
  }, [active, sync])
  return [host, sync]
}
