import { stamp } from './pixel'
import type { Season } from './season'

export type Who = 'asta' | 'ichigo'

const SCARF = { b: '#4f9ad8', w: '#dbeeff' }
const RED = { r: '#c0392b' }

// Small accessories on the 32x40 grid (sketch: prototypes/tv-kiosk/seasons-sketch.html):
// spring: flower on Asta; summer: sunglasses on Asta by day; autumn: red scarf on Ichigo;
// winter: blue scarf on both.
export function drawAccessory(ctx: CanvasRenderingContext2D, who: Who, season: Season, day: boolean) {
  if (season === 'spring' && who === 'asta') stamp(ctx, ['.p.', 'pyp', '.p.', '.g.'], { p: '#ff9ec8', y: '#ffe36b', g: '#56c96d' }, 17, 0)
  if (season === 'summer' && who === 'asta' && day) stamp(ctx, ['dddddddddddd'], { d: '#0a0e0b' }, 10, 8)
  if (season === 'autumn' && who === 'ichigo') {
    stamp(ctx, ['rrrrrrrrrr', 'rrrrrrrrrr', '.rr.....'], RED, 11, 13)
    stamp(ctx, ['rr', 'rr', 'rr'], RED, 13, 16)
  }
  if (season === 'winter') {
    stamp(ctx, ['bbbbbbbbbb', 'bwbwbwbwbw', '.bb.....'], SCARF, 11, 13)
    stamp(ctx, ['bb', 'bb', 'bw'], SCARF, 13, 16)
  }
}

// Falling or drifting particles per season. `n` is for the 480x270 grid (one pixel = 4 stage
// pixels, like the background); kept low so the TV page stays light.
export type ParticleCfg = { n: number; colours: string[]; fall: number; sway: number; glow?: boolean; wide?: boolean }
export const PARTICLES: Record<Season, ParticleCfg> = {
  spring: { n: 60, colours: ['#ff9ec8', '#ffc4de'], fall: 12, sway: 7 },
  summer: { n: 40, colours: ['#e8ff7a', '#fff6a8'], fall: 0, sway: 10, glow: true },
  autumn: { n: 55, colours: ['#e0762d', '#c0392b', '#d9a441'], fall: 16, sway: 9, wide: true },
  winter: { n: 90, colours: ['#ffffff', '#dbeeff'], fall: 10, sway: 6 },
}

// Santa hat on top of the winter look (drawn last, so it sits above headphones too).
export function drawHat(ctx: CanvasRenderingContext2D, christmas: boolean) {
  if (!christmas) return
  stamp(ctx, ['........ww..', '.....rrrrww.', '...rrrrrrr..', '..rrrrrrrr..', 'wwwwwwwwwwww'], { r: '#d1352b', w: '#f4f1ea' }, 10, 0)
}

export const LIGHT_COLOURS = ['#ff4d4d', '#ffd84a', '#5db3ff', '#ffffff']
