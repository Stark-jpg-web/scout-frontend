import { useRef, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  FaChevronLeft,
  FaChevronRight,
  FaArrowRight,
  FaArrowLeft,
} from 'react-icons/fa'
import MediaCard from './MediaCard.jsx'
import MediaCardSkeleton from './MediaCardSkeleton.jsx'
import { mediaKey } from '../../utils/mediaIdentity.js'

function MediaCarousel({
  title,
  items = [],
  isLoading = false,
  seeAllLink,
  badgeVariant,
  onCardClick,
  fetchNextPage,
  hasNextPage = false,
  isFetchingNextPage = false,
}) {
  const { t } = useTranslation()
  const scrollRef = useRef(null)
  const horizontalSentinelRef = useRef(null)
  const [visibleCount, setVisibleCount] = useState(8)
  const hasMoreLocal = items.length > visibleCount
  const isRTL = document.documentElement.dir === 'rtl'

  const firstKey = items[0] ? mediaKey(items[0]) : ''
  const [prevFirstKey, setPrevFirstKey] = useState(firstKey)
  if (firstKey !== prevFirstKey) {
    setPrevFirstKey(firstKey)
    setVisibleCount(8)
  }

  // Smooth scroll handler with bidirectional (LTR & RTL) support
  const handleScroll = (direction) => {
    if (!scrollRef.current) return
    const scrollDistance = scrollRef.current.clientWidth * 0.6
    const scrollDelta =
      direction === 'next'
        ? isRTL
          ? -scrollDistance
          : scrollDistance
        : isRTL
          ? scrollDistance
          : -scrollDistance
    scrollRef.current.scrollBy({
      left: scrollDelta,
      behavior: 'smooth',
    })
  }

  // Horizontal Intersection Observer scoped strictly to THIS carousel
  useEffect(() => {
    const sentinel = horizontalSentinelRef.current
    const root = scrollRef.current
    if (!sentinel || !root || (!hasMoreLocal && !hasNextPage)) {
      return undefined
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) return
        if (hasMoreLocal) {
          setVisibleCount((count) => Math.min(items.length, count + 8))
        } else if (hasNextPage && fetchNextPage && !isFetchingNextPage) {
          fetchNextPage()
        }
      },
      {
        root,
        rootMargin: '0px 250px 0px 250px',
      }
    )

    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [hasMoreLocal, hasNextPage, isFetchingNextPage, fetchNextPage, items.length, visibleCount])

  return (
    <section className="relative flex flex-col space-y-3 w-full py-2">
      {/* 1. Header Bar */}
      <div className="flex items-center justify-between px-1">
        {seeAllLink ? (
          <Link
            to={seeAllLink}
            className="group inline-flex items-center gap-2 text-lg sm:text-xl font-bold text-foreground hover:text-primary transition-colors duration-200"
          >
            <span>{title}</span>
            <span className="text-sm font-semibold text-primary">
              {t('general.seeAll')}
            </span>
            {isRTL ? (
              <FaArrowLeft className="text-lg group-hover:-translate-x-1 text-primary/70 transition-transform" />
            ) : (
              <FaArrowRight className="text-lg group-hover:translate-x-1 text-primary/70 transition-transform" />
            )}
          </Link>
        ) : (
          <div className="group inline-flex items-center gap-2 font-bold text-foreground">
            <h2 className="text-lg sm:text-xl font-bold text-foreground">
              {title}
            </h2>
          </div>
        )}

        {/* Navigation Chevrons */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="carousel-btn"
            onClick={() => handleScroll('prev')}
            aria-label="Previous items"
          >
            {isRTL ? (
              <FaChevronRight className="text-lg text-primary/70" />
            ) : (
              <FaChevronLeft className="text-lg text-primary/70" />
            )}
          </button>
          <button
            type="button"
            className="carousel-btn"
            onClick={() => handleScroll('next')}
            aria-label="Next items"
          >
            {isRTL ? (
              <FaChevronLeft className="text-lg text-primary/70" />
            ) : (
              <FaChevronRight className="text-lg text-primary/70" />
            )}
          </button>
        </div>
      </div>

      {/* 2. Scroll Track: Zero-CLS Layout */}
      <div
        ref={scrollRef}
        className="flex gap-3 sm:gap-4 overflow-x-auto snap-x snap-mandatory scrollbar-none pb-2 pt-1 px-1 scroll-smooth"
      >
        {isLoading && items.length === 0
          ? Array.from({ length: 3 }).map((_, index) => (
              <div
                key={index}
                className="w-36 sm:w-44 md:w-52 shrink-0 snap-start"
              >
                <MediaCardSkeleton />
              </div>
            ))
          : items.slice(0, visibleCount).map((media) => (
              <div
                key={mediaKey(media)}
                className="w-36 sm:w-44 md:w-52 shrink-0 snap-start"
              >
                <MediaCard
                  media={media}
                  onClick={onCardClick}
                  badgeVariant={
                    typeof badgeVariant === 'function'
                      ? badgeVariant(media)
                      : badgeVariant
                  }
                />
              </div>
            ))}

        {/* Per-carousel Horizontal Sentinel & Loading Indicator */}
        {(hasMoreLocal || (hasNextPage && fetchNextPage)) && (
          <div
            ref={horizontalSentinelRef}
            aria-hidden="true"
            className="flex items-center gap-3 shrink-0 snap-start min-w-4"
          >
            {isFetchingNextPage && (
              <>
                <div className="w-36 sm:w-44 md:w-52 shrink-0">
                  <MediaCardSkeleton />
                </div>
                <div className="w-36 sm:w-44 md:w-52 shrink-0">
                  <MediaCardSkeleton />
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </section>
  )
}

export default MediaCarousel
