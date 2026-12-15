// The season comes from the date on the TV page itself (Zurich time), no API (ADR-036).
// /tv/?season=spring|summer|autumn|winter pins one for review.
export type Season = 'spring' | 'summer' | 'autumn' | 'winter'
export const SEASONS: Season[] = ['spring', 'summer', 'autumn', 'winter']

export function seasonOf(month: number): Season {
  if (month >= 3 && month <= 5) return 'spring'
  if (month >= 6 && month <= 8) return 'summer'
  if (month >= 9 && month <= 11) return 'autumn'
  return 'winter' // Dec, Jan, Feb
}

export function pinnedSeason(): Season | null {
  const s = new URLSearchParams(window.location.search).get('season')
  return SEASONS.find((x) => x === s) ?? null
}
