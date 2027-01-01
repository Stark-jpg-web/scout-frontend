import { it, expect } from 'vitest'
import {
  normalizeTitle,
  titleScore,
  queryVariants,
  distance,
} from '../searchMatching'
it('normalizes word boundaries, Arabic diacritics and punctuation', () => {
  expect(normalizeTitle('  La-La   Land ')).toBe('la la land')
  expect(normalizeTitle('أَرضــ')).toBe('ارض')
  expect(queryVariants('Lala land')).toContain('la la land')
  expect(queryVariants('lalaland')).toContain('la la land')
  expect(distance('land', 'lnad')).toBe(1)
})
it.each(['Lala land', 'La la lnand', 'La la lnandd'])(
  'ranks the popular film for %s',
  (query) => {
    const film = { title: 'La La Land', popularity: 100 }
    const other = { title: 'Going Down in La-La Land', popularity: 4 }
    expect(titleScore(query, film)).toBeGreaterThan(titleScore(query, other))
  }
)
it('keeps exact title matches above popular weak matches', () => {
  expect(titleScore('Land', { title: 'Land', popularity: 0 })).toBeGreaterThan(
    titleScore('Land', { title: 'La La Land', popularity: 1000000 })
  )
})
