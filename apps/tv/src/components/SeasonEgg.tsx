import { useCallback } from 'react'
import { useSeason } from '../hooks/season'
import { asset } from '../lib/asset'
import { drawAccessory, type Who } from '../lib/seasonArt'
import PixelOverlay from './PixelOverlay'
import './eggs.css'

// A plain character (Weather and Calendar panels) with the accessory of the season.
export default function SeasonEgg({ who }: { who: Who }) {
  const { season, day } = useSeason()
  const draw = useCallback((ctx: CanvasRenderingContext2D) => drawAccessory(ctx, who, season, day), [who, season, day])
  return (
    <div className="egg pixel">
      <div className="body">
        <img src={asset(`egg-${who}.png`)} alt="" />
        <PixelOverlay draw={draw} animate={false} />
      </div>
    </div>
  )
}
