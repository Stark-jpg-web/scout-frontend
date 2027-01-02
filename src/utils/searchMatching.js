export const normalizeTitle = (value) =>
  String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ')
export function distance(a, b) {
  const matrix = Array.from({ length: a.length + 1 }, (_, i) => [i])
  for (let j = 0; j <= b.length; j++) matrix[0][j] = j
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      )
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        matrix[i][j] = Math.min(matrix[i][j], matrix[i - 2][j - 2] + 1)
    }
  return matrix[a.length][b.length]
}
export function titleScore(query, item) {
  const compact = normalizeTitle(query).replaceAll(' ', '')
  const scores = [
    item.title,
    item.name,
    item.original_title,
    item.original_name,
  ]
    .filter(Boolean)
    .map((title) => {
      const candidate = normalizeTitle(title).replaceAll(' ', '')
      if (candidate === compact) return 100
      const similarity =
        1 -
        distance(compact, candidate) /
          Math.max(compact.length, candidate.length, 1)
      return Math.max(
        similarity * 85,
        candidate.startsWith(compact)
          ? 82
          : candidate.includes(compact)
            ? 70
            : 0
      )
    })
  return Math.max(0, ...scores)
}
export function queryVariants(input) {
  const query = normalizeTitle(input).slice(0, 120),
    words = query.split(' ')
  const variants = [query]
  // Explore word boundaries, e.g. "lalaland" -> "la la land", without a title dictionary.
  for (let i = 0; i < words.length; i++) {
    const word = words[i]
    if (word.length >= 4 && word.length <= 12) {
      for (let cut = 2; cut <= Math.min(4, word.length - 2); cut++)
        variants.push(
          [
            ...words.slice(0, i),
            word.slice(0, cut),
            word.slice(cut),
            ...words.slice(i + 1),
          ].join(' ')
        )
      if (word.length >= 6)
        variants.push(
          [
            ...words.slice(0, i),
            word.slice(0, 2),
            word.slice(2, 4),
            word.slice(4),
            ...words.slice(i + 1),
          ].join(' ')
        )
    }
  }
  if (words.length > 1)
    variants.push(words.slice(0, -1).join(' '), words.slice(1).join(' '))
  return [...new Set(variants)].filter(Boolean).slice(0, 6)
}

export function relevantTitle(query, item) {
  const compact = normalizeTitle(query).replaceAll(' ', '')
  return titleScore(query, item) >= (compact.length < 4 ? 70 : 54)
}
