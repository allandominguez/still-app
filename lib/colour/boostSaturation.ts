import type { Rgb } from './types'

// Multiplies HSL saturation by (1 + amount), capped at 1. Lightness and hue are untouched, and a
// grey (no saturation to scale) is returned as it is. A negative amount below -1 bottoms out at
// grey instead of going negative.
export function boostSaturation({ r, g, b }: Rgb, amount: number): Rgb {
  const red = r / 255
  const green = g / 255
  const blue = b / 255
  const max = Math.max(red, green, blue)
  const min = Math.min(red, green, blue)
  const delta = max - min
  if (delta === 0) return { r, g, b }

  const lightness = (max + min) / 2
  const range = 1 - Math.abs(2 * lightness - 1) // how much colour this lightness has room for
  const saturation = Math.min(1, Math.max(0, (delta / range) * (1 + amount)))
  const chroma = range * saturation

  // Position around the colour wheel in sixths, 0 (red) up to but not including 6.
  let sector: number
  if (max === red) sector = ((green - blue) / delta + 6) % 6
  else if (max === green) sector = (blue - red) / delta + 2
  else sector = (red - green) / delta + 4

  const second = chroma * (1 - Math.abs((sector % 2) - 1))
  const [r1, g1, b1] = [
    [chroma, second, 0],
    [second, chroma, 0],
    [0, chroma, second],
    [0, second, chroma],
    [second, 0, chroma],
    [chroma, 0, second],
  ][Math.floor(sector)]

  const floor = lightness - chroma / 2
  return { r: (r1 + floor) * 255, g: (g1 + floor) * 255, b: (b1 + floor) * 255 }
}
