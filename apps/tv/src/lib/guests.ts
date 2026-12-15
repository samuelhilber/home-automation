import type { Scene } from './sun'
import type { Palette, Sprite } from './pixel'

// Rare guests behind the panels (sketch: prototypes/tv-kiosk/guests-sketch.html, ADR-036).
export type RandomKind = 'fox' | 'owl' | 'star'
// The sleigh only comes in the Christmas season and has its own rule (useGuest.ts).
export type GuestKind = RandomKind | 'sleigh'
export const KINDS: RandomKind[] = ['fox', 'owl', 'star']
export const FORCEABLE: GuestKind[] = [...KINDS, 'sleigh']

const HOUR = 3600000
// How often each guest comes by, in hours (random between the two).
export const EVERY: Record<RandomKind, [number, number]> = { fox: [3, 5], owl: [4, 6], star: [6, 10] }
// No guest in the first 15 minutes after the page loaded: the page is loaded when the alarm
// morning screen comes up, and that is when Samuel looks at it.
export const QUIET_MS = 15 * 60000

// Fox: dusk and night. Owl and shooting star: night only.
const SCENES: Record<RandomKind, Scene[]> = { fox: ['sunset', 'midnight'], owl: ['midnight'], star: ['midnight'] }
export const allowedIn = (kind: RandomKind, scene: Scene) => SCENES[kind].includes(scene)

export const nextDelay = (kind: RandomKind) => (EVERY[kind][0] + Math.random() * (EVERY[kind][1] - EVERY[kind][0])) * HOUR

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

// Sleigh with two reindeer across the top strip (sketch: prototypes/tv-kiosk/christmas-sketch.html).
const DEER = (leg: boolean) => ['....a.a', '....aaa', 'bbbbbbn', 'bbbbbb.', leg ? 'b..b..b' : '.b.b.b.', '.......']
const SLEIGH = ['....rr.....', '....pp.....', '..rrrrrr...', 'rrrrrrrrrr.', 'rrrrrrrrrr.', 'yyyyyyyyyyy']
export const SLEIGH_PAL = { a: '#d9b44a', b: '#8b5a33', n: '#e04a3a', r: '#d1352b', p: '#f2c9a0', y: '#e8c04a', l: '#8b5a33' }
export const sleighFrame = (leg: boolean): Sprite =>
  DEER(leg).map((r, i) => r + (i === 3 ? 'l' : '.') + r + (i === 3 ? 'll' : '..') + SLEIGH[i])
