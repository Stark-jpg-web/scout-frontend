export function getScrollViewport() {
  return typeof document === 'undefined'
    ? null
    : document.getElementById('smooth-scroll-viewport')
}

export function scrollViewportToTop(behavior = 'smooth') {
  const viewport = getScrollViewport()
  if (viewport) {
    if (
      behavior !== 'instant' &&
      typeof viewport.scrollTo === 'function'
    ) {
      viewport.scrollTo({ top: 0, left: 0, behavior })
    } else {
      viewport.scrollTop = 0
      viewport.scrollLeft = 0
    }
    return
  }
  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
    try {
      window.scrollTo({ top: 0, left: 0, behavior })
    } catch {
      window.scrollTo(0, 0)
    }
  }
}
