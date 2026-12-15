import { useCallback, useEffect, useRef, useState } from 'react'
import { usePolling } from '../hooks/usePolling'
import { statusApi, type WatchdogStatus } from '../lib/api'
import { asset } from '../lib/asset'
import { useSeason } from '../hooks/season'
import { drawAccessory, drawHat } from '../lib/seasonArt'
import { reducedMotion, stamp } from '../lib/pixel'
import { pad, zurichNow } from '../lib/time'
import PixelOverlay from './PixelOverlay'
import './eggs.css'

type Mood = 'up' | 'grace' | 'down' | 'unknown'

// ADR-032: anything that is not a clear reading is "unknown", never "OK".
function moodOf(w: WatchdogStatus | null): Mood | null {
  if (!w) return null // no answer yet: plain Ichigo
  if (!w.configured || !w.reached) return 'unknown'
  if (w.state === 'up' || w.state === 'grace' || w.state === 'down') return w.state
  return 'unknown' // new, paused or an unknown word
}

const hhmm = (iso: string | null) => {
  if (!iso) return null
  const t = new Date(iso)
  if (Number.isNaN(t.getTime())) return null
  const z = zurichNow(t)
  return `${pad(z.h)}:${pad(z.min)}`
}

const HEART = ['.#.#.', '#####', '#####', '.###.', '..#..']
const BANG = ['...#...', '..###..', '..###..', '...#...', '.......', '...#...']
const DROP = ['.#', '##', '##']
const QUESTION = ['.###.', '#...#', '...#.', '..#..', '.....', '..#..']
const CABLE = ['########....', '..........##', '...........#']
const SPARK = ['#.#', '.#.', '#.#']

// Ichigo shows the watchdog (ADR-032, sketch: prototypes/tv-kiosk/eggs-sketch.html): a heart
// after each ping, "!" and shaking when a ping is late, a sign and a sparking cable when the
// check is down, a grey "?" when the reading is unknown.
export default function IchigoWatchdog() {
  const w = usePolling(statusApi.watchdog, 30 * 1000)
  const mood = moodOf(w)
  const calm = reducedMotion()
  const { season, day, christmas } = useSeason()

  // The heart shows for a few seconds after the last ping changed (not on the first reading).
  const lastPing = useRef<string | null | undefined>(undefined)
  const [beat, setBeat] = useState(false)
  useEffect(() => {
    if (!w) return
    const before = lastPing.current
    lastPing.current = w.lastPing
    if (before === undefined || before === w.lastPing || w.state !== 'up') return
    setBeat(true)
    const id = setTimeout(() => setBeat(false), 6000)
    return () => clearTimeout(id)
  }, [w])

  const draw = useCallback(
    (ctx: CanvasRenderingContext2D, tick: number) => {
      const blink = !calm && tick % 2 === 1
      drawAccessory(ctx, 'ichigo', season, day)
      drawHat(ctx, christmas)
      if (mood === 'up' && beat) stamp(ctx, HEART, { '#': '#7cf29b' }, christmas ? 22 : 13, 0) // beside the Santa hat
      if (mood === 'grace') {
        stamp(ctx, BANG, { '#': '#f2c94c' }, 25, 1)
        if (blink) stamp(ctx, DROP, { '#': '#8fd3ff' }, 24, 7)
      }
      if (mood === 'unknown') stamp(ctx, QUESTION, { '#': '#a3b4a8' }, 24, 1)
      if (mood === 'down') {
        stamp(ctx, CABLE, { '#': '#8a948c' }, 0, 36)
        if (blink) stamp(ctx, SPARK, { '#': '#ffd84a' }, 12, 34)
      }
    },
    [mood, beat, calm, season, day, christmas],
  )

  const since = mood === 'down' ? hhmm(w?.lastPing ?? null) : null
  return (
    <div className="egg pixel">
      <div className={`body${mood === 'grace' && !calm ? ' shake' : ''}`}>
        <img src={asset('egg-ichigo.png')} alt="" />
        <PixelOverlay draw={draw} animate={!calm && mood !== null} />
      </div>
      {mood === 'down' && (
        <div className="sign">
          NO PING
          {since && (
            <>
              <br />
              since {since}
            </>
          )}
        </div>
      )}
    </div>
  )
}
