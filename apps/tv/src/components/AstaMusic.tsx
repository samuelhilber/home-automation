import { useCallback } from 'react'
import { asset } from '../lib/asset'
import { useSeason } from '../hooks/season'
import { drawAccessory, drawHat } from '../lib/seasonArt'
import { reducedMotion, stamp } from '../lib/pixel'
import PixelOverlay from './PixelOverlay'
import './eggs.css'

const BAND = { '#': '#d9dfd9' }
const CUP = { '#': '#56c96d' }
const NOTE_A = ['..##', '..#.#', '..#', '..#', '##', '##']
const NOTE_B = ['#####', '#...#', '#...#', '##.##', '##.##']
const NOTE_COLOUR = { '#': '#7cf29b' }

// Asta in the music panel: headphones on, nodding, notes drifting up while Spotify plays;
// the headphones come off on pause (sketch: prototypes/tv-kiosk/eggs-sketch.html).
export default function AstaMusic({ playing }: { playing: boolean }) {
  const calm = reducedMotion()
  const { season, day, christmas } = useSeason()
  const draw = useCallback(
    (ctx: CanvasRenderingContext2D, tick: number) => {
      drawAccessory(ctx, 'asta', season, day)
      if (!playing) {
        drawHat(ctx, christmas)
        return
      }
      stamp(ctx, ['..########..'], BAND, 10, 0)
      stamp(ctx, ['#', '#', '#'], BAND, 9, 1)
      stamp(ctx, ['#', '#', '#'], BAND, 22, 1)
      stamp(ctx, ['##', '##', '##', '##'], CUP, 7, 4)
      stamp(ctx, ['##', '##', '##', '##'], CUP, 23, 4)
      // Notes only drift when motion is allowed; with reduced motion one note stays still.
      const spots: [number, number, string[]][] = [
        [2, 6, NOTE_A],
        [27, 2, NOTE_B],
      ]
      spots.forEach(([x, y, note], i) => {
        const k = calm ? 0 : (Math.floor(tick / 2) + i * 2) % 4
        if (k === 3) return
        stamp(ctx, note, NOTE_COLOUR, x, y - k * 2)
      })
      drawHat(ctx, christmas)
    },
    [playing, calm, season, day, christmas],
  )
  return (
    <div className="egg pixel">
      <div className={`body${playing && !calm ? ' bob' : ''}`}>
        <img src={asset('egg-asta.png')} alt="" />
        <PixelOverlay draw={draw} animate={playing && !calm} tickMs={700} />
      </div>
    </div>
  )
}
