import { useEffect, useRef } from 'react'
import { useSeason } from '../hooks/season'
import { PARTICLES } from '../lib/seasonArt'
import { reducedMotion } from '../lib/pixel'
import { STAGE_H, STAGE_W } from '../hooks/useStage'
import './Seasons.css'

const PX = 4
const W = STAGE_W / PX
const H = STAGE_H / PX
const FRAME_MS = 50 // 20 frames a second is plenty for slow drifting and keeps the TV page light

type P = { x: number; y: number; ph: number; colour: string }

// Weather of the forest: petals, fireflies, leaves or snow, drawn behind the panels.
export default function Seasons() {
  const { season } = useSeason()
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!
    const cfg = PARTICLES[season]
    const ps: P[] = Array.from({ length: cfg.n }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      ph: Math.random() * 6.28,
      colour: cfg.colours[Math.floor(Math.random() * cfg.colours.length)],
    }))
    const calm = reducedMotion()

    const paint = (t: number) => {
      ctx.clearRect(0, 0, W, H)
      for (const p of ps) {
        ctx.globalAlpha = cfg.glow ? (calm ? 0.8 : ((Math.sin(t / 500 + p.ph) + 1) / 2) * 0.9 + 0.1) : 1
        ctx.fillStyle = p.colour
        ctx.fillRect(Math.round(p.x), Math.round(p.y), cfg.wide ? 2 : 1, 1)
        if (season === 'winter' && p.ph > 4.7) ctx.fillRect(Math.round(p.x), Math.round(p.y) + 1, 1, 1)
      }
      ctx.globalAlpha = 1
    }

    if (calm) {
      paint(0) // a sparse still scatter
      return
    }
    let last = performance.now()
    const id = setInterval(() => {
      const t = performance.now()
      const dt = (t - last) / 1000
      last = t
      for (const p of ps) {
        if (cfg.glow) {
          p.x += Math.sin(t / 1400 + p.ph) * cfg.sway * 0.4 * dt
          p.y += Math.cos(t / 1700 + p.ph) * cfg.sway * 0.25 * dt
        } else {
          p.y += cfg.fall * dt
          p.x += Math.sin(t / 900 + p.ph) * cfg.sway * 0.5 * dt
          if (p.y > H) {
            p.y = -2
            p.x = Math.random() * W
          }
        }
      }
      paint(t)
    }, FRAME_MS)
    return () => clearInterval(id)
  }, [season])

  return <canvas ref={ref} className="seasons" width={W} height={H} aria-hidden="true" />
}
