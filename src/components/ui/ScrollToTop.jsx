import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { scrollViewportToTop } from '../../utils/scroll.js'

/**
 * ScrollToTop
 * Automatically scrolls to top on route change or to hash anchors (e.g., #genres).
 */
function ScrollToTop() {
  const { pathname, search, hash } = useLocation()

  useEffect(() => {
    if (hash) {
      const targetId = hash.replace('#', '')
      const element = document.getElementById(targetId)
      if (element) {
        element.scrollIntoView({ behavior: 'smooth' })
        return
      }
    }
    scrollViewportToTop('smooth')
  }, [pathname, search, hash])

  return null
}

export default ScrollToTop
