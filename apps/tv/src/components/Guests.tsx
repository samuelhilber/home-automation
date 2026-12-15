import { useEffect, useRef, type CSSProperties } from 'react'
import { useGuest } from '../hooks/useGuest'
import { FOX, OWL, PX, SLEIGH_PAL, sleighFrame, type GuestKind, type GuestSprite } from '../lib/guests'
import { reducedMotion, stamp } from '../lib/pixel'
import type { Scene } from '../lib/sun'
import { STAGE_H, STAGE_W } from '../hooks/useStage'
import './Guests.css'

const SIT_MS = 10000

function paint(canvas: HTMLCanvasElement, sprite: GuestSprite, frame: number) {
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  stamp(ctx, sprite.frames[frame % sprite.frames.length], sprite.pal, 0, 0)
}

// Runs one guest across the stage on requestAnimationFrame, then calls `done`.
function Walker({ kind, done }: { kind: 'fox' | 'owl'; done: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const sprite = kind === 'fox' ? FOX : OWL
  const w = sprite.frames[0][0].length
  const h = sprite.frames[0].length
  const calm = reducedMotion()

  useEffect(() => {
    const el = ref.current!
    if (calm) {
      // Reduced motion: the guest just sits at the forest edge for a while.
      el.style.left = kind === 'fox' ? '60px' : `${STAGE_W - 140}px`
      el.style.top = kind === 'fox' ? `${STAGE_H - h * PX - 4}px` : '640px'
      paint(el, sprite, 0)
      const id = setTimeout(done, SIT_MS)
      return () => clearTimeout(id)
    }
    const t0 = performance.now()
    const dur = kind === 'fox' ? 12000 : 8000
    let raf = 0
    const step = (t: number) => {
      const p = (t - t0) / dur
      if (p >= 1) return done()
      if (kind === 'fox') {
        el.style.left = `${-w * PX + p * (STAGE_W + w * PX)}px`
        el.style.top = `${STAGE_H - h * PX - 4}px`
        paint(el, sprite, Math.floor(t / 160))
      } else {
        el.style.left = `${STAGE_W - p * (STAGE_W + w * PX)}px`
        el.style.top = `${120 + Math.sin(p * 6) * 30 + p * 60}px`
        paint(el, sprite, Math.floor(t / 260))
      }
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [calm, done, h, kind, sprite, w])

  return <canvas ref={ref} className="guest" width={w} height={h} style={{ width: w * PX, height: h * PX }} />
}

// A short streak across the upper sky. Drawn on its own canvas at 1/4 of the stage.
function ShootingStar({ done }: { done: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (reducedMotion()) {
      done() // nothing moves, nothing to show
      return
    }
    const c = ref.current!.getContext('2d')!
    const W = STAGE_W / PX
    const H = STAGE_H / PX
    const startX = 20 + Math.random() * (W / 2)
    const t0 = performance.now()
    let raf = 0
    const step = (t: number) => {
      const p = (t - t0) / 1500
      c.clearRect(0, 0, W, H)
      if (p >= 1) return done()
      const x = startX + p * 110
      const y = 6 + p * 40
      for (let k = 0; k < 14; k++) {
        c.fillStyle = k === 0 ? '#ffffff' : `rgba(255,233,168,${1 - k / 14})`
        c.fillRect(Math.round(x - k * 1.6), Math.round(y - k * 0.9), 2, 1)
      }
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [done])
  return <canvas ref={ref} className="guest star" width={STAGE_W / PX} height={STAGE_H / PX} style={{ width: STAGE_W, height: STAGE_H }} />
}

// Guests walk behind the panels (z-index below .screen), so they only show in the gaps and the
// see-through panels, and never cover text.
// Sleigh with two reindeer across the strip above the panels, with a sparkle trail. Not shown with
// reduced motion.
function Sleigh({ done }: { done: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (reducedMotion()) {
      done()
      return
    }
    const c = ref.current!.getContext('2d')!
    const W = STAGE_W / PX
    const t0 = performance.now()
    let raf = 0
    const step = (t: number) => {
      const p = (t - t0) / 9000
      c.clearRect(0, 0, W, 8)
      if (p >= 1) return done()
      const x = -34 + p * (W + 40)
      const y = 1 + Math.round(Math.sin(p * 9) * 1)
      stamp(c, sleighFrame(Math.floor(t / 150) % 2 === 0), SLEIGH_PAL, Math.round(x), y)
      for (let k = 1; k < 16; k++) {
        c.globalAlpha = 1 - k / 16
        c.fillStyle = k % 2 ? '#fff' : '#ffe9a8'
        c.fillRect(Math.round(x - k * 1.6), y + 2 + Math.round(Math.sin(k + t / 120) * 2), 1, 1)
      }
      c.globalAlpha = 1
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [done])
  return <canvas ref={ref} className="guest strip" width={STAGE_W / PX} height={8} style={{ width: STAGE_W, height: 8 * PX }} />
}

export default function Guests({ scene, christmas, scale, dx, dy }: { scene: Scene; christmas: boolean; scale: number; dx: number; dy: number }) {
  const { guest, done } = useGuest(scene, christmas)
  const kind: GuestKind | null = guest
  return (
    <div className="screen guests" aria-hidden="true">
      <div className="guest-stage" style={{ '--s': scale.toFixed(4), '--dx': `${dx}px`, '--dy': `${dy}px` } as CSSProperties}>
        {kind === 'star' && <ShootingStar done={done} />}
        {kind === 'sleigh' && <Sleigh done={done} />}
        {(kind === 'fox' || kind === 'owl') && <Walker key={kind} kind={kind} done={done} />}
      </div>
    </div>
  )
}
