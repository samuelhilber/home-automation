// Tiny pixel art for the characters. A sprite is rows of characters; each character maps to a
// colour in the palette and '.' (or any unknown character) is empty. The canvas is the same
// 32x40 grid as the egg pictures (128x160 shown at 32x40), so the overlays line up with them.
export type Sprite = string[]
export type Palette = Record<string, string>

export const GRID_W = 32
export const GRID_H = 40

export function stamp(ctx: CanvasRenderingContext2D, rows: Sprite, pal: Palette, ox: number, oy: number) {
  rows.forEach((row, y) =>
    [...row].forEach((c, x) => {
      const colour = pal[c]
      if (!colour) return
      ctx.fillStyle = colour
      ctx.fillRect(ox + x, oy + y, 1, 1)
    }),
  )
}

// True when the viewer asked for less motion. The TV is a Fully Kiosk WebView; where the query
// is unsupported this answers false and the animations simply run.
export const reducedMotion = () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
