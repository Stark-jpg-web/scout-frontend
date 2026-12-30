import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import Scrollbar from 'smooth-scrollbar'
import { SmoothScrollContext } from './SmoothScrollContext.js'

export default function SmoothScrollContainer({
  children,
  className = '',
  reducedMotion = false,
}) {
  const containerRef = useRef(null)
  const [scrollbarInstance, setScrollbarInstance] = useState(null)
  const location = useLocation()

  // Detect touch/mobile devices where native scrolling is 100x faster and has 0ms INP
  const isTouchDevice =
    typeof window !== 'undefined' &&
    (location.pathname === '/profile' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      reducedMotion ||
      window.matchMedia('(pointer: coarse)').matches ||
      'ontouchstart' in window ||
      window.innerWidth < 768)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    // On touch/mobile devices, use native GPU compositor scrolling for optimal INP & LCP
    if (isTouchDevice) return

    let disposed = false
    let initialized = false
    let scrollbar = null
    let initFrame = 0
    let disposeFrame = 0
    let readyFrame = 0

    const resetContainer = () => {
      container.removeAttribute('data-scrollbar')
      container.removeAttribute('tabindex')
      container.style.outline = ''
    }

    // Smooth-scrollbar attaches its listeners in a requestAnimationFrame after
    // construction. Destroying before that frame leaves zombie listeners that
    // block native scrolling and snap the container back to the top, so wait
    // until initialization has settled before destroying.
    const destroyScrollbar = () => {
      if (!scrollbar) return
      const instance = scrollbar
      scrollbar = null
      cancelAnimationFrame(readyFrame)

      if (initialized) {
        instance.destroy()
        resetContainer()
        return
      }

      disposeFrame = requestAnimationFrame(() => {
        disposeFrame = 0
        instance.destroy()
        resetContainer()
      })
    }

    // Defer creation by one frame so React StrictMode's mount cleanup can
    // cancel it before smooth-scrollbar ever schedules its own listeners.
    initFrame = requestAnimationFrame(() => {
      initFrame = 0
      if (disposed) return

      // Configure smooth momentum-based physics for desktop pointers only
      scrollbar = Scrollbar.init(container, {
        damping: 0.05,
        thumbMinSize: 24,
        renderByPixels: true,
        alwaysShowTracks: false,
        continuousScrolling: true,
      })

      // Wait for smooth-scrollbar's internal _init frame before exposing it.
      readyFrame = requestAnimationFrame(() => {
        readyFrame = 0
        if (disposed) {
          destroyScrollbar()
          return
        }
        initialized = true
        setScrollbarInstance(scrollbar)
      })
    })

    return () => {
      disposed = true
      cancelAnimationFrame(initFrame)
      cancelAnimationFrame(disposeFrame)
      destroyScrollbar()
      setScrollbarInstance(null)
    }
  }, [isTouchDevice])

  // Automatically scroll to top or target hash on route changes
  useEffect(() => {
    if (isTouchDevice) {
      if (location.hash && containerRef.current) {
        const targetId = location.hash.replace('#', '')
        const targetElement = document.getElementById(targetId)
        if (targetElement) {
          targetElement.scrollIntoView({ behavior: 'smooth' })
          return
        }
      }
      containerRef.current?.scrollTo({ top: 0, left: 0, behavior: 'smooth' })
      return
    }

    if (!scrollbarInstance) return

    if (location.hash) {
      const targetId = location.hash.replace('#', '')
      const targetElement = document.getElementById(targetId)
      if (targetElement) {
        scrollbarInstance.scrollIntoView(targetElement, {
          offsetTop: 20,
          onlyScrollIfNeeded: false,
        })
        return
      }
    }

    scrollbarInstance.scrollTo(0, 0, 500)
  }, [
    location.pathname,
    location.search,
    location.hash,
    scrollbarInstance,
    isTouchDevice,
  ])

  return (
    <SmoothScrollContext.Provider value={scrollbarInstance}>
      <div
        ref={containerRef}
        id="smooth-scroll-viewport"
        className={`w-full h-full ${
          isTouchDevice
            ? 'overflow-y-auto overscroll-y-contain [-webkit-overflow-scrolling:touch]'
            : 'overflow-hidden'
        } ${className}`.trim()}
      >
        {children}
      </div>
    </SmoothScrollContext.Provider>
  )
}
