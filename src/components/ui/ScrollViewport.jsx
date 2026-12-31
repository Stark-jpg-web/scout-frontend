import { useEffect, useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

export default function ScrollViewport({ children, className = '' }) {
  const ref = useRef(null)
  const positions = useRef(new Map())
  const previous = useRef(null)
  const { hash, key, pathname } = useLocation()
  const navigationType = useNavigationType()

  useLayoutEffect(() => {
    const viewport = ref.current
    const last = previous.current
    previous.current = { hash, pathname }

    if (hash) {
      const target = document.getElementById(hash.slice(1))
      if (target && viewport.contains(target))
        target.scrollIntoView({ block: 'start' })
    } else if (navigationType === 'POP') {
      viewport.scrollTop = positions.current.get(key) ?? 0
    } else if (last?.pathname !== pathname || last?.hash) {
      viewport.scrollTop = 0
    }
  }, [hash, key, navigationType, pathname])

  useEffect(() => {
    const viewport = ref.current
    const saved = positions.current
    const remember = () => {
      saved.set(key, viewport.scrollTop)
      if (saved.size > 100) saved.delete(saved.keys().next().value)
    }
    viewport.addEventListener('scroll', remember, { passive: true })
    return () => viewport.removeEventListener('scroll', remember)
  }, [key])

  return (
    <div
      ref={ref}
      id="smooth-scroll-viewport"
      className={'min-h-0 w-full overflow-y-auto ' + className}
    >
      {children}
    </div>
  )
}
