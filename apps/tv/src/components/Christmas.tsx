import { useEffect, useRef, type CSSProperties } from 'react'
import { useSeason } from '../hooks/season'
import { STAGE_H, STAGE_W } from '../hooks/useStage'
import { reducedMotion, stamp } from '../lib/pixel'
import { LIGHT_COLOURS } from '../lib/seasonArt'
import './Christmas.css'

const PX = 4
const W = STAGE_W / PX
const H = STAGE_H / PX

// Tree and snow bank on the forest floor, behind the panels (sketch: prototypes/tv-kiosk/christmas-sketch.html).
const TREE = ['.......yy.......', '.......gg.......', '......gggg......', '.....gggggg.....', '......gggg......', '.....gggggg.....', '....gggggggg....', '.....gggggg.....', '....gggggggg....', '...gggggggggg...', '..gggggggggggg..', '....gggggggg....', '...gggggggggg...', '..gggggggggggg..', '.gggggggggggggg.', 'gggggggggggggggg', '.......tt.......', '.......tt.......']
const TREE_LIGHTS: [number, number][] = [[7, 4], [8, 5], [5, 6], [10, 6], [6, 9], [9, 9], [4, 12], [11, 12], [7, 12], [3, 14], [8, 14], [12, 14], [5, 15], [10, 15], [1, 15], [14, 15]]
const TX = 24 // tree position on the 480x270 grid
const TY = H - 3 // ground line of the tree

export function ChristmasBack() {
  const { christmas } = useSeason()
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (!christmas) return
    const c = ref.current!.getContext('2d')!
    const calm = reducedMotion()
    const bank = Array.from({ length: W }, (_, x) => 2 + Math.round(1.2 * Math.sin(x / 7) + Math.random()))
    const paint = (t: number) => {
      c.clearRect(0, 0, W, H)
      c.fillStyle = '#e8f1e6'
      bank.forEach((h, x) => c.fillRect(x, H - h, 1, h))
      stamp(c, TREE, { y: '#ffd84a', g: '#2f8f4e', t: '#6b4a2b' }, TX, TY - 18)
      TREE_LIGHTS.forEach(([x, y], i) => {
        const on = calm || (Math.floor(t / 700) + i) % 3 !== 0
        c.fillStyle = on ? LIGHT_COLOURS[i % 4] : '#1d5a34'
        c.fillRect(TX + x, TY - 18 + y, 1, 1)
      })
      stamp(c, ['ryrr', 'yyyy', 'ryrr', 'rrrr'], { r: '#d1352b', y: '#ffd84a' }, TX + 16, TY - 2)
      stamp(c, ['bwb', 'www', 'bbb'], { b: '#4f9ad8', w: '#f4f1ea' }, TX + 20, TY - 1)
    }
    paint(0)
    if (calm) return
    const id = setInterval(() => paint(performance.now()), 350)
    return () => clearInterval(id)
  }, [christmas])
  if (!christmas) return null
  return <canvas ref={ref} className="xmas-back" width={W} height={H} aria-hidden="true" />
}

// Light chain along the top border of every panel, drawn above the panels but only on the border.
export function ChristmasFront({ scale, dx, dy }: { scale: number; dx: number; dy: number }) {
  const { christmas } = useSeason()
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (!christmas) return
    const c = ref.current!.getContext('2d')!
    const calm = reducedMotion()
    // Panel tops in stage pixels, measured from the page so a layout change keeps the chain on the border.
    const measure = () => {
      const stage = document.querySelector('.stage')?.getBoundingClientRect()
      if (!stage) return []
      const k = stage.width / STAGE_W
      return [...document.querySelectorAll('.stage .panel')].map((p) => {
        const r = p.getBoundingClientRect()
        return { x0: (r.left - stage.left) / k / PX, x1: (r.right - stage.left) / k / PX, y: (r.top - stage.top) / k / PX }
      })
    }
    const paint = (t: number) => {
      c.clearRect(0, 0, W, H)
      measure().forEach(({ x0, x1, y }) => {
        const seg = 18
        const sag = (x: number) => Math.round(Math.sin((Math.PI * ((x - x0) % seg)) / seg) * 2.5)
        c.fillStyle = '#1d4a2d'
        for (let x = Math.round(x0) + 1; x < x1 - 1; x++) c.fillRect(x, Math.round(y) - 1 + sag(x), 1, 1)
        let i = 0
        for (let x = x0 + 3; x < x1 - 2; x += 6, i++) {
          c.globalAlpha = calm || (Math.floor(t / 600) + i) % 2 === 0 ? 1 : 0.35
          c.fillStyle = LIGHT_COLOURS[i % 4]
          c.fillRect(Math.round(x), Math.round(y) + sag(x), 1, 2)
        }
        c.globalAlpha = 1
      })
    }
    paint(0)
    if (calm) return
    const id = setInterval(() => paint(performance.now()), 600)
    return () => clearInterval(id)
  }, [christmas, scale])
  if (!christmas) return null
  return (
    <div className="screen xmas-front" aria-hidden="true">
      <div className="xmas-stage" style={{ '--s': scale.toFixed(4), '--dx': `${dx}px`, '--dy': `${dy}px` } as CSSProperties}>
        <canvas ref={ref} width={W} height={H} style={{ width: STAGE_W, height: STAGE_H }} />
      </div>
    </div>
  )
}
