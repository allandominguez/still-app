import type { Rgb } from './types'

// Raises HSL lightness to `minLightness` (0–1) if it is lower, leaving hue and saturation alone.
// A colour already at or above the minimum is returned as it is. Meant for text drawn on a dark
// backdrop, where a dark colour from a dark photo would otherwise vanish. A minimum above 1 is
// treated as 1 (white).
export function ensureMinLightness({ r, g, b }: Rgb, minLightness: number): Rgb {
  const red = r / 255
  const green = g / 255
  const blue = b / 255
  const max = Math.max(red, green, blue)
  const min = Math.min(red, green, blue)
  const lightness = (max + min) / 2
  const target = Math.min(1, minLightness)
  if (lightness >= target) return { r, g, b }

  const delta = max - min
  const range = 1 - Math.abs(2 * lightness - 1) // how much colour this lightness has room for
  const saturation = delta === 0 ? 0 : delta / range

  // Position around the colour wheel in sixths, 0 (red) up to but not including 6.
  let sector = 0
  if (delta !== 0) {
    if (max === red) sector = ((green - blue) / delta + 6) % 6
    else if (max === green) sector = (blue - red) / delta + 2
    else sector = (red - green) / delta + 4
  }

  const newRange = 1 - Math.abs(2 * target - 1)
  const chroma = newRange * saturation
  const second = chroma * (1 - Math.abs((sector % 2) - 1))
  const [r1, g1, b1] = [
    [chroma, second, 0],
    [second, chroma, 0],
    [0, chroma, second],
    [0, second, chroma],
    [second, 0, chroma],
    [chroma, 0, second],
  ][Math.floor(sector)]

  const floor = target - chroma / 2
  return { r: (r1 + floor) * 255, g: (g1 + floor) * 255, b: (b1 + floor) * 255 }
}
