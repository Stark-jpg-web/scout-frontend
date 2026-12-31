import { useEffect, useRef, useState } from 'react'

export default function useNearViewport({
  once = false,
  rootMargin = '0px',
  enabled = true,
} = {}) {
  const ref = useRef(null)
  const [near, setNear] = useState(false)
  const complete = once && near

  useEffect(() => {
    const node = ref.current
    if (!enabled || !node || complete) return
    if (typeof IntersectionObserver === 'undefined') {
      const fallback = setTimeout(() => setNear(true), 0)
      return () => clearTimeout(fallback)
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        setNear(entry.isIntersecting)
        if (once && entry.isIntersecting) observer.disconnect()
      },
      {
        root: node.closest('#smooth-scroll-viewport'),
        rootMargin,
      }
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [complete, enabled, once, rootMargin])

  return [ref, near]
}
