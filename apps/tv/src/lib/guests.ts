import type { Scene } from './sun'
import type { Palette, Sprite } from './pixel'

// Rare guests behind the panels (sketch: prototypes/tv-kiosk/guests-sketch.html, ADR-036).
export type GuestKind = 'fox' | 'owl' | 'star'
export const KINDS: GuestKind[] = ['fox', 'owl', 'star']

const HOUR = 3600000
// How often each guest comes by, in hours (random between the two).
export const EVERY: Record<GuestKind, [number, number]> = { fox: [3, 5], owl: [4, 6], star: [6, 10] }
// No guest in the first 15 minutes after the page loaded: the page is loaded when the alarm
// morning screen comes up, and that is when Samuel looks at it.
export const QUIET_MS = 15 * 60000

// Fox: dusk and night. Owl and shooting star: night only.
const SCENES: Record<GuestKind, Scene[]> = { fox: ['sunset', 'midnight'], owl: ['midnight'], star: ['midnight'] }
export const allowedIn = (kind: GuestKind, scene: Scene) => SCENES[kind].includes(scene)

export const nextDelay = (kind: GuestKind) => (EVERY[kind][0] + Math.random() * (EVERY[kind][1] - EVERY[kind][0])) * HOUR

// One art pixel is 4 stage pixels, like the background (stage is 1920x1080).
export const PX = 4

export type GuestSprite = { pal: Palette; frames: Sprite[] }
export const FOX: GuestSprite = {
  pal: { o: '#d9782d', w: '#f1e6d0', d: '#2a1a12' },
  frames: [
    ['..........o.o...', '..........ooooo.', 'woo.ooooooooowwd', 'oooooooooooowww.', '.ooooooooooo.w..', '..owwwwwwwo.....', '..o.o....o.o....', '..o.o....o.o....', '................'],
    ['..........o.o...', '..........ooooo.', 'woo.ooooooooowwd', 'oooooooooooowww.', '.ooooooooooo.w..', '..owwwwwwwo.....', '...o.o..o.o.....', '....o....o......', '................'],
  ],
}
export const OWL: GuestSprite = {
  pal: { b: '#8b6b4a', w: '#d8c8a8', y: '#ffd84a' },
  frames: [
    ['w..........w', 'ww..b..b..ww', 'www.byyb.www', '.ww.bwwb.ww.', '....bbbb....', '.....yy.....'],
    ['............', '....b..b....', '....byyb....', 'wwwwbwwbwwww', '.www.bb.www.', '..w..yy..w..'],
  ],
}
