import { useCallback } from 'react'
import { useSeason } from '../hooks/season'
import { asset } from '../lib/asset'
import { drawAccessory, drawHat, type Who } from '../lib/seasonArt'
import PixelOverlay from './PixelOverlay'
import './eggs.css'

// A plain character (Weather and Calendar panels) with the accessory of the season.
export default function SeasonEgg({ who }: { who: Who }) {
  const { season, day, christmas } = useSeason()
  const draw = useCallback((ctx: CanvasRenderingContext2D) => {
      drawAccessory(ctx, who, season, day)
      drawHat(ctx, christmas)
    },
    [who, season, day, christmas],)
  return (
    <div className="egg pixel">
      <div className="body">
        <img src={asset(`egg-${who}.png`)} alt="" />
        <PixelOverlay draw={draw} animate={false} />
      </div>
    </div>
  )
}
