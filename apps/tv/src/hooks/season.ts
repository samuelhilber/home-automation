import { createContext, useContext } from 'react'
import type { Season } from '../lib/season'

// Which season it is and whether the scene is a daytime one (sunglasses only by day).
export type SeasonInfo = { season: Season; day: boolean; christmas: boolean }
export const SeasonContext = createContext<SeasonInfo>({ season: 'winter', day: false, christmas: false })
export const useSeason = () => useContext(SeasonContext)
