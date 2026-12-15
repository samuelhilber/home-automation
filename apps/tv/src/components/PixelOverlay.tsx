import { useEffect, useRef } from 'react'
import { GRID_H, GRID_W } from '../lib/pixel'

// A transparent 32x40 canvas laid over an egg picture. `draw` repaints it; with `animate` it is
// called again every `tickMs` with a counter, otherwise once per change of `draw`.
export default function PixelOverlay({
  draw,
  animate = true,
  tickMs = 350,
}: {
  draw: (ctx: CanvasRenderingContext2D, tick: number) => void
  animate?: boolean
  tickMs?: number
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    let tick = 0
    const paint = () => {
      ctx.clearRect(0, 0, GRID_W, GRID_H)
      draw(ctx, tick++)
    }
    paint()
    if (!animate) return
    const id = setInterval(paint, tickMs)
    return () => clearInterval(id)
  }, [draw, animate, tickMs])
  return <canvas className="overlay" ref={ref} width={GRID_W} height={GRID_H} />
}
