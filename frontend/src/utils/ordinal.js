const WORD_ORDINALS = {
  1: 'FIRST',
  2: 'SECOND',
  3: 'THIRD',
  4: 'FOURTH',
  5: 'FIFTH',
  6: 'SIXTH',
  7: 'SEVENTH',
  8: 'EIGHTH',
  9: 'NINTH',
  10: 'TENTH',
}

/**
 * Convert a positive integer n into its display ordinal word/suffix
 * (1 -> "FIRST", ..., 10 -> "TENTH", 11 -> "11TH", 21 -> "21ST", 100 -> "100TH").
 */
export function formatOrdinal(n) {
  const num = Number(n)
  if (!Number.isInteger(num) || num <= 0) return 'NEXT'
  if (WORD_ORDINALS[num]) return WORD_ORDINALS[num]

  const mod100 = num % 100
  if (mod100 >= 11 && mod100 <= 13) return `${num}TH`

  const mod10 = num % 10
  if (mod10 === 1) return `${num}ST`
  if (mod10 === 2) return `${num}ND`
  if (mod10 === 3) return `${num}RD`
  return `${num}TH`
}

/**
 * Return the dynamic ordinal label for the user's next Reel given
 * the account's total published Instagram media count across all dates.
 * Returns "NEXT" if the count is unavailable (null/undefined/invalid).
 */
export function getNextReelOrdinal(totalPublishedPosts) {
  if (
    totalPublishedPosts === null ||
    totalPublishedPosts === undefined ||
    totalPublishedPosts === '' ||
    typeof totalPublishedPosts === 'boolean'
  ) {
    return 'NEXT'
  }
  const count = Number(totalPublishedPosts)
  if (!Number.isFinite(count) || !Number.isInteger(count) || count < 0) {
    return 'NEXT'
  }
  return formatOrdinal(count + 1)
}
